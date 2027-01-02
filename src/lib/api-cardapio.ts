import "server-only";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { registrar } from "./audit";
import { sql, transacao } from "./db";
import { cardapioCompleto, lerConteudo } from "./menu";
import { apagarImagem, enviarImagem, MAX_IMAGEM } from "./s3";
import { formatarPreco, reajustar, slugificar, type Arredondamento } from "./util";

/**
 * Operações do cardápio para integrações (MCP do OpenClaw e o sistema de funcionários).
 * Seguem as mesmas regras do painel: histórico de preço, registro no histórico e site atualizado na hora.
 */

export class ErroApi extends Error {
  constructor(msg: string, public status = 400) { super(msg); }
}

export type Chave = { id: number; name: string; scopes: string[]; ator: string };

const SITE = process.env.SITE_URL || "https://cardapio.restpedacinhodoceu.com.br";
const STATUS = ["ativo", "esgotado", "oculto"] as const;
type Status = (typeof STATUS)[number];

/* ------------------------------------------------------------------ */
/* Chaves de API                                                       */
/* ------------------------------------------------------------------ */

export const hashChave = (k: string) => createHash("sha256").update(k).digest("hex");

export async function autenticar(req: Request): Promise<Chave> {
  const h = req.headers.get("authorization") || "";
  const k = (h.match(/^Bearer\s+(\S+)$/i)?.[1] || req.headers.get("x-api-key") || "").trim();
  if (!/^ck_live_[0-9a-f]{48}$/.test(k)) throw new ErroApi("Chave de API ausente ou inválida.", 401);
  const [c] = await sql`update api_keys set last_used_at = now() where key_hash = ${hashChave(k)} and active
                        returning id, name, scopes`;
  if (!c) throw new ErroApi("Chave de API inválida ou revogada.", 401);
  const scopes = c.scopes as string[];
  // chaves com escopo "delegate" (sistema de funcionários) informam quem está agindo, para o histórico
  const quem = scopes.includes("delegate") ? (req.headers.get("x-ator") || "").replace(/[^\w@.+-]/g, "").slice(0, 120) : "";
  return { id: c.id as number, name: c.name as string, scopes, ator: quem ? `${quem} (via ${c.name})` : `api:${c.name}` };
}

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

