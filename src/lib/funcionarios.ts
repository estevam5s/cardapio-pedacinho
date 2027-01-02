import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

/*
 * Ligação com o sistema principal do restaurante (funcionarios.restpedacinhodoceu.com.br).
 * Leitura: ferramentas MCP em POST /api/mcp, com uma chave só de leitura (FUNCIONARIOS_MCP_KEY).
 * Aviso: quando algo muda lá, chega um POST assinado (FUNCIONARIOS_AVISO_SEGREDO). O aviso só diz o que mudou;
 * o dado é sempre relido pelo MCP. Se houver diferença, vale o que está no sistema principal.
 */
const BASE = (process.env.FUNCIONARIOS_URL ?? 'https://funcionarios.restpedacinhodoceu.com.br').replace(/\/$/, '');
export const ligado = () => !!process.env.FUNCIONARIOS_MCP_KEY;

type Memoria = { tags: string[]; segundos: number };
type Resposta = { id: number; error?: { message: string }; result?: { isError?: boolean; structuredContent?: unknown; content?: { text: string }[] } };

/** Chama várias ferramentas num pedido só. Sem `memoria`, lê na hora. */
export async function lerVarias<T>(pedidos: { ferramenta: string; args?: Record<string, unknown> }[], memoria?: Memoria): Promise<T[]> {
  const chave = process.env.FUNCIONARIOS_MCP_KEY;
  if (!chave) throw new Error('falta FUNCIONARIOS_MCP_KEY');
  const r = await fetch(`${BASE}/api/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${chave}` },
    body: JSON.stringify(pedidos.map((p, i) => ({ jsonrpc: '2.0', id: i + 1, method: 'tools/call', params: { name: p.ferramenta, arguments: p.args ?? {} } }))),
    signal: AbortSignal.timeout(20000),
    ...(memoria ? { next: { revalidate: memoria.segundos, tags: memoria.tags } } : { cache: 'no-store' as const }),
  });
  if (!r.ok) throw new Error(`o sistema de funcionários respondeu ${r.status}`);
  const partes = (await r.json()) as Resposta[];
  return pedidos.map((p, i) => {
    const x = partes.find((y) => y.id === i + 1);
    if (!x?.result || x.result.isError) throw new Error(`${p.ferramenta}: ${x?.error?.message ?? x?.result?.content?.[0]?.text ?? 'sem resposta'}`);
    return x.result.structuredContent as T;
  });
}
export const ler = async <T>(ferramenta: string, args: Record<string, unknown> = {}, memoria?: Memoria): Promise<T> => (await lerVarias<T>([{ ferramenta, args }], memoria))[0];

export type VendaDoDia = { date: string; gross: number | null; discounts: number | null; additions: number | null; cancelled: number | null; net: number | null; cost: number | null; profit: number | null; partial: boolean };
/** Vendas de todos os dias, em reais. Um pedido por ano, porque cada leitura devolve até 500 dias. */
export async function todasAsVendas(memoria?: Memoria, desde = 2020): Promise<VendaDoDia[]> {
  const ate = new Date(Date.now() - 3 * 36e5).getUTCFullYear();
  const anos = Array.from({ length: ate - desde + 1 }, (_, i) => desde + i);
  const partes = await lerVarias<{ data: VendaDoDia[] }>(anos.map((a) => ({ ferramenta: 'vendas_periodo', args: { from: `${a}-01-01`, to: `${a}-12-31`, limit: 366 } })), memoria);
  return partes.flatMap((p) => p.data);
}

export type Aviso = { evento: string; assunto: string; dados: Record<string, unknown> };
const json = (status: number, corpo: unknown) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

/**
 * Recebe um aviso. `provar` faz uma leitura de verdade (é o que o botão "Testar" pede) e `mudou` atualiza este sistema.
 * Falha vira 502, para a tela Ligações do sistema principal mostrar que algo deu errado.
 */
export async function receber(req: Request, acoes: { provar: () => Promise<unknown>; mudou: (a: Aviso) => Promise<unknown> | unknown }): Promise<Response> {
  const segredo = process.env.FUNCIONARIOS_AVISO_SEGREDO;
  if (!segredo) return json(503, { erro: 'ligação não configurada' });
  if (Number(req.headers.get('content-length') ?? 0) > 200_000) return json(413, { erro: 'aviso grande demais' });
  const corpo = await req.text();
  const certa = Buffer.from(`sha256=${createHmac('sha256', segredo).update(corpo).digest('hex')}`);
  const veio = Buffer.from(req.headers.get('x-ge-signature') ?? '');
  if (veio.length !== certa.length || !timingSafeEqual(veio, certa)) return json(401, { erro: 'assinatura inválida' });
  let m: { event?: unknown; created_at?: unknown; data?: unknown };
  try { m = JSON.parse(corpo); } catch { return json(400, { erro: 'aviso ilegível' }); }
  // aviso antigo repetido por outra pessoa não vale
  if (!(Math.abs(Date.now() - Date.parse(String(m.created_at))) < 15 * 6e4)) return json(401, { erro: 'aviso vencido' });
  const evento = String(m.event ?? '');
  try {
    if (evento === 'ping') return json(200, { ok: true, prova: await acoes.provar() });
    return json(200, { ok: true, evento, feito: (await acoes.mudou({ evento, assunto: evento.split('.')[0], dados: (m.data ?? {}) as Record<string, unknown> })) ?? null });
  } catch (e) {
    console.error('aviso do Funcionários', evento, (e as Error).message);
    return json(502, { erro: 'não consegui atualizar agora' });
  }
}
