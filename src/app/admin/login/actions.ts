"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { registrar } from "@/lib/audit";
import { ipCliente } from "@/lib/auth";
import { sql } from "@/lib/db";
import { assinarSessao, SESSION_COOKIE, SESSION_HORAS } from "@/lib/session";

const MAX_FALHAS_USUARIO = 5;
const MAX_FALHAS_IP = 20;
const BLOQUEIO_MIN = 15;
// hash qualquer, para o tempo de resposta ser igual quando o e-mail não existe
const HASH_FALSO = "$2b$12$WZ/7RAhVwuWLPOofrvsdvOiS5zMuCCootVEEo/XKxT/PhPFj9hUVW";

export type EstadoLogin = { erro?: string; email?: string };

export async function entrar(_: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const senha = String(form.get("senha") ?? "").slice(0, 200);
  if (!email || !senha) return { erro: "Informe e-mail e senha.", email };

  const ip = await ipCliente();

  const [{ falhas_ip }] = await sql`
    select count(*)::int as falhas_ip from login_attempts
    where ip = ${ip} and not success and created_at > now() - make_interval(mins => ${BLOQUEIO_MIN})`;
  if (falhas_ip >= MAX_FALHAS_IP) {
    return { erro: `Muitas tentativas deste dispositivo. Tente de novo em ${BLOQUEIO_MIN} minutos.`, email };
  }

  const [user] = await sql`
    select id, email, name, password_hash, session_version, failed_attempts, locked_until
    from admin_users where email = ${email}`;

  if (user?.locked_until && new Date(user.locked_until) > new Date()) {
    const min = Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 60000);
    await sql`insert into login_attempts (email, ip, success) values (${email}, ${ip}, false)`;
    return { erro: `Acesso bloqueado por excesso de tentativas. Tente de novo em ${min} min.`, email };
  }

  const ok = await bcrypt.compare(senha, user?.password_hash ?? HASH_FALSO);

  if (!user || !ok) {
    await sql`insert into login_attempts (email, ip, success) values (${email}, ${ip}, false)`;
    if (user) {
      const falhas = (user.failed_attempts as number) + 1;
      if (falhas >= MAX_FALHAS_USUARIO) {
        await sql`update admin_users set failed_attempts = 0,
          locked_until = now() + make_interval(mins => ${BLOQUEIO_MIN}) where id = ${user.id}`;
        await registrar(email, "bloqueio", "login", user.id, `Login bloqueado por ${BLOQUEIO_MIN} min após ${falhas} senhas erradas`);
        return { erro: `Senha errada ${falhas} vezes. Acesso bloqueado por ${BLOQUEIO_MIN} minutos.`, email };
      }
      await sql`update admin_users set failed_attempts = ${falhas} where id = ${user.id}`;
      const restam = MAX_FALHAS_USUARIO - falhas;
      return { erro: `E-mail ou senha incorretos. ${restam} tentativa${restam > 1 ? "s" : ""} antes do bloqueio.`, email };
    }
    return { erro: "E-mail ou senha incorretos.", email };
  }

  await sql`update admin_users set failed_attempts = 0, locked_until = null, last_login_at = now() where id = ${user.id}`;
  await sql`insert into login_attempts (email, ip, success) values (${email}, ${ip}, true)`;
  await registrar(email, "login", "sessao", user.id, "Entrou no painel");

  const token = await assinarSessao({
    sub: String(user.id),
    email: user.email as string,
    name: user.name as string,
    v: user.session_version as number,
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HORAS * 3600,
  });
  redirect("/admin");
}

export async function sair() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/admin/login");
}
