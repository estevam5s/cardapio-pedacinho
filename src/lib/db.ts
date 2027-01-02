import "server-only";
import { neon, Pool } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;

/** Consultas simples via HTTP (tagged template: sql`select ...`). */
// Usado pelo painel (rotas dinâmicas, sem cache de fetch).
export const sql = neon(url ?? "postgresql://indefinido@localhost/indefinido");

/**
 * Várias consultas numa conexão WebSocket. Não passa pelo fetch,
 * então o resultado nunca fica no cache de dados do Next: quem controla
 * o cache do site é a própria página (ISR + revalidatePath do painel).
 */
export async function consultasDiretas<T extends unknown[]>(
  consultas: { [K in keyof T]: string },
): Promise<{ [K in keyof T]: Record<string, unknown>[] }> {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? url });
  const client = await pool.connect();
  try {
    const res = [];
    for (const q of consultas) res.push((await client.query(q)).rows);
    return res as { [K in keyof T]: Record<string, unknown>[] };
  } finally {
    client.release();
    await pool.end();
  }
}

export const dbConfigurado = Boolean(url);

/** Transação interativa (WebSocket). Use para operações com várias etapas. */
export async function transacao<T>(
  fn: (q: (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>) => Promise<T>,
): Promise<T> {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? url });
  const client = await pool.connect();
  try {
    await client.query("begin");
    const result = await fn(async (text, params) => (await client.query(text, params)).rows);
    await client.query("commit");
    return result;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}