function atualizarSite() {
  revalidatePath("/");
  revalidatePath("/admin", "layout");
}
const urlImg = (k: string | null) => (k ? (k.startsWith("/") ? `${SITE}${k}` : `${SITE}/api/img/${k}`) : null);
const n = (v: unknown) => Number(v);
const txt = (v: unknown, max: number) => {
  if (v === undefined) return undefined;
  if (v === null) return null;
  const s = String(v).trim().slice(0, max);
  return s === "" ? null : s;
};
function preco(v: unknown, campo = "price"): number {
  const p = typeof v === "number" ? v : Number(String(v ?? "").replace(/[R$\s]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  if (!Number.isFinite(p) || p < 0 || p >= 100000) throw new ErroApi(`${campo} inválido: use um número em reais, ex.: 115.9`);
  return Math.round(p * 100) / 100;
}
function inteiro(v: unknown, campo: string): number {
  const i = Number(v);
  if (!Number.isInteger(i) || i <= 0) throw new ErroApi(`${campo} inválido.`);
  return i;
}
function exigirConfirmacao(a: Record<string, unknown>) {
  if (a.confirmar !== true) throw new ErroApi("Ação destrutiva: confirme com o usuário e envie confirmar: true.");
}

/** Recebe a foto como link https ou base64 e envia ao storage (mesma validação do painel). */
async function receberImagem(a: Record<string, unknown>, pasta: "itens" | "secoes"): Promise<string | null> {
  const url = typeof a.image_url === "string" ? a.image_url.trim() : "";
  const b64 = typeof a.image_base64 === "string" ? a.image_base64.replace(/^data:[^;]+;base64,/, "") : "";
  if (!url && !b64) return null;
  let buf: Buffer;
  if (b64) {
    buf = Buffer.from(b64, "base64");
  } else {
    let u: URL;
    try { u = new URL(url); } catch { throw new ErroApi("image_url inválido."); }
    if (u.protocol !== "https:") throw new ErroApi("A foto precisa ser um link https.");
    const r = await fetch(u, { signal: AbortSignal.timeout(12_000), redirect: "follow" }).catch(() => null);
    if (!r || !r.ok) throw new ErroApi("Não consegui baixar a foto desse link.");
    if (Number(r.headers.get("content-length") || 0) > MAX_IMAGEM) throw new ErroApi("A foto passa de 5 MB.");
    buf = Buffer.from(await r.arrayBuffer());
  }
  if (buf.length > MAX_IMAGEM) throw new ErroApi("A foto passa de 5 MB.");
  try {
    return await enviarImagem(new File([new Uint8Array(buf)], "foto"), pasta);
  } catch (e) {
    throw new ErroApi(e instanceof Error ? e.message : "Foto inválida.");
  }
}

async function itemCompleto(id: number) {
  const [i] = await sql`
    select i.*, i.price::float price, coalesce(g.title, s.title) grupo, g.section_id, s.title secao
    from items i join menu_groups g on g.id = i.group_id join sections s on s.id = g.section_id where i.id = ${id}`;
  if (!i) throw new ErroApi("Item não encontrado.", 404);
  return formatarItem(i);
}
function formatarItem(i: Record<string, unknown>) {
  return {
    id: n(i.id), name: i.name, price: n(i.price), status: i.status, featured: i.featured,
    description: i.description ?? null, obs: i.obs ?? null, salad_optional: i.salad_optional, tags: i.tags ?? [],
    group_id: n(i.group_id), group: i.grupo ?? null, section_id: i.section_id === undefined ? undefined : n(i.section_id), section: i.secao ?? null,
    image_key: i.image_key ?? null, image_url: urlImg((i.image_key as string) ?? null), sort_order: n(i.sort_order),
    updated_at: i.updated_at,
  };
}

async function reordenar(tabela: "items" | "menu_groups" | "sections" | "section_photos", pai: "group_id" | "section_id" | null, alvo: number, direcao: string) {
  if (direcao !== "cima" && direcao !== "baixo") throw new ErroApi('direcao deve ser "cima" ou "baixo".');
  await transacao(async (q) => {
    const [linha] = await q(`select ${pai ?? "null"} as pai from ${tabela} where id = $1`, [alvo]);
    if (!linha) throw new ErroApi("Registro não encontrado.", 404);
    const irmaos = await q(`select id from ${tabela} ${pai ? `where ${pai} = $1` : ""} order by sort_order, id`, pai ? [linha.pai] : []);
    const ids = irmaos.map((r) => Number(r.id));
    const i = ids.indexOf(alvo);
    const j = direcao === "cima" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    for (const [ordem, rid] of ids.entries()) await q(`update ${tabela} set sort_order = $1 where id = $2`, [ordem, rid]);
  });
}

/* ------------------------------------------------------------------ */
/* Leitura                                                             */
/* ------------------------------------------------------------------ */

async function painel() {
  const [secoes, itens, fotos, serie] = await Promise.all([
    sql`select id, title, visible from sections order by sort_order, id`,
    sql`select i.price::float price, i.status, i.featured, g.section_id from items i join menu_groups g on g.id = i.group_id`,
    sql`select section_id, count(*)::int n from section_photos group by section_id`,
    sql`select count(*) filter (where created_at > now() - interval '7 days')::int ult7,
               count(*) filter (where created_at <= now() - interval '7 days' and created_at > now() - interval '14 days')::int ant7
        from audit_log where actor <> 'sistema'`,
  ]);
  const visiveis = itens.filter((i) => i.status !== "oculto");
  const ativos = itens.filter((i) => i.status === "ativo");
  const precos = visiveis.map((i) => i.price as number);
  const disponibilidade = visiveis.length ? ativos.length / visiveis.length : 1;
  const comFotos = secoes.filter((s) => ((fotos.find((f) => f.section_id === s.id)?.n as number) ?? 0) >= 4).length / Math.max(1, secoes.length);
  const destaques = visiveis.filter((i) => i.featured).length;
  const pontos = {
    disponibilidade: 45 * disponibilidade,
    fotos: 25 * comFotos,
    destaques: 15 * Math.min(1, destaques / 3),
    visivel: 15 * (itens.length ? visiveis.length / itens.length : 1),
  };
  const r = (x: number) => Math.round(x * 100) / 100;
  return {
    site: SITE,
    itens_no_ar: visiveis.length,
    itens_cadastrados: itens.length,
    esgotados: visiveis.length - ativos.length,
    ocultos: itens.length - visiveis.length,
    destaques,
    preco_medio: precos.length ? r(precos.reduce((a, b) => a + b, 0) / precos.length) : 0,
    preco_min: precos.length ? Math.min(...precos) : 0,
    preco_max: precos.length ? Math.max(...precos) : 0,
    disponibilidade_pct: Math.round(disponibilidade * 1000) / 10,
    alteracoes_7d: serie[0].ult7, alteracoes_7d_antes: serie[0].ant7,
    saude: { nota: Math.round(Object.values(pontos).reduce((a, b) => a + b, 0)), estoque: r(pontos.disponibilidade), fotos: r(pontos.fotos), destaques: r(pontos.destaques), visiveis: r(pontos.visivel) },
    por_secao: secoes.map((s) => ({
      id: s.id, title: s.title, visible: s.visible,
      itens: itens.filter((i) => i.section_id === s.id && i.status !== "oculto").length,
      fotos: (fotos.find((f) => f.section_id === s.id)?.n as number) ?? 0,
    })),
  };
}

async function listarSecoesCompleto() {
  const [secoes, grupos, cont, fotos] = await Promise.all([
    sql`select * from sections order by sort_order, id`,
    sql`select * from menu_groups order by sort_order, id`,
    sql`select group_id, count(*)::int n from items group by group_id`,
    sql`select * from section_photos order by sort_order, id`,
  ]);
  return secoes.map((s) => ({
    id: s.id, slug: s.slug, title: s.title, subtitle: s.subtitle, visible: s.visible, sort_order: s.sort_order,
    url: `${SITE}/#${s.slug}`,
    grupos: grupos.filter((g) => g.section_id === s.id).map((g) => ({ id: g.id, title: g.title, note: g.note, sort_order: g.sort_order, itens: (cont.find((c) => c.group_id === g.id)?.n as number) ?? 0 })),
    fotos: fotos.filter((f) => f.section_id === s.id).map((f) => ({ id: f.id, alt: f.alt, shape: f.shape, sort_order: f.sort_order, url: urlImg(f.src as string) })),
  }));
}

async function listarItens(a: Record<string, unknown>) {
  const busca = typeof a.busca === "string" && a.busca.trim() ? `%${a.busca.trim().toLowerCase()}%` : null;
  const secao = a.section_id ? Number(a.section_id) : null;
  const grupo = a.group_id ? Number(a.group_id) : null;
  const status = typeof a.status === "string" && (STATUS as readonly string[]).includes(a.status) ? a.status : null;
  const destaque = typeof a.featured === "boolean" ? a.featured : null;
  const rows = await sql`
    select i.*, i.price::float price, coalesce(g.title, s.title) grupo, g.section_id, s.title secao
    from items i join menu_groups g on g.id = i.group_id join sections s on s.id = g.section_id
    where (${busca}::text is null or lower(i.name) like ${busca} or lower(coalesce(i.description,'')) like ${busca})
      and (${secao}::int is null or g.section_id = ${secao})
      and (${grupo}::int is null or i.group_id = ${grupo})
      and (${status}::text is null or i.status::text = ${status})
      and (${destaque}::boolean is null or i.featured = ${destaque})
    order by s.sort_order, s.id, g.sort_order, g.id, i.sort_order, i.id`;
  return { total: rows.length, data: rows.map(formatarItem) };
}

async function historicoPrecos(a: Record<string, unknown>) {
  const item = a.item_id ? Number(a.item_id) : null;
  const limite = Math.min(500, Math.max(1, Number(a.limit) || 50));
  const rows = await sql`
    select h.id, h.item_id, i.name, h.old_price::float antes, h.new_price::float depois, h.reason, h.changed_by, h.changed_at
    from item_price_history h join items i on i.id = h.item_id
    where (${item}::int is null or h.item_id = ${item}) order by h.changed_at desc limit ${limite}`;
  return { data: rows };
}

async function historico(a: Record<string, unknown>) {
  const limite = Math.min(500, Math.max(1, Number(a.limit) || 50));
  const entidade = typeof a.entidade === "string" ? a.entidade : null;
  const busca = typeof a.busca === "string" && a.busca.trim() ? `%${a.busca.trim().toLowerCase()}%` : null;
  const rows = await sql`
    select id, actor, action, entity, entity_id, summary, created_at, (action = 'reajuste') desfazivel
    from audit_log where (${entidade}::text is null or entity = ${entidade})
      and (${busca}::text is null or lower(summary) like ${busca} or lower(actor) like ${busca})
    order by created_at desc limit ${limite}`;
  return { data: rows };
}

async function backup() {
  const [secoes, conteudo] = await Promise.all([cardapioCompleto({ publico: false }), lerConteudo()]);
  return {
    versao: 1,
    gerado_em: new Date().toISOString(),
    secoes: secoes.map((s) => ({
      slug: s.slug, title: s.title, subtitle: s.subtitle, visible: s.visible,
      fotos: s.fotos.map((f) => ({ src: f.src, alt: f.alt, shape: f.shape })),
      grupos: s.grupos.map((g) => ({
        title: g.title, note: g.note,
        itens: g.itens.map((i) => ({ name: i.name, price: i.price, description: i.description, obs: i.obs, salad_optional: i.salad_optional, status: i.status, featured: i.featured, tags: i.tags, image_key: i.image_key })),
      })),
    })),
    conteudo,
  };
}

/* ------------------------------------------------------------------ */
/* Itens                                                               */
/* ------------------------------------------------------------------ */

async function criarItem(a: Record<string, unknown>, c: Chave) {
  const nome = txt(a.name, 160);
  if (!nome) throw new ErroApi("Informe o nome do item.");
  const valor = preco(a.price);
  const grupo = inteiro(a.group_id, "group_id");
  const status = (a.status ?? "ativo") as Status;
  if (!STATUS.includes(status)) throw new ErroApi("status deve ser ativo, esgotado ou oculto.");
  const [g] = await sql`select id from menu_groups where id = ${grupo}`;
  if (!g) throw new ErroApi("Grupo não encontrado. Use listar_secoes para ver os grupos.", 404);
  const foto = await receberImagem(a, "itens");
  try {
    const [{ prox }] = await sql`select coalesce(max(sort_order), -1) + 1 as prox from items where group_id = ${grupo}`;
    const tags = Array.isArray(a.tags) ? a.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean).slice(0, 12) : [];
    const [novo] = await sql`
      insert into items (group_id, name, price, description, obs, salad_optional, status, featured, tags, image_key, sort_order)
      values (${grupo}, ${nome}, ${valor}, ${txt(a.description, 600) ?? null}, ${txt(a.obs, 120) ?? null}, ${a.salad_optional === true},
              ${status}, ${a.featured === true}, ${tags}, ${foto}, ${prox}) returning id`;
    await sql`insert into item_price_history (item_id, old_price, new_price, reason, changed_by) values (${novo.id}, null, ${valor}, 'Item criado', ${c.ator})`;
    await registrar(c.ator, "criar", "item", novo.id as number, `Criou "${nome}" por ${formatarPreco(valor)}`);
    atualizarSite();
    return { ok: true, msg: `"${nome}" criado por ${formatarPreco(valor)}.`, item: await itemCompleto(novo.id as number) };
  } catch (e) {
    if (foto) await apagarImagem(foto);
    throw e;
  }
}

async function editarItem(a: Record<string, unknown>, c: Chave) {
  const id = inteiro(a.id, "id");
  const [antes] = await sql`select * from items where id = ${id}`;
  if (!antes) throw new ErroApi("Item não encontrado.", 404);
  const novo = {
    name: a.name !== undefined ? txt(a.name, 160) : antes.name,
    price: a.price !== undefined ? preco(a.price) : n(antes.price),
    group_id: a.group_id !== undefined ? inteiro(a.group_id, "group_id") : antes.group_id,
    status: (a.status ?? antes.status) as Status,
    description: a.description !== undefined ? txt(a.description, 600) : antes.description,
    obs: a.obs !== undefined ? txt(a.obs, 120) : antes.obs,
    salad_optional: typeof a.salad_optional === "boolean" ? a.salad_optional : antes.salad_optional,
    featured: typeof a.featured === "boolean" ? a.featured : antes.featured,
    tags: Array.isArray(a.tags) ? a.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean).slice(0, 12) : antes.tags,
  };
  if (!novo.name) throw new ErroApi("O nome não pode ficar vazio.");
  if (!STATUS.includes(novo.status)) throw new ErroApi("status deve ser ativo, esgotado ou oculto.");
  if (novo.group_id !== antes.group_id) {
    const [g] = await sql`select id from menu_groups where id = ${novo.group_id}`;
    if (!g) throw new ErroApi("Grupo de destino não encontrado.", 404);
  }
  const fotoNova = await receberImagem(a, "itens");
  const imageKey = fotoNova ?? (a.remover_foto === true ? null : (antes.image_key as string | null));
  try {
    await sql`
      update items set group_id = ${novo.group_id}, name = ${novo.name}, price = ${novo.price}, description = ${novo.description},
        obs = ${novo.obs}, salad_optional = ${novo.salad_optional}, status = ${novo.status}, featured = ${novo.featured},
        tags = ${novo.tags}, image_key = ${imageKey}, updated_at = now()
      where id = ${id}`;
  } catch (e) {
    if (fotoNova) await apagarImagem(fotoNova);
    throw e;
  }
  if (n(antes.price) !== novo.price) {
    await sql`insert into item_price_history (item_id, old_price, new_price, reason, changed_by)
              values (${id}, ${antes.price}, ${novo.price}, ${txt(a.motivo, 200) ?? "Alterado pela integração"}, ${c.ator})`;
  }
  if (antes.image_key && antes.image_key !== imageKey) await apagarImagem(antes.image_key as string);
  const m: string[] = [];
  if (antes.name !== novo.name) m.push(`nome "${antes.name}" → "${novo.name}"`);
  if (n(antes.price) !== novo.price) m.push(`preço ${formatarPreco(n(antes.price))} → ${formatarPreco(novo.price)}`);
  if (antes.status !== novo.status) m.push(`status ${antes.status} → ${novo.status}`);
  if (antes.featured !== novo.featured) m.push(novo.featured ? "marcado como destaque" : "removido dos destaques");
  if (antes.group_id !== novo.group_id) m.push("mudou de seção");
  if ((antes.description ?? null) !== novo.description) m.push("descrição alterada");
  if ((antes.image_key ?? null) !== imageKey) m.push(imageKey ? "foto alterada" : "foto removida");
  await registrar(c.ator, "editar", "item", id, `Editou "${novo.name}"${m.length ? `: ${m.join("; ")}` : ""}`, { mudancas: m });
  atualizarSite();
  return { ok: true, msg: m.length ? `"${novo.name}": ${m.join("; ")}` : "Nada mudou.", item: await itemCompleto(id) };
}

