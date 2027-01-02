"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { registrar } from "@/lib/audit";
import { exigirAdmin, type Admin } from "@/lib/auth";
import { sql, transacao } from "@/lib/db";
import { apagarImagem, enviarImagem } from "@/lib/s3";
import { assinarSessao, SESSION_COOKIE, SESSION_HORAS } from "@/lib/session";
import { formatarPreco, lerPreco, reajustar, slugificar, type Arredondamento } from "@/lib/util";

export type Resultado = { ok?: boolean; erro?: string; msg?: string };

/** Atualiza o site público e as telas do painel. */
function atualizarTudo() {
  revalidatePath("/");
  revalidatePath("/admin", "layout");
}

const texto = (f: FormData, k: string, max = 2000) => {
  const v = String(f.get(k) ?? "").trim().slice(0, max);
  return v === "" ? null : v;
};

const id = z.coerce.number().int().positive();
const STATUS = ["ativo", "esgotado", "oculto"] as const;
type Status = (typeof STATUS)[number];
const NOME_STATUS: Record<Status, string> = { ativo: "ativo", esgotado: "esgotado", oculto: "oculto" };

function erroMsg(e: unknown) {
  unstable_rethrow(e); // deixa redirect()/notFound() seguirem
  return e instanceof Error ? e.message : "Erro inesperado.";
}

/* ------------------------------------------------------------------ */
/* Itens                                                              */
/* ------------------------------------------------------------------ */

export async function salvarItem(_: Resultado, f: FormData): Promise<Resultado> {
  const admin = await exigirAdmin();
  const itemId = f.get("id") ? Number(f.get("id")) : null;

  const nome = texto(f, "name", 160);
  const preco = lerPreco(String(f.get("price") ?? ""));
  const grupo = id.safeParse(f.get("group_id"));
  const status = String(f.get("status") ?? "ativo") as Status;
  if (!nome) return { erro: "Informe o nome do item." };
  if (preco === null) return { erro: "Preço inválido. Use o formato 115,00." };
  if (!grupo.success) return { erro: "Escolha a seção/grupo do item." };
  if (!STATUS.includes(status)) return { erro: "Status inválido." };

  const dados = {
    nome,
    preco,
    grupo: grupo.data,
    status,
    descricao: texto(f, "description", 600),
    obs: texto(f, "obs", 120),
    salada: f.get("salad_optional") === "on",
    destaque: f.get("featured") === "on",
    tags: String(f.get("tags") ?? "")
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 12),
    motivo: texto(f, "motivo", 200),
  };

  let novaFoto: string | null = null;
  try {
    const foto = f.get("foto");
    if (foto instanceof File && foto.size > 0) novaFoto = await enviarImagem(foto, "itens");

    if (itemId) {
      const [antes] = await sql`select * from items where id = ${itemId}`;
      if (!antes) return { erro: "Item não encontrado." };
      const removerFoto = f.get("remover_foto") === "on";
      const imageKey = novaFoto ?? (removerFoto ? null : antes.image_key);

      await sql`
        update items set group_id = ${dados.grupo}, name = ${dados.nome}, price = ${dados.preco},
          description = ${dados.descricao}, obs = ${dados.obs}, salad_optional = ${dados.salada},
          status = ${dados.status}, featured = ${dados.destaque}, tags = ${dados.tags},
          image_key = ${imageKey}, updated_at = now()
        where id = ${itemId}`;

      if (Number(antes.price) !== dados.preco) {
        await sql`insert into item_price_history (item_id, old_price, new_price, reason, changed_by)
                  values (${itemId}, ${antes.price}, ${dados.preco}, ${dados.motivo}, ${admin.email})`;
      }
      if (antes.image_key && antes.image_key !== imageKey) await apagarImagem(antes.image_key as string);

      const mudancas = diffItem(antes, dados, imageKey);
      await registrar(admin, "editar", "item", itemId, `Editou "${dados.nome}"${mudancas.length ? `: ${mudancas.join("; ")}` : ""}`, { mudancas });
      atualizarTudo();
      return { ok: true, msg: "Alterações salvas e publicadas no cardápio." };
    }

    const [{ prox }] = await sql`select coalesce(max(sort_order), -1) + 1 as prox from items where group_id = ${dados.grupo}`;
    const [novo] = await sql`
      insert into items (group_id, name, price, description, obs, salad_optional, status, featured, tags, image_key, sort_order)
      values (${dados.grupo}, ${dados.nome}, ${dados.preco}, ${dados.descricao}, ${dados.obs}, ${dados.salada},
              ${dados.status}, ${dados.destaque}, ${dados.tags}, ${novaFoto}, ${prox})
      returning id`;
    await sql`insert into item_price_history (item_id, old_price, new_price, reason, changed_by)
              values (${novo.id}, null, ${dados.preco}, 'Item criado', ${admin.email})`;
    await registrar(admin, "criar", "item", novo.id, `Criou "${dados.nome}" por ${formatarPreco(dados.preco)}`);
    atualizarTudo();
    redirect(`/admin/itens/${novo.id}?criado=1`);
  } catch (e) {
    unstable_rethrow(e);
    if (novaFoto) await apagarImagem(novaFoto);
    return { erro: erroMsg(e) };
  }
}

