import { NextResponse, type NextRequest } from "next/server";
import { lerSessao, SESSION_COOKIE } from "@/lib/session";

/**
 * Checagem otimista: sem cookie de sessão válido, manda para o login.
 * A verificação completa (versão da sessão no banco) acontece em cada página e ação.
 */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();
  const sessao = await lerSessao(req.cookies.get(SESSION_COOKIE)?.value);
  if (!sessao) {
    const url = new URL("/admin/login", req.url);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
