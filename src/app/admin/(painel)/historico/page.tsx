import Link from "next/link";
import { Cabecalho } from "@/components/admin/Cabecalho";
import { exigirAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { dataHora } from "@/lib/util";

const POR_PAGINA = 50;
const TIPOS: Record<string, string> = {
  "": "Tudo",
  item: "Itens",
  preco: "Reajustes",
  secao: "Seções",
  grupo: "Grupos",
  foto: "Fotos",
  conteudo: "Textos",
  backup: "Backup",
  sessao: "Acessos",
  login: "Bloqueios",
  conta: "Conta",
};

export default async function HistoricoPage({ searchParams }: PageProps<"/admin/historico">) {
  await exigirAdmin();
  const sp = await searchParams;
  const tipo = typeof sp.tipo === "string" && sp.tipo in TIPOS ? sp.tipo : "";
  const busca = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const pagina = Math.max(1, Number(sp.p) || 1);
  const like = `%${busca}%`;

  const [linhas, [{ total }]] = await Promise.all([
    sql`select id, actor, action, entity, entity_id, summary, ip, created_at from audit_log
        where (${tipo} = '' or entity = ${tipo}) and (${busca} = '' or summary ilike ${like})
        order by created_at desc limit ${POR_PAGINA} offset ${(pagina - 1) * POR_PAGINA}`,
    sql`select count(*)::int total from audit_log
        where (${tipo} = '' or entity = ${tipo}) and (${busca} = '' or summary ilike ${like})`,
  ]);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const link = (p: number) => `/admin/historico?${new URLSearchParams({ ...(tipo && { tipo }), ...(busca && { q: busca }), p: String(p) })}`;

  return (
    <>
      <Cabecalho titulo="Histórico" descricao="Tudo o que foi feito no painel, por quem e quando." />
      <form className="cartao mb-4 flex flex-wrap gap-2 p-3">
        <select name="tipo" defaultValue={tipo} className="campo w-auto" aria-label="Tipo">
          {Object.entries(TIPOS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
        <input name="q" defaultValue={busca} className="campo min-w-[220px] flex-1" placeholder="Buscar (ex.: Heineken)" aria-label="Buscar no histórico" />
        <button className="botao">Filtrar</button>
      </form>
      <div className="cartao overflow-x-auto">
        <table className="tabela min-w-[720px]">
          <thead><tr><th className="w-[160px]">Quando</th><th>O que aconteceu</th><th>Quem</th><th>IP</th></tr></thead>
          <tbody>
            {linhas.length === 0 && <tr><td colSpan={4} className="py-10 text-center text-[var(--cb-faint)]">Nada encontrado.</td></tr>}
            {linhas.map((l) => (
              <tr key={l.id}>
                <td className="num whitespace-nowrap text-xs text-[var(--cb-faint)]">{dataHora(l.created_at)}</td>
                <td>
                  {l.entity === "item" && l.entity_id ? (
                    <Link href={`/admin/itens/${l.entity_id}`} className="hover:underline">{l.summary}</Link>
                  ) : (
                    l.summary
                  )}
                </td>
                <td className="text-xs text-[var(--cb-muted)]">{l.actor}</td>
                <td className="num text-xs text-[var(--cb-faint)]">{l.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex items-center justify-between text-sm text-[var(--cb-muted)]">
        <span>{total} registros · página {pagina} de {paginas}</span>
        <div className="flex gap-2">
          {pagina > 1 && <Link className="botao botao-sm" href={link(pagina - 1)}>Anterior</Link>}
          {pagina < paginas && <Link className="botao botao-sm" href={link(pagina + 1)}>Próxima</Link>}
        </div>
      </div>
    </>
  );
}
