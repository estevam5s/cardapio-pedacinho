/**
 * Cria o schema no Neon e popula com o cardápio atual (só se estiver vazio).
 * Cria/atualiza o usuário admin a partir de ADMIN_EMAIL / ADMIN_PASSWORD.
 *
 * Uso:
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... node --env-file=.env.local scripts/setup-db.ts
 */
import { readFileSync } from "node:fs";
import { Pool } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";
import {
  avisos,
  bebidas,
  contatos,
  historia,
  petiscos,
  pratos,
  sobremesas,
  type Secao,
} from "../src/data/cardapio.ts";

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL não definido");

const pool = new Pool({ connectionString: url });

const fotos: Record<string, { src: string; alt: string; shape: string }[]> = {
  petiscos: [
    { src: "/img/camarao.jpg", alt: "Camarão grelhado", shape: "retrato" },
    { src: "/img/petiscos-variados.jpg", alt: "Porção de frutos do mar", shape: "retrato" },
    { src: "/img/ostras-gratinadas.jpg", alt: "Ostras gratinadas", shape: "retrato" },
    { src: "/img/moqueca.jpg", alt: "Moqueca", shape: "retrato" },
  ],
  bebidas: [
    { src: "/img/caipirinha.jpg", alt: "Caipirinha com vista para o mar", shape: "retrato" },
    { src: "/img/heineken.jpg", alt: "Copo de cerveja Heineken", shape: "paisagem" },
    { src: "/img/cachaca.jpg", alt: "Cachaça com limão", shape: "paisagem" },
    { src: "/img/refrigerante.jpg", alt: "Refrigerantes", shape: "paisagem" },
  ],
  pratos: [
    { src: "/img/prato-casa.jpg", alt: "Prato da casa servido para dois", shape: "retrato" },
    { src: "/img/peixe-pedacinho.jpg", alt: "Peixe servido no Pedacinho do Céu", shape: "retrato" },
    { src: "/img/peixe-grelhado.jpg", alt: "Peixe grelhado", shape: "retrato" },
    { src: "/img/mariscos-vinagrete.jpg", alt: "Mariscos ao vinagrete", shape: "retrato" },
  ],
  sobremesas: [
    { src: "/img/cafe.jpg", alt: "Café espresso", shape: "paisagem" },
    { src: "/img/petit-gateau.jpg", alt: "Petit gateau com sorvete", shape: "paisagem" },
    { src: "/img/picole.jpg", alt: "Picolés Ypy", shape: "paisagem" },
    { src: "/img/petit-gateau-2.jpg", alt: "Petit gateau", shape: "retrato" },
  ],
};

async function main() {
  const client = await pool.connect();
  try {
    const schema = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");
    await client.query(schema);
    console.log("schema ok");

    const { rows } = await client.query("select count(*)::int as n from sections");
    if (rows[0].n === 0) {
      await client.query("begin");
      const secoes: Secao[] = [petiscos, bebidas, pratos, sobremesas];
      for (const [si, secao] of secoes.entries()) {
        const s = await client.query(
          "insert into sections (slug, title, subtitle, sort_order) values ($1,$2,$3,$4) returning id",
          [secao.id, secao.titulo, secao.subtitulo ?? null, si],
        );
        const sectionId = s.rows[0].id;
        for (const [gi, grupo] of secao.grupos.entries()) {
          const g = await client.query(
            "insert into menu_groups (section_id, title, note, sort_order) values ($1,$2,$3,$4) returning id",
            [sectionId, grupo.titulo ?? null, grupo.nota ?? null, gi],
          );
          for (const [ii, item] of grupo.itens.entries()) {
            const it = await client.query(
              `insert into items (group_id, name, price, description, obs, salad_optional, sort_order)
               values ($1,$2,$3,$4,$5,$6,$7) returning id`,
              [g.rows[0].id, item.nome, item.preco, item.descricao ?? null, item.obs ?? null, !!item.saladaOpcional, ii],
            );
            await client.query(
              "insert into item_price_history (item_id, old_price, new_price, reason, changed_by) values ($1, null, $2, $3, 'sistema')",
              [it.rows[0].id, item.preco, "Cardápio 12/2025 (importação inicial)"],
            );
          }
        }
        for (const [pi, f] of (fotos[secao.id] ?? []).entries()) {
          await client.query(
            "insert into section_photos (section_id, src, alt, shape, sort_order) values ($1,$2,$3,$4,$5)",
            [sectionId, f.src, f.alt, f.shape, pi],
          );
        }
      }

      const settings: Record<string, unknown> = {
        intro: {
          titulo: "O melhor lugar do Pântano do Sul!",
          texto:
            "A 30 km do centro, a Vila do Pântano do Sul está entre as últimas colônias de pescadores descendentes de açorianos que ainda preservam os costumes locais. Seus barcos chegam durante todo o dia com peixe, camarões, lulas e mariscos frescos. A praia comprida e larga convida à boa caminhada, seu mar calmo de águas limpas azul turquesa é a alegria das crianças.",
        },
        avisos,
        historia,
        historia_fecho:
          "A Capitã agradece a sua presença. Fique à vontade e permita-se viver essa experiência gastronômica deliciosa que, com certeza, ficará na sua memória afetiva!",
        contatos,
      };
      for (const [key, value] of Object.entries(settings)) {
        await client.query(
          "insert into site_settings (key, value, updated_by) values ($1, $2, 'sistema') on conflict (key) do nothing",
          [key, JSON.stringify(value)],
        );
      }
      await client.query(
        "insert into audit_log (actor, action, entity, summary) values ('sistema','seed','cardapio','Importação inicial do cardápio 12/2025')",
      );
      await client.query("commit");
      console.log("seed ok");
    } else {
      console.log(`seed ignorado (${rows[0].n} seções já existem)`);
    }

    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (email && password) {
      const hash = await bcrypt.hash(password, 12);
      await client.query(
        `insert into admin_users (email, name, password_hash) values ($1, $2, $3)
         on conflict (email) do update set password_hash = excluded.password_hash,
           session_version = admin_users.session_version + 1, failed_attempts = 0,
           locked_until = null, updated_at = now()`,
        [email, process.env.ADMIN_NAME ?? "Rebeca Luize", hash],
      );
      console.log(`admin ok: ${email}`);
    }

    const counts = await client.query(
      `select (select count(*) from sections)::int s, (select count(*) from menu_groups)::int g,
              (select count(*) from items)::int i, (select coalesce(sum(price),0) from items) total`,
    );
    console.log("contagem", counts.rows[0]);
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
