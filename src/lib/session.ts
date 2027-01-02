import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "pdc_admin";
export const SESSION_HORAS = 8;

export type SessionPayload = {
  sub: string; // id do admin
  email: string;
  name: string;
  v: number; // session_version: trocar a senha invalida sessões antigas
};

function chave() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET ausente ou curto demais (mínimo 32 caracteres)");
  }
  return new TextEncoder().encode(secret);
}

export async function assinarSessao(payload: SessionPayload) {
  return new SignJWT({ email: payload.email, name: payload.name, v: payload.v })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HORAS}h`)
    .setAudience("pedacinho-admin")
    .sign(chave());
}

export async function lerSessao(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, chave(), {
      algorithms: ["HS256"],
      audience: "pedacinho-admin",
    });
    if (!payload.sub) return null;
    return {
      sub: payload.sub,
      email: String(payload.email),
      name: String(payload.name),
      v: Number(payload.v),
    };
  } catch {
    return null;
  }
}
