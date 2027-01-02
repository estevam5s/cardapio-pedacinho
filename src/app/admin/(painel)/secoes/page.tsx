import { Cabecalho } from "@/components/admin/Cabecalho";
import { exigirAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ListaSecoes } from "./ListaSecoes";
import { FormSecao } from "./FormSecao";

export default async function SecoesPage() {
  await exigirAdmin();
  const secoes = await sql`
    select s.*, (select count(*)::int from menu_groups g where g.section_id = s.id) grupos,
      (select count(*)::int from items i join menu_groups g on g.id = i.group_id where g.section_id = s.id) itens,
      (select count(*)::int from section_photos f where f.section_id = s.id) fotos
    from sections s order by s.sort_order, s.id`;
  return (
    <>
      <Cabecalho
        titulo="Seções e fotos"
        descricao="A ordem aqui é a ordem do cardápio no site. Abra uma seção para mudar os grupos (como Cervejas e Doses) e as fotos da faixa amarela."
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <ListaSecoes secoes={secoes.map((s) => ({ id: s.id, title: s.title, subtitle: s.subtitle, visible: s.visible, slug: s.slug, grupos: s.grupos, itens: s.itens, fotos: s.fotos }))} />
        <div className="cartao h-fit p-5">
          <h2 className="mb-4 font-semibold">Nova seção</h2>
          <FormSecao />
        </div>
      </div>
    </>
  );
}
