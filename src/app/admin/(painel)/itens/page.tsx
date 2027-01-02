import { Plus } from "lucide-react";
import Link from "next/link";
import { Cabecalho } from "@/components/admin/Cabecalho";
import { exigirAdmin } from "@/lib/auth";
import { listarGrupos, listarItens, listarSecoes } from "@/lib/menu";
import { TabelaItens } from "./TabelaItens";

export default async function ItensPage({ searchParams }: PageProps<"/admin/itens">) {
  await exigirAdmin();
  const sp = await searchParams;
  const [itens, grupos, secoes] = await Promise.all([listarItens(), listarGrupos(), listarSecoes()]);
  return (
    <>
      <Cabecalho
        titulo="Itens do cardápio"
        descricao="Clique no preço para editar na hora. Marque vários itens para mudar status, mover ou reajustar de uma vez."
      >
        <Link href="/admin/itens/novo" className="botao botao-primario">
          <Plus size={16} /> Novo item
        </Link>
      </Cabecalho>
      <TabelaItens
        itens={itens}
        grupos={grupos}
        secoes={secoes}
        filtroInicial={{
          secao: typeof sp.secao === "string" ? Number(sp.secao) : 0,
          status: typeof sp.status === "string" ? sp.status : "",
          busca: typeof sp.q === "string" ? sp.q : "",
        }}
      />
    </>
  );
}
