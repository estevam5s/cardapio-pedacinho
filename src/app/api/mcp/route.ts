import { autenticar, ErroApi, FERRAMENTAS, INSTRUCOES, type Chave } from "@/lib/api-cardapio";

/**
 * Servidor MCP do cardápio (Streamable HTTP, sem estado, JSON-RPC 2.0).
 * Autenticação: Authorization: Bearer ck_live_... (tabela api_keys; escopos read e write).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const VERSAO = "2025-06-18";
const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const erro = (id: unknown, code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

const pode = (c: Chave, tipo: string) => tipo === "ler" || c.scopes.includes("write");

async function atender(m: { id?: unknown; method?: string; params?: Record<string, unknown> }, c: Chave) {
  const { id, method, params = {} } = m;
  switch (method) {
    case "initialize":
      return {
        jsonrpc: "2.0", id,
        result: {
          protocolVersion: typeof params.protocolVersion === "string" ? params.protocolVersion : VERSAO,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "cardapio-pedacinho", title: "Cardápio Pedacinho do Céu", version: "1.0.0" },
          instructions: INSTRUCOES,
        },
      };
    case "ping":
      return { jsonrpc: "2.0", id, result: {} };
    case "tools/list":
      return {
        jsonrpc: "2.0", id,
        result: {
          tools: FERRAMENTAS.filter((f) => pode(c, f.tipo)).map((f) => ({
            name: f.name, description: f.description, inputSchema: f.inputSchema,
            annotations: { readOnlyHint: f.tipo === "ler", destructiveHint: f.tipo === "excluir", idempotentHint: f.tipo === "ler", openWorldHint: false },
          })),
        },
      };
    case "tools/call": {
      const f = FERRAMENTAS.find((x) => x.name === params.name);
      if (!f) return erro(id, -32602, `Ferramenta desconhecida: ${String(params.name)}`);
      if (!pode(c, f.tipo)) return { jsonrpc: "2.0", id, result: { isError: true, content: [{ type: "text", text: "Esta chave só tem permissão de leitura." }] } };
      try {
        const r = await f.run((params.arguments as Record<string, unknown>) ?? {}, c);
        return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(r) }], structuredContent: r } };
      } catch (e) {
        const msg = e instanceof ErroApi ? e.message : "Erro interno ao executar a ferramenta.";
        if (!(e instanceof ErroApi)) console.error("mcp", f.name, e);
        return { jsonrpc: "2.0", id, result: { isError: true, content: [{ type: "text", text: msg }] } };
      }
    }
    default:
      return id === undefined ? null : erro(id, -32601, `Método não suportado: ${method}`);
  }
}

export async function POST(req: Request) {
  let chave: Chave;
  try {
    chave = await autenticar(req);
  } catch (e) {
    return json(erro(null, -32001, e instanceof Error ? e.message : "Não autorizado."), 401);
  }
  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    return json(erro(null, -32700, "JSON inválido."), 400);
  }
  if (Array.isArray(corpo)) {
    const out = (await Promise.all(corpo.slice(0, 20).map((m) => atender(m, chave)))).filter(Boolean);
    return out.length ? json(out) : new Response(null, { status: 202 });
  }
  const r = await atender(corpo as Parameters<typeof atender>[0], chave);
  return r ? json(r) : new Response(null, { status: 202 });
}

export async function GET() {
  return json({ name: "cardapio-pedacinho", transport: "streamable-http", endpoint: "POST /api/mcp", auth: "Authorization: Bearer ck_live_..." }, 200);
}

export async function DELETE() {
  return new Response(null, { status: 405 });
}