function diffItem(
  antes: Record<string, unknown>,
  d: { nome: string; preco: number; status: string; destaque: boolean; grupo: number; descricao: string | null },
  imageKey: string | null,
): string[] {
  const m: string[] = [];
  if (antes.name !== d.nome) m.push(`nome "${antes.name}" → "${d.nome}"`);
  if (Number(antes.price) !== d.preco) m.push(`preço ${formatarPreco(Number(antes.price))} → ${formatarPreco(d.preco)}`);
  if (antes.status !== d.status) m.push(`status ${antes.status} → ${d.status}`);
  if (antes.featured !== d.destaque) m.push(d.destaque ? "marcado como destaque" : "removido dos destaques");
  if (antes.group_id !== d.grupo) m.push("mudou de seção");
  if ((antes.description ?? null) !== d.descricao) m.push("descrição alterada");
  if ((antes.image_key ?? null) !== imageKey) m.push(imageKey ? "foto alterada" : "foto removida");
  return m;
}

export async function alterarStatus(itemId: number, status: Status): Promise<Resultado> {
  const admin = await exigirAdmin();
  if (!STATUS.includes(status)) return { erro: "Status inválido." };
  const [it] = await sql`update items set status = ${status}, updated_at = now() where id = ${itemId} returning name`;
  if (!it) return { erro: "Item não encontrado." };
  await registrar(admin, "status", "item", itemId, `"${it.name}" agora está ${NOME_STATUS[status]}`);
  atualizarTudo();
  return { ok: true };
}

export async function alternarDestaque(itemId: number): Promise<Resultado> {
  const admin = await exigirAdmin();
  const [it] = await sql`update items set featured = not featured, updated_at = now() where id = ${itemId} returning name, featured`;
  if (!it) return { erro: "Item não encontrado." };
  await registrar(admin, "destaque", "item", itemId, `"${it.name}" ${it.featured ? "virou destaque" : "saiu dos destaques"}`);
  atualizarTudo();
  return { ok: true };
}

export async function alterarPreco(itemId: number, valor: string, motivo?: string): Promise<Resultado> {
  const admin = await exigirAdmin();
  const preco = lerPreco(valor);
  if (preco === null) return { erro: "Preço inválido." };
  const [antes] = await sql`select name, price from items where id = ${itemId}`;
  if (!antes) return { erro: "Item não encontrado." };
  if (Number(antes.price) === preco) return { ok: true };
  await sql`update items set price = ${preco}, updated_at = now() where id = ${itemId}`;
  await sql`insert into item_price_history (item_id, old_price, new_price, reason, changed_by)
            values (${itemId}, ${antes.price}, ${preco}, ${motivo ?? "Edição rápida"}, ${admin.email})`;
  await registrar(admin, "preco", "item", itemId,
    `Preço de "${antes.name}": ${formatarPreco(Number(antes.price))} → ${formatarPreco(preco)}`);
  atualizarTudo();
  return { ok: true, msg: "Preço atualizado." };
}