async function alterarPreco(a: Record<string, unknown>, c: Chave) {
  const id = inteiro(a.id, "id");
  const valor = preco(a.price);
  const [antes] = await sql`select name, price from items where id = ${id}`;
  if (!antes) throw new ErroApi("Item não encontrado.", 404);
  if (n(antes.price) === valor) return { ok: true, msg: `"${antes.name}" já custa ${formatarPreco(valor)}.` };
  await sql`update items set price = ${valor}, updated_at = now() where id = ${id}`;
  await sql`insert into item_price_history (item_id, old_price, new_price, reason, changed_by)
            values (${id}, ${antes.price}, ${valor}, ${txt(a.motivo, 200) ?? "Alterado pela integração"}, ${c.ator})`;
  const resumo = `Preço de "${antes.name}": ${formatarPreco(n(antes.price))} → ${formatarPreco(valor)}`;
  await registrar(c.ator, "preco", "item", id, resumo);
  atualizarSite();
  return { ok: true, msg: resumo };
}

async function alterarStatus(a: Record<string, unknown>, c: Chave) {
  const id = inteiro(a.id, "id");
  const status = a.status as Status;
  if (!STATUS.includes(status)) throw new ErroApi("status deve ser ativo, esgotado ou oculto.");
  const [it] = await sql`update items set status = ${status}, updated_at = now() where id = ${id} returning name`;
  if (!it) throw new ErroApi("Item não encontrado.", 404);
  await registrar(c.ator, "status", "item", id, `"${it.name}" agora está ${status}`);
  atualizarSite();
  return { ok: true, msg: `"${it.name}" agora está ${status}.` };
}

async function destacar(a: Record<string, unknown>, c: Chave) {
  const id = inteiro(a.id, "id");
  const [it] = typeof a.featured === "boolean"
    ? await sql`update items set featured = ${a.featured}, updated_at = now() where id = ${id} returning name, featured`
    : await sql`update items set featured = not featured, updated_at = now() where id = ${id} returning name, featured`;
  if (!it) throw new ErroApi("Item não encontrado.", 404);
  const msg = `"${it.name}" ${it.featured ? "virou destaque" : "saiu dos destaques"}`;
  await registrar(c.ator, "destaque", "item", id, msg);
  atualizarSite();
  return { ok: true, msg };
}

async function duplicar(a: Record<string, unknown>, c: Chave) {
  const id = inteiro(a.id, "id");
  const [novo] = await sql`
    insert into items (group_id, name, price, description, obs, salad_optional, status, featured, tags, sort_order)
    select group_id, name || ' (cópia)', price, description, obs, salad_optional, 'oculto', false, tags, sort_order + 1
    from items where id = ${id} returning id, name, price`;
  if (!novo) throw new ErroApi("Item não encontrado.", 404);
  await sql`insert into item_price_history (item_id, old_price, new_price, reason, changed_by) values (${novo.id}, null, ${novo.price}, 'Item duplicado', ${c.ator})`;
  await registrar(c.ator, "criar", "item", novo.id as number, `Duplicou como "${novo.name}" (oculto até ser revisado)`);
  atualizarSite();
  return { ok: true, msg: `Cópia criada como "${novo.name}", oculta até ser revisada.`, item: await itemCompleto(novo.id as number) };
}

