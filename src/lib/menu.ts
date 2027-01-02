import "server-only";
import * as estatico from "@/data/cardapio";
import { unstable_rethrow } from "next/navigation";
import { consultasDiretas, dbConfigurado, sql } from "./db";

export type Status = "ativo" | "esgotado" | "oculto";

export type ItemDB = {
  id: number;
  group_id: number;
  name: string;
  price: number;
  description: string | null;
  obs: string | null;
  salad_optional: boolean;
  status: Status;
  featured: boolean;
  tags: string[];
  image_key: string | null;
  sort_order: number;
  updated_at: string;
};

export type GrupoDB = {
  id: number;
  section_id: number;
  title: string | null;
  note: string | null;
  sort_order: number;
};

export type SecaoDB = {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  sort_order: number;
  visible: boolean;
};

export type FotoDB = {
  id: number;
  section_id: number;
  src: string;
  alt: string;
  shape: "retrato" | "paisagem";
  sort_order: number;
};

export type Contatos = typeof estatico.contatos;

export type ConteudoSite = {
  intro: { titulo: string; texto: string };
  avisos: string[];
  historia: string[];
  historia_fecho: string;
  contatos: Contatos;
};

export type SecaoCompleta = SecaoDB & {
  grupos: (GrupoDB & { itens: ItemDB[] })[];
  fotos: FotoDB[];
};

const num = (v: unknown) => Number(v);

function normalizarItem(r: Record<string, unknown>): ItemDB {
  return { ...(r as ItemDB), price: num(r.price) };
}

export async function listarSecoes(): Promise<SecaoDB[]> {
  return (await sql`select * from sections order by sort_order, id`) as SecaoDB[];
}

export async function listarGrupos(): Promise<(GrupoDB & { section_title: string })[]> {
  return (await sql`
    select g.*, s.title as section_title
    from menu_groups g join sections s on s.id = g.section_id
    order by s.sort_order, s.id, g.sort_order, g.id`) as (GrupoDB & { section_title: string })[];
}

export async function listarItens(): Promise<ItemDB[]> {
  const rows = await sql`
    select i.* from items i
    join menu_groups g on g.id = i.group_id
    join sections s on s.id = g.section_id
    order by s.sort_order, s.id, g.sort_order, g.id, i.sort_order, i.id`;
  return rows.map(normalizarItem);
}

export async function lerConteudo(): Promise<ConteudoSite> {
  return montarConteudo(await sql`select key, value from site_settings`);
}

/** Cardápio completo, montado em árvore. */
export async function cardapioCompleto(opcoes: { publico: boolean }): Promise<SecaoCompleta[]> {
  const [secoes, grupos, itens, fotos] = await Promise.all([
    listarSecoes(),
    listarGrupos(),
    listarItens(),
    sql`select * from section_photos order by sort_order, id`.then((r) => r as FotoDB[]),
  ]);
  return montarArvore(secoes, grupos, itens, fotos, opcoes.publico);
}

function montarArvore(
  secoes: SecaoDB[],
  grupos: GrupoDB[],
  itens: ItemDB[],
  fotos: FotoDB[],
  publico: boolean,
): SecaoCompleta[] {
  return secoes
    .filter((s) => !publico || s.visible)
    .map((s) => ({
      ...s,
      fotos: fotos.filter((f) => f.section_id === s.id),
      grupos: grupos
        .filter((g) => g.section_id === s.id)
        .map((g) => ({
          ...g,
          itens: itens.filter((i) => i.group_id === g.id && (!publico || i.status !== "oculto")),
        }))
        .filter((g) => !publico || g.itens.length > 0 || g.note),
    }));
}

function montarConteudo(rows: Record<string, unknown>[]): ConteudoSite {
  const mapa = Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<string, never>;
  return {
    intro: mapa.intro ?? { titulo: "", texto: "" },
    avisos: mapa.avisos ?? estatico.avisos,
    historia: mapa.historia ?? estatico.historia,
    historia_fecho: mapa.historia_fecho ?? "",
    contatos: { ...estatico.contatos, ...((mapa.contatos as object) ?? {}) },
  };
}

/** Para o site: lê do banco; se o banco não responder, usa o cardápio estático. */
export async function dadosDoSite(): Promise<{ secoes: SecaoCompleta[]; conteudo: ConteudoSite }> {
  if (dbConfigurado) {
    try {
      const [secoes, grupos, itens, fotos, conteudo] = await consultasDiretas<
        [unknown, unknown, unknown, unknown, unknown]
      >([
        "select * from sections order by sort_order, id",
        "select * from menu_groups order by sort_order, id",
        `select i.* from items i join menu_groups g on g.id = i.group_id join sections s on s.id = g.section_id
         order by s.sort_order, s.id, g.sort_order, g.id, i.sort_order, i.id`,
        "select * from section_photos order by sort_order, id",
        "select key, value from site_settings",
      ]);
      return {
        secoes: montarArvore(
          secoes as SecaoDB[],
          grupos as GrupoDB[],
          itens.map(normalizarItem),
          fotos as FotoDB[],
          true,
        ),
        conteudo: montarConteudo(conteudo),
      };
    } catch (e) {
      unstable_rethrow(e);
      console.error("Falha ao ler o cardápio do banco; usando dados estáticos.", e);
    }
  }
  return dadosEstaticos();
}

function dadosEstaticos(): { secoes: SecaoCompleta[]; conteudo: ConteudoSite } {
  let id = 0;
  const secoes = [estatico.petiscos, estatico.bebidas, estatico.pratos, estatico.sobremesas].map(
    (s, si) => {
      const sid = ++id;
      return {
        id: sid,
        slug: s.id,
        title: s.titulo,
        subtitle: s.subtitulo ?? null,
        sort_order: si,
        visible: true,
        fotos: [],
        grupos: s.grupos.map((g, gi) => {
          const gid = ++id;
          return {
            id: gid,
            section_id: sid,
            title: g.titulo ?? null,
            note: g.nota ?? null,
            sort_order: gi,
            itens: g.itens.map((i, ii) => ({
              id: ++id,
              group_id: gid,
              name: i.nome,
              price: i.preco,
              description: i.descricao ?? null,
              obs: i.obs ?? null,
              salad_optional: !!i.saladaOpcional,
              status: "ativo" as Status,
              featured: false,
              tags: [],
              image_key: null,
              sort_order: ii,
              updated_at: new Date(0).toISOString(),
            })),
          };
        }),
      };
    },
  );
  return {
    secoes,
    conteudo: {
      intro: {
        titulo: "O melhor lugar do Pântano do Sul!",
        texto:
          "A 30 km do centro, a Vila do Pântano do Sul está entre as últimas colônias de pescadores descendentes de açorianos que ainda preservam os costumes locais.",
      },
      avisos: estatico.avisos,
      historia: estatico.historia,
      historia_fecho: "",
      contatos: estatico.contatos,
    },
  };
}