export async function duplicarItem(itemId: number): Promise<Resultado> {
  const admin = await exigirAdmin();
  const [novo] = await sql`
    insert into items (group_id, name, price, description, obs, salad_optional, status, featured, tags, sort_order)
    select group_id, name || ' (cópia)', price, description, obs, salad_optional, 'oculto', false, tags, sort_order + 1
    from items where id = ${itemId} returning id, name, price`;
  if (!novo) return { erro: "Item não encontrado." };
  await sql`insert into item_price_history (item_id, old_price, new_price, reason, changed_by)
            values (${novo.id}, null, ${novo.price}, 'Item duplicado', ${admin.email})`;
  await registrar(admin, "criar", "item", novo.id, `Duplicou como "${novo.name}" (oculto até ser revisado)`);
  atualizarTudo();
  redirect(`/admin/itens/${novo.id}?criado=1`);
}

export async function excluirItem(itemId: number): Promise<Resultado> {
  const admin = await exigirAdmin();
  const [it] = await sql`delete from items where id = ${itemId} returning name, price, image_key`;
  if (!it) return { erro: "Item não encontrado." };
  if (it.image_key) await apagarImagem(it.image_key as string);
  await registrar(admin, "excluir", "item", itemId, `Excluiu "${it.name}" (${formatarPreco(Number(it.price))})`, it);
  atualizarTudo();
  return { ok: true, msg: `"${it.name}" foi excluído.` };
}

async function reordenar(
  tabela: "items" | "menu_groups" | "sections" | "section_photos",
  pai: "group_id" | "section_id" | null,
  alvo: number,
  direcao: "cima" | "baixo",
) {
  await transacao(async (q) => {
    const [linha] = await q(`select ${pai ?? "null"} as pai from ${tabela} where id = $1`, [alvo]);
    if (!linha) throw new Error("Registro não encontrado.");
    const irmaos = await q(
      `select id from ${tabela} ${pai ? `where ${pai} = $1` : ""} order by sort_order, id`,
      pai ? [linha.pai] : [],
    );
    const ids = irmaos.map((r) => Number(r.id));
    const i = ids.indexOf(alvo);
    const j = direcao === "cima" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    for (const [ordem, rid] of ids.entries()) {
      await q(`update ${tabela} set sort_order = $1 where id = $2`, [ordem, rid]);
    }
  });
}

export async function moverItem(itemId: number, direcao: "cima" | "baixo"): Promise<Resultado> {
  await exigirAdmin();
  await reordenar("items", "group_id", itemId, direcao);
  atualizarTudo();
  return { ok: true };
}

export async function acaoEmLote(
  ids: number[],
  acao: "ativo" | "esgotado" | "oculto" | "destacar" | "tirar-destaque" | "mover" | "excluir",
  grupoDestino?: number,
): Promise<Resultado> {
  const admin = await exigirAdmin();
  const lista = z.array(id).min(1).max(500).safeParse(ids);
  if (!lista.success) return { erro: "Selecione ao menos um item." };
  const sel = lista.data;

  let resumo = "";
  if (acao === "ativo" || acao === "esgotado" || acao === "oculto") {
    await sql`update items set status = ${acao}, updated_at = now() where id = any(${sel})`;
    resumo = `${sel.length} itens marcados como ${acao}`;
  } else if (acao === "destacar" || acao === "tirar-destaque") {
    await sql`update items set featured = ${acao === "destacar"}, updated_at = now() where id = any(${sel})`;
    resumo = `${sel.length} itens ${acao === "destacar" ? "viraram destaque" : "saíram dos destaques"}`;
  } else if (acao === "mover") {
    const g = id.safeParse(grupoDestino);
    if (!g.success) return { erro: "Escolha o grupo de destino." };
    const [destino] = await sql`select g.id, coalesce(g.title, s.title) as nome from menu_groups g join sections s on s.id = g.section_id where g.id = ${g.data}`;
    if (!destino) return { erro: "Grupo de destino não existe." };
    await sql`update items set group_id = ${g.data}, updated_at = now() where id = any(${sel})`;
    resumo = `${sel.length} itens movidos para ${destino.nome}`;
  } else if (acao === "excluir") {
    const apagados = await sql`delete from items where id = any(${sel}) returning name, image_key`;
    for (const a of apagados) if (a.image_key) await apagarImagem(a.image_key as string);
    resumo = `Excluiu ${apagados.length} itens: ${apagados.map((a) => a.name).join(", ")}`;
  } else {
    return { erro: "Ação inválida." };
  }
  await registrar(admin, "lote", "item", null, resumo, { ids: sel, acao });
  atualizarTudo();
  return { ok: true, msg: resumo };
}