async function excluirItens(ids: number[], c: Chave) {
  if (!ids.length) throw new ErroApi("Informe ao menos um item.");
  const apagados = await sql`delete from items where id = any(${ids}) returning id, name, price, image_key`;
  if (!apagados.length) throw new ErroApi("Item não encontrado.", 404);
  for (const x of apagados) if (x.image_key) await apagarImagem(x.image_key as string);
  const resumo = apagados.length === 1
    ? `Excluiu "${apagados[0].name}" (${formatarPreco(n(apagados[0].price))})`
    : `Excluiu ${apagados.length} itens: ${apagados.map((x) => x.name).join(", ")}`;
  await registrar(c.ator, apagados.length === 1 ? "excluir" : "lote", "item", apagados.length === 1 ? (apagados[0].id as number) : null, resumo, apagados);
  atualizarSite();
  return { ok: true, msg: resumo, excluidos: apagados.map((x) => ({ id: x.id, name: x.name, price: n(x.price) })) };
}

async function lote(a: Record<string, unknown>, c: Chave) {
  const ids = Array.isArray(a.ids) ? [...new Set(a.ids.map(Number).filter((x) => Number.isInteger(x) && x > 0))].slice(0, 500) : [];
  if (!ids.length) throw new ErroApi("Informe os ids dos itens.");
  const acao = String(a.acao ?? "");
  let resumo: string;
  if ((STATUS as readonly string[]).includes(acao)) {
    await sql`update items set status = ${acao}, updated_at = now() where id = any(${ids})`;
    resumo = `${ids.length} itens marcados como ${acao}`;
  } else if (acao === "destacar" || acao === "tirar-destaque") {
    await sql`update items set featured = ${acao === "destacar"}, updated_at = now() where id = any(${ids})`;
    resumo = `${ids.length} itens ${acao === "destacar" ? "viraram destaque" : "saíram dos destaques"}`;
  } else if (acao === "mover") {
    const g = inteiro(a.group_id, "group_id");
    const [destino] = await sql`select coalesce(g.title, s.title) nome from menu_groups g join sections s on s.id = g.section_id where g.id = ${g}`;
    if (!destino) throw new ErroApi("Grupo de destino não existe.", 404);
    await sql`update items set group_id = ${g}, updated_at = now() where id = any(${ids})`;
    resumo = `${ids.length} itens movidos para ${destino.nome}`;
  } else {
    throw new ErroApi('acao deve ser ativo, esgotado, oculto, destacar, tirar-destaque ou mover (para excluir use excluir_itens).');
  }
  await registrar(c.ator, "lote", "item", null, resumo, { ids, acao });
  atualizarSite();
  return { ok: true, msg: resumo };
}

/* ------------------------------------------------------------------ */
/* Reajuste                                                            */
/* ------------------------------------------------------------------ */

async function reajuste(a: Record<string, unknown>, c: Chave, simular: boolean) {
  const escopo = String(a.escopo ?? "todos");
  if (!["todos", "secao", "grupo", "selecao"].includes(escopo)) throw new ErroApi("escopo deve ser todos, secao, grupo ou selecao.");
  const tipo = String(a.tipo ?? "percentual");
  if (tipo !== "percentual" && tipo !== "valor") throw new ErroApi("tipo deve ser percentual ou valor.");
  const valor = Number(a.valor);
  if (!Number.isFinite(valor) || valor === 0 || valor < -90 || valor > 1000) throw new ErroApi("valor deve ser diferente de zero (entre -90 e 1000).");
  const arred = String(a.arredondamento ?? "nenhum") as Arredondamento;
  if (!["nenhum", "inteiro", "meio", "noventa"].includes(arred)) throw new ErroApi("arredondamento deve ser nenhum, inteiro, meio ou noventa.");
  const alvo = a.alvo !== undefined ? Number(a.alvo) : undefined;
  const ids = Array.isArray(a.ids) ? a.ids.map(Number) : [];
  const motivo = txt(a.motivo, 200);
  if (!simular && (!motivo || motivo.length < 3)) throw new ErroApi("Descreva o motivo do reajuste (motivo).");

  const todos = await sql`select i.id, i.name, i.price, i.status, g.id as group_id, g.section_id from items i join menu_groups g on g.id = i.group_id`;
  const sel = todos.filter((i) => {
    if (a.incluir_ocultos !== true && i.status === "oculto") return false;
    if (escopo === "secao") return i.section_id === alvo;
    if (escopo === "grupo") return i.group_id === alvo;
    if (escopo === "selecao") return ids.includes(Number(i.id));
    return true;
  });
  const mudancas = sel
    .map((i) => ({ id: Number(i.id), nome: String(i.name), antes: n(i.price), depois: reajustar(n(i.price), tipo as "percentual" | "valor", valor, arred) }))
    .filter((m) => m.antes !== m.depois);
  const totalAntes = mudancas.reduce((s, m) => s + m.antes, 0);
  const totalDepois = mudancas.reduce((s, m) => s + m.depois, 0);
  if (simular) return { simulacao: true, itens_afetados: mudancas.length, soma_antes: totalAntes, soma_depois: totalDepois, mudancas };
  if (!mudancas.length) throw new ErroApi("Nenhum preço mudaria com esses parâmetros.");
  await transacao(async (q) => {
    for (const m of mudancas) {
      await q("update items set price = $1, updated_at = now() where id = $2", [m.depois, m.id]);
      await q("insert into item_price_history (item_id, old_price, new_price, reason, changed_by) values ($1,$2,$3,$4,$5)", [m.id, m.antes, m.depois, motivo, c.ator]);
    }
  });
  const desc = tipo === "percentual" ? `${valor > 0 ? "+" : ""}${valor}%` : `${valor > 0 ? "+" : ""}${formatarPreco(valor)}`;
  const parametros = { escopo, alvo, ids, tipo, valor, arredondamento: arred, incluirOcultos: a.incluir_ocultos === true, motivo };
  await registrar(c.ator, "reajuste", "preco", null, `Reajuste de ${desc} em ${mudancas.length} itens (${motivo})`, { parametros, mudancas });
  atualizarSite();
  return { ok: true, msg: `${mudancas.length} preços atualizados (${desc}).`, mudancas };
}

async function desfazerReajuste(a: Record<string, unknown>, c: Chave) {
  const auditId = inteiro(a.audit_id, "audit_id");
  const [log] = await sql`select details, summary from audit_log where id = ${auditId} and action = 'reajuste'`;
  if (!log) throw new ErroApi("Reajuste não encontrado. Use listar_historico com entidade preco.", 404);
  const mudancas = (log.details as { mudancas: { id: number; antes: number; depois: number }[] }).mudancas;
  let revertidos = 0;
  await transacao(async (q) => {
    for (const m of mudancas) {
      const r = await q("update items set price = $1, updated_at = now() where id = $2 and price = $3 returning id", [m.antes, m.id, m.depois]);
      if (r.length) {
        revertidos++;
        await q("insert into item_price_history (item_id, old_price, new_price, reason, changed_by) values ($1,$2,$3,$4,$5)", [m.id, m.depois, m.antes, `Desfeito: ${log.summary}`, c.ator]);
      }
    }
  });
  await registrar(c.ator, "desfazer", "preco", auditId, `Desfez reajuste (${revertidos} de ${mudancas.length} preços voltaram)`);
  atualizarSite();
  return { ok: true, msg: `${revertidos} de ${mudancas.length} preços voltaram ao valor anterior.` };
}

