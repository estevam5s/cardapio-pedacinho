import { Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cabecalho } from "@/components/admin/Cabecalho";
import { exigirAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { FotoDB } from "@/lib/menu";
import { FormSecao } from "../FormSecao";
import { Fotos } from "./Fotos";
import { Grupos } from "./Grupos";
import { ZonaPerigo } from "./ZonaPerigo";

export default async function SecaoPage({ params }: PageProps<"/admin/secoes/[id]">) {
  await exigirAdmin();
  const secaoId = Number((await params).id);
  if (!Number.isInteger(secaoId) || secaoId <= 0) notFound();
  const [[secao], grupos, fotos] = await Promise.all([
    sql`select * from sections where id = ${secaoId}`,
    sql`select g.*, (select count(*)::int from items i where i.group_id = g.id) itens
        from menu_groups g where g.section_id = ${secaoId} order by g.sort_order, g.id`,
    sql`select * from section_photos where section_id = ${secaoId} order by sort_order, id`,
  ]);
  if (!secao) notFound();
  const totalItens = grupos.reduce((s, g) => s + (g.itens as number), 0);

  return (
    <>
      <Link href="/admin/secoes" className="text-sm text-[var(--cb-faint)] hover:underline">← Seções e fotos</Link>
      <Cabecalho titulo={secao.title} descricao={`${totalItens} itens em ${grupos.length} grupo${grupos.length === 1 ? "" : "s"}`}>
        <Link href={`/admin/itens?secao=${secao.id}`} className="botao">Ver itens</Link>
        <Link href={`/admin/itens/novo?grupo=${grupos[0]?.id ?? ""}`} className="botao botao-primario"><Plus size={16} /> Novo item aqui</Link>
      </Cabecalho>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="cartao p-5">
            <h2 className="font-semibold">Grupos</h2>
            <p className="mb-4 text-xs text-[var(--cb-faint)]">
              Subdivisões dentro da seção, como Cervejas e Doses em Bebidas. Um grupo sem título mostra os itens direto abaixo do nome da seção.
            </p>
            <Grupos
              secaoId={secao.id}
              grupos={grupos.map((g) => ({ id: g.id, title: g.title, note: g.note, itens: g.itens }))}
            />
          </section>

          <section className="cartao p-5">
            <h2 className="font-semibold">Fotos da faixa amarela</h2>
            <p className="mb-4 text-xs text-[var(--cb-faint)]">Aparecem logo abaixo da seção no site. O site mostra até 4 fotos, na ordem abaixo.</p>
            <Fotos secaoId={secao.id} fotos={fotos as FotoDB[]} />
          </section>
        </div>

        <div className="space-y-6">
          <section className="cartao h-fit p-5">
            <h2 className="mb-4 font-semibold">Dados da seção</h2>
            <FormSecao secao={{ id: secao.id, title: secao.title, subtitle: secao.subtitle, slug: secao.slug, visible: secao.visible }} />
          </section>
          <ZonaPerigo secaoId={secao.id} titulo={secao.title} itens={totalItens} />
        </div>
      </div>
    </>
  );
}