/* ------------------------------------------------------------------ */
/* Reajuste de preços em massa                                        */
/* ------------------------------------------------------------------ */

const esquemaReajuste = z.object({
  escopo: z.enum(["todos", "secao", "grupo", "selecao"]),
  alvo: z.coerce.number().int().optional(),
  ids: z.array(id).optional(),
  tipo: z.enum(["percentual", "valor"]),
  valor: z.coerce.number().min(-90).max(1000),
  arredondamento: z.enum(["nenhum", "inteiro", "meio", "noventa"]),
  incluirOcultos: z.boolean(),
  motivo: z.string().trim().min(3, "Descreva o motivo do reajuste.").max(200),
});

export async function aplicarReajuste(entrada: z.input<typeof esquemaReajuste>): Promise<Resultado> {
  const admin = await exigirAdmin();
  const p = esquemaReajuste.safeParse(entrada);
  if (!p.success) return { erro: p.error.issues[0]?.message ?? "Dados inválidos." };
  const r = p.data;
  if (r.valor === 0) return { erro: "Informe um valor diferente de zero." };

  const todos = await sql`
    select i.id, i.name, i.price, i.status, g.id as group_id, g.section_id
    from items i join menu_groups g on g.id = i.group_id`;
  const alvo = todos.filter((i) => {
    if (!r.incluirOcultos && i.status === "oculto") return false;
    if (r.escopo === "secao") return i.section_id === r.alvo;
    if (r.escopo === "grupo") return i.group_id === r.alvo;
    if (r.escopo === "selecao") return (r.ids ?? []).includes(Number(i.id));
    return true;
  });
  const mudancas = alvo
    .map((i) => ({
      id: Number(i.id),
      nome: String(i.name),
      antes: Number(i.price),
      depois: reajustar(Number(i.price), r.tipo, r.valor, r.arredondamento as Arredondamento),
    }))
    .filter((m) => m.antes !== m.depois);
  if (mudancas.length === 0) return { erro: "Nenhum preço mudaria com esses parâmetros." };

  await transacao(async (q) => {
    for (const m of mudancas) {
      await q("update items set price = $1, updated_at = now() where id = $2", [m.depois, m.id]);
      await q(
        "insert into item_price_history (item_id, old_price, new_price, reason, changed_by) values ($1,$2,$3,$4,$5)",
        [m.id, m.antes, m.depois, r.motivo, admin.email],
      );
    }
  });
  const desc = r.tipo === "percentual" ? `${r.valor > 0 ? "+" : ""}${r.valor}%` : `${r.valor > 0 ? "+" : ""}${formatarPreco(r.valor)}`;
  await registrar(admin, "reajuste", "preco", null, `Reajuste de ${desc} em ${mudancas.length} itens (${r.motivo})`, { parametros: r, mudancas });
  atualizarTudo();
  return { ok: true, msg: `${mudancas.length} preços atualizados.` };
}