/* ------------------------------------------------------------------ */
/* Seções, grupos e fotos                                              */
/* ------------------------------------------------------------------ */

async function salvarSecao(a: Record<string, unknown>, c: Chave) {
  const id = a.id ? inteiro(a.id, "id") : null;
  try {
    if (id) {
      const [s] = await sql`select * from sections where id = ${id}`;
      if (!s) throw new ErroApi("Seção não encontrada.", 404);
      const titulo = a.title !== undefined ? txt(a.title, 80) : s.title;
      if (!titulo) throw new ErroApi("O nome da seção não pode ficar vazio.");
      const sub = a.subtitle !== undefined ? txt(a.subtitle, 120) : s.subtitle;
      const vis = typeof a.visible === "boolean" ? a.visible : s.visible;
      const slug = a.slug !== undefined ? slugificar(String(a.slug)) || s.slug : s.slug;
      await sql`update sections set title = ${titulo}, subtitle = ${sub}, visible = ${vis}, slug = ${slug}, updated_at = now() where id = ${id}`;
      await registrar(c.ator, "editar", "secao", id, `Editou a seção "${titulo}"${vis !== s.visible ? (vis ? " (visível)" : " (escondida)") : ""}`);
      atualizarSite();
      return { ok: true, msg: `Seção "${titulo}" salva.` };
    }
    const titulo = txt(a.title, 80);
    if (!titulo) throw new ErroApi("Informe o nome da seção (title).");
    const slug = slugificar(String(a.slug ?? titulo)) || `secao-${Date.now()}`;
    const [{ prox }] = await sql`select coalesce(max(sort_order), -1) + 1 as prox from sections`;
    const [nova] = await sql`insert into sections (slug, title, subtitle, visible, sort_order) values (${slug}, ${titulo}, ${txt(a.subtitle, 120) ?? null}, ${a.visible !== false}, ${prox}) returning id`;
    const [g] = await sql`insert into menu_groups (section_id, sort_order) values (${nova.id}, 0) returning id`;
    await registrar(c.ator, "criar", "secao", nova.id as number, `Criou a seção "${titulo}"`);
    atualizarSite();
    return { ok: true, msg: `Seção "${titulo}" criada.`, section_id: nova.id, group_id: g.id };
  } catch (e) {
    if (e instanceof Error && e.message.includes("sections_slug_key")) throw new ErroApi("Já existe uma seção com esse endereço (slug).");
    throw e;
  }
}

async function excluirSecao(a: Record<string, unknown>, c: Chave) {
  const id = inteiro(a.id, "id");
  const [{ qtd }] = await sql`select count(*)::int qtd from items i join menu_groups g on g.id = i.group_id where g.section_id = ${id}`;
  if (qtd > 0) throw new ErroApi(`A seção ainda tem ${qtd} itens. Mova ou exclua os itens antes.`);
  const fotos = await sql`select src from section_photos where section_id = ${id}`;
  const [s] = await sql`delete from sections where id = ${id} returning title`;
  if (!s) throw new ErroApi("Seção não encontrada.", 404);
  for (const f of fotos) if (!String(f.src).startsWith("/")) await apagarImagem(f.src as string);
  await registrar(c.ator, "excluir", "secao", id, `Excluiu a seção "${s.title}"`);
  atualizarSite();
  return { ok: true, msg: `Seção "${s.title}" excluída.` };
}

async function salvarGrupo(a: Record<string, unknown>, c: Chave) {
  const id = a.id ? inteiro(a.id, "id") : null;
  if (id) {
    const [g] = await sql`select * from menu_groups where id = ${id}`;
    if (!g) throw new ErroApi("Grupo não encontrado.", 404);
    const titulo = a.title !== undefined ? txt(a.title, 80) : g.title;
    const nota = a.note !== undefined ? txt(a.note, 200) : g.note;
    await sql`update menu_groups set title = ${titulo}, note = ${nota}, updated_at = now() where id = ${id}`;
    await registrar(c.ator, "editar", "grupo", id, `Editou o grupo "${titulo ?? "(sem título)"}"`);
    atualizarSite();
    return { ok: true, msg: "Grupo salvo." };
  }
  const secao = inteiro(a.section_id, "section_id");
  const [s] = await sql`select id from sections where id = ${secao}`;
  if (!s) throw new ErroApi("Seção não encontrada.", 404);
  const titulo = txt(a.title, 80) ?? null;
  const [{ prox }] = await sql`select coalesce(max(sort_order), -1) + 1 as prox from menu_groups where section_id = ${secao}`;
  const [g] = await sql`insert into menu_groups (section_id, title, note, sort_order) values (${secao}, ${titulo}, ${txt(a.note, 200) ?? null}, ${prox}) returning id`;
  await registrar(c.ator, "criar", "grupo", g.id as number, `Criou o grupo "${titulo ?? "(sem título)"}"`);
  atualizarSite();
  return { ok: true, msg: "Grupo criado.", group_id: g.id };
}

async function excluirGrupo(a: Record<string, unknown>, c: Chave) {
  const id = inteiro(a.id, "id");
  const [{ qtd }] = await sql`select count(*)::int qtd from items where group_id = ${id}`;
  if (qtd > 0) throw new ErroApi(`O grupo tem ${qtd} itens. Mova ou exclua os itens antes.`);
  const [g] = await sql`delete from menu_groups where id = ${id} returning title`;
  if (!g) throw new ErroApi("Grupo não encontrado.", 404);
  await registrar(c.ator, "excluir", "grupo", id, `Excluiu o grupo "${g.title ?? "(sem título)"}"`);
  atualizarSite();
  return { ok: true, msg: "Grupo excluído." };
}

async function adicionarFoto(a: Record<string, unknown>, c: Chave) {
  const secao = inteiro(a.section_id, "section_id");
  const [s] = await sql`select title from sections where id = ${secao}`;
  if (!s) throw new ErroApi("Seção não encontrada.", 404);
  const key = await receberImagem(a, "secoes");
  if (!key) throw new ErroApi("Envie a foto em image_url (https) ou image_base64.");
  const alt = txt(a.alt, 140) ?? "";
  const shape = a.shape === "paisagem" ? "paisagem" : "retrato";
  const [{ prox }] = await sql`select coalesce(max(sort_order), -1) + 1 as prox from section_photos where section_id = ${secao}`;
  const [f] = await sql`insert into section_photos (section_id, src, alt, shape, sort_order) values (${secao}, ${key}, ${alt}, ${shape}, ${prox}) returning id`;
  await registrar(c.ator, "criar", "foto", secao, `Adicionou foto "${alt || "sem descrição"}" em ${s.title}`);
  atualizarSite();
  return { ok: true, msg: "Foto adicionada.", photo_id: f.id, url: urlImg(key) };
}

async function editarFoto(a: Record<string, unknown>, c: Chave) {
  const id = inteiro(a.id, "id");
  const [f] = await sql`select alt, shape from section_photos where id = ${id}`;
  if (!f) throw new ErroApi("Foto não encontrada.", 404);
  const alt = a.alt !== undefined ? (txt(a.alt, 140) ?? "") : f.alt;
  const shape = a.shape === "paisagem" || a.shape === "retrato" ? a.shape : f.shape;
  await sql`update section_photos set alt = ${alt}, shape = ${shape} where id = ${id}`;
  await registrar(c.ator, "editar", "foto", id, `Editou foto "${alt || "sem descrição"}"`);
  atualizarSite();
  return { ok: true, msg: "Foto atualizada." };
}

