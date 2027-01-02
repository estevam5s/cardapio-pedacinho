import { Cabecalho } from "@/components/admin/Cabecalho";
import { exigirAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listarGrupos, listarItens, listarSecoes } from "@/lib/menu";
import { dataHora } from "@/lib/util";
import { BotaoDesfazer } from "./BotaoDesfazer";
import { Reajuste } from "./Reajuste";

export default async function PrecosPage({ searchParams }: PageProps<"/admin/precos">) {
  await exigirAdmin();
  const { ids } = await searchParams;
  const selecionados = typeof ids === "string" ? ids.split(",").map(Number).filter((n) => n > 0) : [];
  const [itens, grupos, secoes, reajustes] = await Promise.all([
    listarItens(),
    listarGrupos(),
    listarSecoes(),
    sql`select id, summary, actor, created_at, jsonb_array_length(details->'mudancas') n
        from audit_log where action = 'reajuste' order by created_at desc limit 10`,
  ]);
  return (
    <>
      <Cabecalho
        titulo="Reajuste de preços"
        descricao="Aumente ou reduza vários preços de uma vez, por porcentagem ou valor fixo. Confira a prévia antes de aplicar; dá para desfazer depois."
      />
      <Reajuste itens={itens} grupos={grupos} secoes={secoes} selecionados={selecionados} />

      <section className="cartao mt-6 p-5">
        <h2 className="font-semibold">Reajustes anteriores</h2>
        {reajustes.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--cb-faint)]">Nenhum reajuste em massa feito ainda.</p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--cb-line)]">
            {reajustes.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p>{r.summary}</p>
                  <p className="text-xs text-[var(--cb-faint)]">{r.actor} · {dataHora(r.created_at)}</p>
                </div>
                <BotaoDesfazer id={Number(r.id)} total={Number(r.n)} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