export async function desfazerReajuste(auditId: number): Promise<Resultado> {
  const admin = await exigirAdmin();
  const [log] = await sql`select details, summary from audit_log where id = ${auditId} and action = 'reajuste'`;
  if (!log) return { erro: "Reajuste não encontrado." };
  const mudancas = (log.details as { mudancas: { id: number; antes: number; depois: number; nome: string }[] }).mudancas;
  let revertidos = 0;
  await transacao(async (q) => {
    for (const m of mudancas) {
      // só desfaz se o preço não foi mexido depois do reajuste
      const r = await q("update items set price = $1, updated_at = now() where id = $2 and price = $3 returning id", [m.antes, m.id, m.depois]);
      if (r.length) {
        revertidos++;
        await q("insert into item_price_history (item_id, old_price, new_price, reason, changed_by) values ($1,$2,$3,$4,$5)",
          [m.id, m.depois, m.antes, `Desfeito: ${log.summary}`, admin.email]);
      }
    }
  });
  await registrar(admin, "desfazer", "preco", auditId, `Desfez reajuste (${revertidos} de ${mudancas.length} preços voltaram)`);
  atualizarTudo();
  return { ok: true, msg: `${revertidos} de ${mudancas.length} preços voltaram ao valor anterior.` };
}

/* ------------------------------------------------------------------ */
/* Seções, grupos e fotos                                             */
/* ------------------------------------------------------------------ */

export async function salvarSecao(_: Resultado, f: FormData): Promise<Resultado> {
  const admin = await exigirAdmin();
  const secaoId = f.get("id") ? Number(f.get("id")) : null;
  const titulo = texto(f, "title", 80);
  if (!titulo) return { erro: "Informe o nome da seção." };
  const subtitulo = texto(f, "subtitle", 120);
  const visivel = f.get("visible") === "on";
  const slug = slugificar(texto(f, "slug", 60) ?? titulo) || `secao-${Date.now()}`;
  try {
    if (secaoId) {
      await sql`update sections set title = ${titulo}, subtitle = ${subtitulo}, visible = ${visivel}, slug = ${slug}, updated_at = now() where id = ${secaoId}`;
      await registrar(admin, "editar", "secao", secaoId, `Editou a seção "${titulo}"`);
    } else {
      const [{ prox }] = await sql`select coalesce(max(sort_order), -1) + 1 as prox from sections`;
      const [nova] = await sql`insert into sections (slug, title, subtitle, visible, sort_order) values (${slug}, ${titulo}, ${subtitulo}, ${visivel}, ${prox}) returning id`;
      await sql`insert into menu_groups (section_id, sort_order) values (${nova.id}, 0)`;
      await registrar(admin, "criar", "secao", nova.id, `Criou a seção "${titulo}"`);
      atualizarTudo();
      redirect(`/admin/secoes/${nova.id}`);
    }
  } catch (e) {
    const m = erroMsg(e);
    return { erro: m.includes("sections_slug_key") ? "Já existe uma seção com esse endereço (slug)." : m };
  }
  atualizarTudo();
  return { ok: true, msg: "Seção salva." };
}

export async function excluirSecao(secaoId: number): Promise<Resultado> {
  const admin = await exigirAdmin();
  const [{ n }] = await sql`select count(*)::int n from items i join menu_groups g on g.id = i.group_id where g.section_id = ${secaoId}`;
  if (n > 0) return { erro: `A seção ainda tem ${n} itens. Mova ou exclua os itens antes.` };
  const fotos = await sql`select src from section_photos where section_id = ${secaoId}`;
  const [s] = await sql`delete from sections where id = ${secaoId} returning title`;
  if (!s) return { erro: "Seção não encontrada." };
  for (const ft of fotos) if (!String(ft.src).startsWith("/")) await apagarImagem(ft.src as string);
  await registrar(admin, "excluir", "secao", secaoId, `Excluiu a seção "${s.title}"`);
  atualizarTudo();
  redirect("/admin/secoes");
}

export async function moverSecao(secaoId: number, direcao: "cima" | "baixo"): Promise<Resultado> {
  await exigirAdmin();
  await reordenar("sections", null, secaoId, direcao);
  atualizarTudo();
  return { ok: true };
}

export async function alternarSecao(secaoId: number): Promise<Resultado> {
  const admin = await exigirAdmin();
  const [s] = await sql`update sections set visible = not visible, updated_at = now() where id = ${secaoId} returning title, visible`;
  await registrar(admin, "status", "secao", secaoId, `Seção "${s.title}" ${s.visible ? "visível" : "escondida"} no site`);
  atualizarTudo();
  return { ok: true };
}