async function excluirFoto(a: Record<string, unknown>, c: Chave) {
  const id = inteiro(a.id, "id");
  const [f] = await sql`delete from section_photos where id = ${id} returning src, alt, section_id`;
  if (!f) throw new ErroApi("Foto não encontrada.", 404);
  if (!String(f.src).startsWith("/")) await apagarImagem(f.src as string);
  await registrar(c.ator, "excluir", "foto", f.section_id as number, `Removeu foto "${f.alt || "sem descrição"}"`);
  atualizarSite();
  return { ok: true, msg: "Foto removida." };
}

/* ------------------------------------------------------------------ */
/* Textos do site                                                      */
/* ------------------------------------------------------------------ */

async function salvarTextos(a: Record<string, unknown>, c: Chave) {
  const atual = await lerConteudo();
  const valores: Record<string, unknown> = {};
  if (a.intro_titulo !== undefined || a.intro_texto !== undefined) {
    valores.intro = {
      titulo: a.intro_titulo !== undefined ? (txt(a.intro_titulo, 120) ?? "") : atual.intro.titulo,
      texto: a.intro_texto !== undefined ? (txt(a.intro_texto, 2000) ?? "") : atual.intro.texto,
    };
  }
  if (Array.isArray(a.avisos)) valores.avisos = a.avisos.map((x) => String(x).trim()).filter(Boolean).slice(0, 30);
  if (Array.isArray(a.historia)) valores.historia = a.historia.map((x) => String(x).trim()).filter(Boolean).slice(0, 30);
  if (a.historia_fecho !== undefined) valores.historia_fecho = txt(a.historia_fecho, 600) ?? "";
  if (a.contatos && typeof a.contatos === "object") {
    const k = a.contatos as Record<string, unknown>;
    const base = atual.contatos as Record<string, string>;
    const v = (campo: string, max: number) => (k[campo] !== undefined ? (txt(k[campo], max) ?? "") : (base[campo] ?? ""));
    const telefone = v("telefone", 40);
    const whatsapp = k.whatsapp !== undefined ? String(k.whatsapp) : "";
    const instagram = v("instagram", 80), facebook = v("facebook", 80), endereco = v("endereco", 200);
    valores.contatos = {
      ...base,
      telefone,
      telefoneLink: `tel:+55${telefone.replace(/\D/g, "")}`,
      whatsappLink: whatsapp ? `https://wa.me/55${whatsapp.replace(/\D/g, "")}` : base.whatsappLink ?? `https://wa.me/55${telefone.replace(/\D/g, "")}`,
      instagram, instagramLink: `https://www.instagram.com/${instagram.replace(/^@/, "").trim()}/`,
      facebook, facebookLink: `https://www.facebook.com/${facebook.replace(/^@/, "").trim()}`,
      email: v("email", 120),
      endereco, mapaLink: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}`,
    };
  }
  const chaves = Object.keys(valores);
  if (!chaves.length) throw new ErroApi("Nada para salvar: envie intro_titulo, intro_texto, avisos, historia, historia_fecho ou contatos.");
  await transacao(async (q) => {
    for (const [k, v] of Object.entries(valores)) {
      await q(`insert into site_settings (key, value, updated_by, updated_at) values ($1, $2, $3, now())
               on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`, [k, JSON.stringify(v), c.ator]);
    }
  });
  await registrar(c.ator, "editar", "conteudo", null, `Atualizou textos do site (${chaves.join(", ")})`);
  atualizarSite();
  return { ok: true, msg: `Textos atualizados: ${chaves.join(", ")}.`, conteudo: await lerConteudo() };
}

/* ------------------------------------------------------------------ */
/* Backup                                                              */
/* ------------------------------------------------------------------ */

type Backup = {
  versao: 1;
  secoes: { slug: string; title: string; subtitle: string | null; visible: boolean;
    grupos: { title: string | null; note: string | null; itens: { name: string; price: number; description: string | null; obs: string | null; salad_optional: boolean; status: Status; featured: boolean; tags: string[]; image_key: string | null }[] }[];
    fotos: { src: string; alt: string; shape: string }[] }[];
  conteudo: Record<string, unknown>;
};

async function restaurar(a: Record<string, unknown>, c: Chave) {
  if (String(a.confirmacao ?? "").toUpperCase() !== "RESTAURAR") throw new ErroApi('Para restaurar, envie também confirmacao: "RESTAURAR".');
  const b = a.backup as Backup;
  if (!b || b.versao !== 1 || !Array.isArray(b.secoes)) throw new ErroApi("Backup inválido: use um JSON exportado por exportar_backup ou pelo painel.");
  let total = 0;
  await transacao(async (q) => {
    await q("delete from items"); await q("delete from section_photos"); await q("delete from menu_groups"); await q("delete from sections");
    for (const [si, s] of b.secoes.entries()) {
      const [sec] = await q("insert into sections (slug, title, subtitle, visible, sort_order) values ($1,$2,$3,$4,$5) returning id", [slugificar(s.slug || s.title), s.title, s.subtitle, s.visible !== false, si]);
      for (const [gi, g] of (s.grupos ?? []).entries()) {
        const [gr] = await q("insert into menu_groups (section_id, title, note, sort_order) values ($1,$2,$3,$4) returning id", [sec.id, g.title, g.note, gi]);
        for (const [ii, it] of (g.itens ?? []).entries()) {
          const p = Number(it.price);
          if (!it.name || !Number.isFinite(p) || p < 0) throw new ErroApi(`Item inválido no backup: ${it.name}`);
          const [novo] = await q(`insert into items (group_id, name, price, description, obs, salad_optional, status, featured, tags, image_key, sort_order)
                                  values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`,
            [gr.id, it.name, p, it.description, it.obs, !!it.salad_optional, STATUS.includes(it.status) ? it.status : "ativo", !!it.featured, it.tags ?? [], it.image_key, ii]);
          await q("insert into item_price_history (item_id, old_price, new_price, reason, changed_by) values ($1, null, $2, 'Restaurado de backup', $3)", [novo.id, p, c.ator]);
          total++;
        }
      }
      for (const [fi, ft] of (s.fotos ?? []).entries()) {
        await q("insert into section_photos (section_id, src, alt, shape, sort_order) values ($1,$2,$3,$4,$5)", [sec.id, ft.src, ft.alt ?? "", ft.shape === "paisagem" ? "paisagem" : "retrato", fi]);
      }
    }
    for (const [k, v] of Object.entries(b.conteudo ?? {})) {
      await q(`insert into site_settings (key, value, updated_by) values ($1,$2,$3)
               on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`, [k, JSON.stringify(v), c.ator]);
    }
  });
  await registrar(c.ator, "restaurar", "backup", null, `Restaurou backup com ${b.secoes.length} seções e ${total} itens`);
  atualizarSite();
  return { ok: true, msg: `Backup restaurado: ${b.secoes.length} seções e ${total} itens.` };
}

/* ------------------------------------------------------------------ */
/* Ferramentas MCP                                                     */
/* ------------------------------------------------------------------ */

type Ferramenta = {
  name: string; description: string; tipo: "ler" | "gravar" | "excluir";
  inputSchema: Record<string, unknown>;
  run: (a: Record<string, unknown>, c: Chave) => Promise<unknown>;
};
const obj = (properties: Record<string, unknown> = {}, required: string[] = []) => ({ type: "object", properties, required, additionalProperties: false });
const ID = { type: "integer", minimum: 1 };
const CONFIRMAR = { type: "boolean", description: "true somente depois que o usuário confirmar a exclusão" };
const FOTO = {
  image_url: { type: "string", description: "Link https de uma foto JPG, PNG ou WebP (até 5 MB)" },
  image_base64: { type: "string", description: "Foto em base64 (alternativa ao image_url)" },
};
const ITEM_CAMPOS = {
  name: { type: "string", maxLength: 160 },
  price: { type: "number", minimum: 0, description: "Preço em reais, ex.: 115.9" },
  group_id: { ...ID, description: "Grupo do item (veja listar_secoes)" },
  status: { type: "string", enum: STATUS },
  description: { type: ["string", "null"], maxLength: 600 },
  obs: { type: ["string", "null"], maxLength: 120, description: "Observação curta, ex.: serve 2 pessoas" },
  salad_optional: { type: "boolean" },
  featured: { type: "boolean" },
  tags: { type: "array", items: { type: "string" }, maxItems: 12 },
  ...FOTO,
};

export const FERRAMENTAS: Ferramenta[] = [
  /* leitura */
  { name: "cardapio_painel", tipo: "ler", description: "Visão geral do cardápio: itens no ar, preço médio, faixa de preços, esgotados, destaques, nota de saúde (0 a 100) e alterações dos últimos 7 dias.", inputSchema: obj(), run: () => painel() },
  { name: "listar_secoes", tipo: "ler", description: "Seções do cardápio com seus grupos (ids para cadastrar itens), quantidade de itens e fotos da faixa.", inputSchema: obj(), run: async () => ({ data: await listarSecoesCompleto() }) },
  {
    name: "listar_itens", tipo: "ler", description: "Lista os itens com preço, status, destaque, grupo e foto. Filtros opcionais por busca, seção, grupo, status e destaque.",
    inputSchema: obj({ busca: { type: "string" }, section_id: ID, group_id: ID, status: { type: "string", enum: STATUS }, featured: { type: "boolean" } }),
    run: (a) => listarItens(a),
  },
  {
    name: "detalhe_item", tipo: "ler", description: "Um item com todos os campos e o histórico de preços.", inputSchema: obj({ id: ID }, ["id"]),
    run: async (a) => ({ item: await itemCompleto(inteiro(a.id, "id")), historico_precos: (await historicoPrecos({ item_id: a.id, limit: 50 })).data }),
  },
  { name: "historico_precos", tipo: "ler", description: "Mudanças de preço (de um item ou de todos), da mais recente para a mais antiga.", inputSchema: obj({ item_id: ID, limit: { type: "integer", minimum: 1, maximum: 500 } }), run: (a) => historicoPrecos(a) },
  {
    name: "listar_historico", tipo: "ler", description: "Histórico de alterações do painel (quem mudou o quê). entidade: item, preco, secao, grupo, foto, conteudo, backup. Reajustes têm desfazivel=true.",
    inputSchema: obj({ entidade: { type: "string" }, busca: { type: "string" }, limit: { type: "integer", minimum: 1, maximum: 500 } }), run: (a) => historico(a),
  },
  { name: "ver_textos", tipo: "ler", description: "Textos do site: introdução, avisos, história e contatos.", inputSchema: obj(), run: () => lerConteudo() },
  {
    name: "simular_reajuste", tipo: "ler", description: "Mostra como ficariam os preços num reajuste, sem gravar nada. Use antes de aplicar_reajuste.",
    inputSchema: obj({
      escopo: { type: "string", enum: ["todos", "secao", "grupo", "selecao"] }, alvo: { type: "integer", description: "id da seção ou do grupo" },
      ids: { type: "array", items: ID }, tipo: { type: "string", enum: ["percentual", "valor"] }, valor: { type: "number", description: "ex.: 10 = +10% ou +R$ 10; negativo reduz" },
      arredondamento: { type: "string", enum: ["nenhum", "inteiro", "meio", "noventa"] }, incluir_ocultos: { type: "boolean" },
    }, ["escopo", "tipo", "valor"]),
    run: (a, c) => reajuste(a, c, true),
  },
  { name: "exportar_backup", tipo: "ler", description: "Backup completo do cardápio em JSON (seções, grupos, itens, fotos e textos), no mesmo formato do painel.", inputSchema: obj(), run: () => backup() },

  /* gravação */
  { name: "criar_item", tipo: "gravar", description: "Cadastra um item no cardápio. Aparece no site na hora (a menos que status seja oculto).", inputSchema: obj(ITEM_CAMPOS, ["name", "price", "group_id"]), run: (a, c) => criarItem(a, c) },
  {
    name: "editar_item", tipo: "gravar", description: "Altera qualquer campo de um item. Envie só o que muda. remover_foto: true tira a foto.",
    inputSchema: obj({ id: ID, ...ITEM_CAMPOS, remover_foto: { type: "boolean" }, motivo: { type: "string", description: "Motivo da mudança de preço" } }, ["id"]),
    run: (a, c) => editarItem(a, c),
  },
  { name: "alterar_preco", tipo: "gravar", description: "Muda o preço de um item e guarda no histórico.", inputSchema: obj({ id: ID, price: ITEM_CAMPOS.price, motivo: { type: "string" } }, ["id", "price"]), run: (a, c) => alterarPreco(a, c) },
  { name: "alterar_status", tipo: "gravar", description: "ativo = à venda; esgotado = aparece riscado; oculto = some do site.", inputSchema: obj({ id: ID, status: { type: "string", enum: STATUS } }, ["id", "status"]), run: (a, c) => alterarStatus(a, c) },
  { name: "destacar_item", tipo: "gravar", description: "Marca ou desmarca um item como destaque da casa (sem featured, alterna).", inputSchema: obj({ id: ID, featured: { type: "boolean" } }, ["id"]), run: (a, c) => destacar(a, c) },
  { name: "duplicar_item", tipo: "gravar", description: "Cria uma cópia oculta do item para revisar.", inputSchema: obj({ id: ID }, ["id"]), run: (a, c) => duplicar(a, c) },
  { name: "mover_item", tipo: "gravar", description: "Sobe ou desce o item dentro do grupo.", inputSchema: obj({ id: ID, direcao: { type: "string", enum: ["cima", "baixo"] } }, ["id", "direcao"]), run: async (a) => { await reordenar("items", "group_id", inteiro(a.id, "id"), String(a.direcao)); atualizarSite(); return { ok: true, msg: "Ordem atualizada." }; } },
  {
    name: "acao_em_lote", tipo: "gravar", description: "Aplica a vários itens: ativo, esgotado, oculto, destacar, tirar-destaque ou mover (com group_id).",
    inputSchema: obj({ ids: { type: "array", items: ID, minItems: 1, maxItems: 500 }, acao: { type: "string", enum: [...STATUS, "destacar", "tirar-destaque", "mover"] }, group_id: ID }, ["ids", "acao"]),
    run: (a, c) => lote(a, c),
  },
  {
    name: "aplicar_reajuste", tipo: "gravar", description: "Reajusta preços em massa e grava no histórico (pode ser desfeito com desfazer_reajuste). Mostre a simulação ao usuário antes.",
    inputSchema: obj({
      escopo: { type: "string", enum: ["todos", "secao", "grupo", "selecao"] }, alvo: { type: "integer" }, ids: { type: "array", items: ID },
      tipo: { type: "string", enum: ["percentual", "valor"] }, valor: { type: "number" }, arredondamento: { type: "string", enum: ["nenhum", "inteiro", "meio", "noventa"] },
      incluir_ocultos: { type: "boolean" }, motivo: { type: "string", minLength: 3 },
    }, ["escopo", "tipo", "valor", "motivo"]),
    run: (a, c) => reajuste(a, c, false),
  },
  { name: "desfazer_reajuste", tipo: "gravar", description: "Volta os preços de um reajuste (audit_id vem de listar_historico). Itens mexidos depois não são alterados.", inputSchema: obj({ audit_id: ID }, ["audit_id"]), run: (a, c) => desfazerReajuste(a, c) },
  {
    name: "salvar_secao", tipo: "gravar", description: "Cria (sem id) ou edita (com id) uma seção. visible=false esconde a seção do site. Uma seção nova já vem com um grupo sem título.",
    inputSchema: obj({ id: ID, title: { type: "string", maxLength: 80 }, subtitle: { type: ["string", "null"], maxLength: 120 }, slug: { type: "string" }, visible: { type: "boolean" } }),
    run: (a, c) => salvarSecao(a, c),
  },
  { name: "mover_secao", tipo: "gravar", description: "Sobe ou desce a seção no cardápio.", inputSchema: obj({ id: ID, direcao: { type: "string", enum: ["cima", "baixo"] } }, ["id", "direcao"]), run: async (a) => { await reordenar("sections", null, inteiro(a.id, "id"), String(a.direcao)); atualizarSite(); return { ok: true, msg: "Ordem atualizada." }; } },
  {
    name: "salvar_grupo", tipo: "gravar", description: "Cria (com section_id) ou edita (com id) um grupo dentro de uma seção, ex.: Cervejas em Bebidas.",
    inputSchema: obj({ id: ID, section_id: ID, title: { type: ["string", "null"], maxLength: 80 }, note: { type: ["string", "null"], maxLength: 200 } }),
    run: (a, c) => salvarGrupo(a, c),
  },
  { name: "mover_grupo", tipo: "gravar", description: "Sobe ou desce o grupo dentro da seção.", inputSchema: obj({ id: ID, direcao: { type: "string", enum: ["cima", "baixo"] } }, ["id", "direcao"]), run: async (a) => { await reordenar("menu_groups", "section_id", inteiro(a.id, "id"), String(a.direcao)); atualizarSite(); return { ok: true, msg: "Ordem atualizada." }; } },
  {
    name: "adicionar_foto_secao", tipo: "gravar", description: "Adiciona uma foto à faixa de fotos de uma seção.",
    inputSchema: obj({ section_id: ID, ...FOTO, alt: { type: "string", maxLength: 140 }, shape: { type: "string", enum: ["retrato", "paisagem"] } }, ["section_id"]),
    run: (a, c) => adicionarFoto(a, c),
  },
  { name: "editar_foto_secao", tipo: "gravar", description: "Muda a descrição ou o formato de uma foto da seção.", inputSchema: obj({ id: ID, alt: { type: "string", maxLength: 140 }, shape: { type: "string", enum: ["retrato", "paisagem"] } }, ["id"]), run: (a, c) => editarFoto(a, c) },
  { name: "mover_foto_secao", tipo: "gravar", description: "Sobe ou desce a foto na faixa da seção.", inputSchema: obj({ id: ID, direcao: { type: "string", enum: ["cima", "baixo"] } }, ["id", "direcao"]), run: async (a) => { await reordenar("section_photos", "section_id", inteiro(a.id, "id"), String(a.direcao)); atualizarSite(); return { ok: true, msg: "Ordem atualizada." }; } },
  {
    name: "salvar_textos", tipo: "gravar", description: "Atualiza os textos do site. Envie só o que muda: intro_titulo, intro_texto, avisos (lista), historia (lista de parágrafos), historia_fecho, contatos {telefone, whatsapp, instagram, facebook, email, endereco}.",
    inputSchema: obj({
      intro_titulo: { type: "string" }, intro_texto: { type: "string" }, avisos: { type: "array", items: { type: "string" } }, historia: { type: "array", items: { type: "string" } }, historia_fecho: { type: "string" },
      contatos: { type: "object", properties: { telefone: { type: "string" }, whatsapp: { type: "string" }, instagram: { type: "string" }, facebook: { type: "string" }, email: { type: "string" }, endereco: { type: "string" } }, additionalProperties: false },
    }),
    run: (a, c) => salvarTextos(a, c),
  },

  /* exclusão (pedem confirmar: true) */
  { name: "excluir_item", tipo: "excluir", description: "Apaga um item do cardápio (some do site). Peça confirmação antes.", inputSchema: obj({ id: ID, confirmar: CONFIRMAR }, ["id", "confirmar"]), run: (a, c) => { exigirConfirmacao(a); return excluirItens([inteiro(a.id, "id")], c); } },
  {
    name: "excluir_itens", tipo: "excluir", description: "Apaga vários itens de uma vez. Peça confirmação listando os itens antes.",
    inputSchema: obj({ ids: { type: "array", items: ID, minItems: 1, maxItems: 500 }, confirmar: CONFIRMAR }, ["ids", "confirmar"]),
    run: (a, c) => { exigirConfirmacao(a); return excluirItens([...new Set((a.ids as unknown[]).map(Number).filter((x) => Number.isInteger(x) && x > 0))], c); },
  },
  { name: "excluir_secao", tipo: "excluir", description: "Apaga uma seção vazia (sem itens) e suas fotos.", inputSchema: obj({ id: ID, confirmar: CONFIRMAR }, ["id", "confirmar"]), run: (a, c) => { exigirConfirmacao(a); return excluirSecao(a, c); } },
  { name: "excluir_grupo", tipo: "excluir", description: "Apaga um grupo vazio (sem itens).", inputSchema: obj({ id: ID, confirmar: CONFIRMAR }, ["id", "confirmar"]), run: (a, c) => { exigirConfirmacao(a); return excluirGrupo(a, c); } },
  { name: "excluir_foto_secao", tipo: "excluir", description: "Remove uma foto da faixa da seção.", inputSchema: obj({ id: ID, confirmar: CONFIRMAR }, ["id", "confirmar"]), run: (a, c) => { exigirConfirmacao(a); return excluirFoto(a, c); } },
  {
    name: "restaurar_backup", tipo: "excluir", description: 'Substitui o cardápio inteiro pelo backup informado. Muito destrutivo: só com pedido explícito, confirmar: true e confirmacao: "RESTAURAR". Exporte um backup antes.',
    inputSchema: obj({ backup: { type: "object" }, confirmacao: { type: "string" }, confirmar: CONFIRMAR }, ["backup", "confirmacao", "confirmar"]),
    run: (a, c) => { exigirConfirmacao(a); return restaurar(a, c); },
  },
];

export const INSTRUCOES =
  "Cardápio do restaurante Pedacinho do Céu (cardapio.restpedacinhodoceu.com.br). Preços em reais (número, ex.: 115.9). " +
  "Toda mudança aparece no site na hora e fica no histórico do painel. Antes de qualquer exclusão, mostre ao usuário o que será apagado e só envie confirmar: true depois de um sim claro. " +
  "Antes de aplicar_reajuste, rode simular_reajuste e mostre o resultado. Para cadastrar um item, pegue o group_id em listar_secoes. " +
  "O cardápio não tem pedidos nem vendas: as vendas do restaurante ficam no sistema de Gestão de Equipe.";
