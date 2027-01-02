import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { sql } from "./db";
import { lerSessao, SESSION_COOKIE } from "./session";

export type Admin = { id: number; email: string; name: string };

/** Admin logado (ou null). Confere a assinatura do cookie e a versão da sessão no banco. */
export const adminAtual = cache(async (): Promise<Admin | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const sessao = await lerSessao(token);
  if (!sessao) return null;
  const rows = await sql`
    select id, email, name, session_version from admin_users where id = ${Number(sessao.sub)}`;
  const u = rows[0];
  if (!u || u.session_version !== sessao.v) return null;
  return { id: u.id as number, email: u.email as string, name: u.name as string };
});

/** Use em páginas e Server Actions do painel: redireciona para o login se não houver sessão. */
export async function exigirAdmin(): Promise<Admin> {
  const admin = await adminAtual();
  if (!admin) redirect("/admin/login");
  return admin;
}

export async function ipCliente(): Promise<string> {
  const h = await headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "desconhecido"
  );
}