export async function salvarGrupo(_: Resultado, f: FormData): Promise<Resultado> {
  const admin = await exigirAdmin();
  const grupoId = f.get("id") ? Number(f.get("id")) : null;
  const secaoId = id.safeParse(f.get("section_id"));
  if (!secaoId.success) return { erro: "Seção inválida." };
  const titulo = texto(f, "title", 80);
  const nota = texto(f, "note", 200);
  if (grupoId) {
    await sql`update menu_groups set title = ${titulo}, note = ${nota}, updated_at = now() where id = ${grupoId}`;
    await registrar(admin, "editar", "grupo", grupoId, `Editou o grupo "${titulo ?? "(sem título)"}"`);
  } else {
    const [{ prox }] = await sql`select coalesce(max(sort_order), -1) + 1 as prox from menu_groups where section_id = ${secaoId.data}`;
    const [g] = await sql`insert into menu_groups (section_id, title, note, sort_order) values (${secaoId.data}, ${titulo}, ${nota}, ${prox}) returning id`;
    await registrar(admin, "criar", "grupo", g.id, `Criou o grupo "${titulo ?? "(sem título)"}"`);
  }
  atualizarTudo();
  return { ok: true, msg: "Grupo salvo." };
}

export async function excluirGrupo(grupoId: number): Promise<Resultado> {
  const admin = await exigirAdmin();
  const [{ n }] = await sql`select count(*)::int n from items where group_id = ${grupoId}`;
  if (n > 0) return { erro: `O grupo tem ${n} itens. Mova ou exclua os itens antes.` };
  const [g] = await sql`delete from menu_groups where id = ${grupoId} returning title`;
  if (!g) return { erro: "Grupo não encontrado." };
  await registrar(admin, "excluir", "grupo", grupoId, `Excluiu o grupo "${g.title ?? "(sem título)"}"`);
  atualizarTudo();
  return { ok: true };
}

export async function moverGrupo(grupoId: number, direcao: "cima" | "baixo"): Promise<Resultado> {
  await exigirAdmin();
  await reordenar("menu_groups", "section_id", grupoId, direcao);
  atualizarTudo();
  return { ok: true };
}

export async function adicionarFoto(_: Resultado, f: FormData): Promise<Resultado> {
  const admin = await exigirAdmin();
  const secaoId = id.safeParse(f.get("section_id"));
  if (!secaoId.success) return { erro: "Seção inválida." };
  const foto = f.get("foto");
  if (!(foto instanceof File) || foto.size === 0) return { erro: "Escolha uma foto." };
  const shape = f.get("shape") === "paisagem" ? "paisagem" : "retrato";
  const alt = texto(f, "alt", 140) ?? "";
  try {
    const key = await enviarImagem(foto, "secoes");
    const [{ prox }] = await sql`select coalesce(max(sort_order), -1) + 1 as prox from section_photos where section_id = ${secaoId.data}`;
    await sql`insert into section_photos (section_id, src, alt, shape, sort_order) values (${secaoId.data}, ${key}, ${alt}, ${shape}, ${prox})`;
    await registrar(admin, "criar", "foto", secaoId.data, `Adicionou foto "${alt || "sem descrição"}"`);
  } catch (e) {
    return { erro: erroMsg(e) };
  }
  atualizarTudo();
  return { ok: true, msg: "Foto adicionada." };
}

export async function excluirFoto(fotoId: number): Promise<Resultado> {
  const admin = await exigirAdmin();
  const [ft] = await sql`delete from section_photos where id = ${fotoId} returning src, alt, section_id`;
  if (!ft) return { erro: "Foto não encontrada." };
  if (!String(ft.src).startsWith("/")) await apagarImagem(ft.src as string);
  await registrar(admin, "excluir", "foto", ft.section_id as number, `Removeu foto "${ft.alt || "sem descrição"}"`);
  atualizarTudo();
  return { ok: true };
}

export async function moverFoto(fotoId: number, direcao: "cima" | "baixo"): Promise<Resultado> {
  await exigirAdmin();
  await reordenar("section_photos", "section_id", fotoId, direcao);
  atualizarTudo();
  return { ok: true };
}

