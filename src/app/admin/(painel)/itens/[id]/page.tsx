import { ArrowDownRight, ArrowUpRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cabecalho, Etiqueta } from "@/components/admin/Cabecalho";
import { exigirAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listarGrupos, type ItemDB } from "@/lib/menu";
import { dataHora, formatarPreco } from "@/lib/util";
import { FormItem } from "../FormItem";

export default async function EditarItem({ params, searchParams }: PageProps<"/admin/itens/[id]">) {
  await exigirAdmin();
  const { id } = await params;
  const itemId = Number(id);
  if (!Number.isInteger(itemId) || itemId <= 0) notFound();
  const { criado } = await searchParams;

  const [[linha], grupos, historico, atividade] = await Promise.all([
    sql`select * from items where id = ${itemId}`,
    listarGrupos(),
    sql`select old_price::float antes, new_price::float depois, reason, changed_by, changed_at
        from item_price_history where item_id = ${itemId} order by changed_at desc limit 30`,
    sql`select summary, actor, created_at from audit_log
        where entity = 'item' and entity_id = ${String(itemId)} order by created_at desc limit 10`,
  ]);
  if (!linha) notFound();
  const item = { ...(linha as ItemDB), price: Number(linha.price) };

  return (
    <>
      <Link href="/admin/itens" className="text-sm text-[var(--cb-faint)] hover:underline">← Itens do cardápio</Link>
      <Cabecalho titulo={item.name} descricao={<>Última alteração em {dataHora(item.updated_at)}</>}>
        <Etiqueta status={item.status} />
      </Cabecalho>

      {criado && (
        <p className="mb-5 flex items-center gap-2 rounded-lg border border-[color-mix(in_srgb,var(--cb-up)_35%,transparent)] bg-[var(--cb-up-soft)] px-4 py-3 text-sm text-[var(--cb-up)]">
          <CheckCircle2 size={17} /> Item criado. Revise os dados e o status antes de deixar visível no site.
        </p>
      )}

      <FormItem key={item.updated_at} item={item} grupos={grupos} />

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section className="cartao p-5">
          <h2 className="font-semibold">Histórico de preços</h2>
          <table className="tabela mt-3">
            <thead>
              <tr><th>Quando</th><th className="text-right">Preço</th><th>Motivo</th></tr>
            </thead>
            <tbody>
              {historico.map((h, i) => {
                const subiu = h.antes !== null && h.depois > h.antes;
                return (
                  <tr key={i}>
                    <td className="whitespace-nowrap text-xs text-[var(--cb-faint)]">
                      {dataHora(h.changed_at)}
                      <span className="block">{h.changed_by}</span>
                    </td>
                    <td className="num text-right">
                      {h.antes !== null && <span className="mr-1 text-xs text-[var(--cb-faint)] line-through">{formatarPreco(h.antes)}</span>}
                      <span className={`inline-flex items-center font-semibold ${h.antes === null ? "" : subiu ? "text-[var(--cb-down)]" : "text-[var(--cb-up)]"}`}>
                        {h.antes !== null && (subiu ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />)}
                        {formatarPreco(h.depois)}
                      </span>
                    </td>
                    <td className="text-xs text-[var(--cb-muted)]">{h.reason ?? "sem motivo"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
        <section className="cartao p-5">
          <h2 className="font-semibold">Alterações neste item</h2>
          {atividade.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--cb-faint)]">Nenhuma alteração feita pelo painel ainda.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {atividade.map((a, i) => (
                <li key={i} className="text-sm">
                  <p>{a.summary}</p>
                  <p className="text-xs text-[var(--cb-faint)]">{a.actor} · {dataHora(a.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
