import "server-only";
import { ipCliente, type Admin } from "./auth";
import { sql } from "./db";

export async function registrar(
  admin: Admin | string,
  acao: string,
  entidade: string,
  entidadeId: string | number | null,
  resumo: string,
  detalhes?: unknown,
) {
  const actor = typeof admin === "string" ? admin : admin.email;
  const ip = await ipCliente();
  await sql`
    insert into audit_log (actor, action, entity, entity_id, summary, details, ip)
    values (${actor}, ${acao}, ${entidade}, ${entidadeId === null ? null : String(entidadeId)},
            ${resumo}, ${detalhes === undefined ? null : JSON.stringify(detalhes)}, ${ip})`;
}