export async function editarFoto(fotoId: number, alt: string, shape: "retrato" | "paisagem"): Promise<Resultado> {
  await exigirAdmin();
  await sql`update section_photos set alt = ${alt.slice(0, 140)}, shape = ${shape === "paisagem" ? "paisagem" : "retrato"} where id = ${fotoId}`;
  atualizarTudo();
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Conteúdo do site                                                   */
/* ------------------------------------------------------------------ */

const linhas = (v: string) => v.split("\n").map((l) => l.trim()).filter(Boolean);

export async function salvarConteudo(_: Resultado, f: FormData): Promise<Resultado> {
  const admin = await exigirAdmin();
  const valores: Record<string, unknown> = {
    intro: { titulo: texto(f, "intro_titulo", 120) ?? "", texto: texto(f, "intro_texto", 2000) ?? "" },
    avisos: linhas(String(f.get("avisos") ?? "")).slice(0, 30),
    historia: String(f.get("historia") ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).slice(0, 30),
    historia_fecho: texto(f, "historia_fecho", 600) ?? "",
    contatos: {
      telefone: texto(f, "telefone", 40) ?? "",
      telefoneLink: `tel:+55${String(f.get("telefone") ?? "").replace(/\D/g, "")}`,
      whatsappLink: `https://wa.me/55${String(f.get("whatsapp") ?? f.get("telefone") ?? "").replace(/\D/g, "")}`,
      instagram: texto(f, "instagram", 80) ?? "",
      instagramLink: `https://www.instagram.com/${String(f.get("instagram") ?? "").replace(/^@/, "").trim()}/`,
      facebook: texto(f, "facebook", 80) ?? "",
      facebookLink: `https://www.facebook.com/${String(f.get("facebook") ?? "").replace(/^@/, "").trim()}`,
      email: texto(f, "email", 120) ?? "",
      endereco: texto(f, "endereco", 200) ?? "",
      mapaLink: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(String(f.get("endereco") ?? ""))}`,
    },
  };
  await transacao(async (q) => {
    for (const [k, v] of Object.entries(valores)) {
      await q(
        `insert into site_settings (key, value, updated_by, updated_at) values ($1, $2, $3, now())
         on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`,
        [k, JSON.stringify(v), admin.email],
      );
    }
  });
  await registrar(admin, "editar", "conteudo", null, "Atualizou textos e contatos do site");
  atualizarTudo();
  return { ok: true, msg: "Textos do site atualizados." };
}

/* ------------------------------------------------------------------ */
/* Conta                                                              */
/* ------------------------------------------------------------------ */

export async function trocarSenha(_: Resultado, f: FormData): Promise<Resultado> {
  const admin = await exigirAdmin();
  const atual = String(f.get("atual") ?? "");
  const nova = String(f.get("nova") ?? "");
  const confirma = String(f.get("confirma") ?? "");
  const [u] = await sql`select password_hash from admin_users where id = ${admin.id}`;
  if (!(await bcrypt.compare(atual, u.password_hash as string))) return { erro: "A senha atual está errada." };
  const problema = validarSenha(nova, admin);
  if (problema) return { erro: problema };
  if (nova !== confirma) return { erro: "A confirmação não bate com a nova senha." };

  const hash = await bcrypt.hash(nova, 12);
  const [{ session_version }] = await sql`
    update admin_users set password_hash = ${hash}, session_version = session_version + 1, updated_at = now()
    where id = ${admin.id} returning session_version`;
  const token = await assinarSessao({ sub: String(admin.id), email: admin.email, name: admin.name, v: session_version as number });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HORAS * 3600,
  });
  await registrar(admin, "senha", "conta", admin.id, "Trocou a senha (outras sessões foram encerradas)");
  return { ok: true, msg: "Senha trocada. Outros aparelhos conectados foram desconectados." };
}

function validarSenha(s: string, admin: Admin): string | null {
  if (s.length < 10) return "A nova senha precisa ter pelo menos 10 caracteres.";
  if (!/[a-z]/.test(s) || !/[A-Z]/.test(s) || !/\d/.test(s)) return "Use letras maiúsculas, minúsculas e números.";
  if (s.toLowerCase().includes(admin.email.split("@")[0].toLowerCase())) return "A senha não pode conter o seu e-mail.";
  return null;
}

/* ------------------------------------------------------------------ */
/* Backup                                                             */
/* ------------------------------------------------------------------ */

type Backup = {
  versao: 1;
  secoes: { slug: string; title: string; subtitle: string | null; visible: boolean;
    grupos: { title: string | null; note: string | null;
      itens: { name: string; price: number; description: string | null; obs: string | null;
        salad_optional: boolean; status: Status; featured: boolean; tags: string[]; image_key: string | null }[] }[];
    fotos: { src: string; alt: string; shape: string }[] }[];
  conteudo: Record<string, unknown>;
};

export async function restaurarBackup(_: Resultado, f: FormData): Promise<Resultado> {
  const admin = await exigirAdmin();
  if (String(f.get("confirmacao") ?? "").trim().toUpperCase() !== "RESTAURAR") {
    return { erro: 'Digite RESTAURAR para confirmar.' };
  }
  const arquivo = f.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha o arquivo de backup (.json)." };
  if (arquivo.size > 2 * 1024 * 1024) return { erro: "Arquivo grande demais para um backup do cardápio." };

  let b: Backup;
  try {
    b = JSON.parse(await arquivo.text());
    if (b.versao !== 1 || !Array.isArray(b.secoes)) throw new Error();
  } catch {
    return { erro: "Arquivo inválido. Use um backup exportado por este painel." };
  }

  let total = 0;
  try {
    await transacao(async (q) => {
      await q("delete from items");
      await q("delete from section_photos");
      await q("delete from menu_groups");
      await q("delete from sections");
      for (const [si, s] of b.secoes.entries()) {
        const [sec] = await q(
          "insert into sections (slug, title, subtitle, visible, sort_order) values ($1,$2,$3,$4,$5) returning id",
          [slugificar(s.slug || s.title), s.title, s.subtitle, s.visible !== false, si],
        );
        for (const [gi, g] of (s.grupos ?? []).entries()) {
          const [gr] = await q("insert into menu_groups (section_id, title, note, sort_order) values ($1,$2,$3,$4) returning id",
            [sec.id, g.title, g.note, gi]);
          for (const [ii, it] of (g.itens ?? []).entries()) {
            const preco = Number(it.price);
            if (!it.name || !Number.isFinite(preco) || preco < 0) throw new Error(`Item inválido no backup: ${it.name}`);
            const [novo] = await q(
              `insert into items (group_id, name, price, description, obs, salad_optional, status, featured, tags, image_key, sort_order)
               values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`,
              [gr.id, it.name, preco, it.description, it.obs, !!it.salad_optional,
                STATUS.includes(it.status) ? it.status : "ativo", !!it.featured, it.tags ?? [], it.image_key, ii],
            );
            await q("insert into item_price_history (item_id, old_price, new_price, reason, changed_by) values ($1, null, $2, 'Restaurado de backup', $3)",
              [novo.id, preco, admin.email]);
            total++;
          }
        }
        for (const [fi, ft] of (s.fotos ?? []).entries()) {
          await q("insert into section_photos (section_id, src, alt, shape, sort_order) values ($1,$2,$3,$4,$5)",
            [sec.id, ft.src, ft.alt ?? "", ft.shape === "paisagem" ? "paisagem" : "retrato", fi]);
        }
      }
      for (const [k, v] of Object.entries(b.conteudo ?? {})) {
        await q(`insert into site_settings (key, value, updated_by) values ($1,$2,$3)
                 on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`,
          [k, JSON.stringify(v), admin.email]);
      }
    });
  } catch (e) {
    return { erro: `Nada foi alterado. ${erroMsg(e)}` };
  }
  await registrar(admin, "restaurar", "backup", null, `Restaurou backup com ${b.secoes.length} seções e ${total} itens`);
  atualizarTudo();
  return { ok: true, msg: `Backup restaurado: ${b.secoes.length} seções e ${total} itens.` };
}
