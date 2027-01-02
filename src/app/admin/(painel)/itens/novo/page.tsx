import Link from "next/link";
import { Cabecalho } from "@/components/admin/Cabecalho";
import { exigirAdmin } from "@/lib/auth";
import { listarGrupos } from "@/lib/menu";
import { FormItem } from "../FormItem";

export default async function NovoItem({ searchParams }: PageProps<"/admin/itens/novo">) {
  await exigirAdmin();
  const grupos = await listarGrupos();
  const { grupo } = await searchParams;
  return (
    <>
      <Link href="/admin/itens" className="text-sm text-[var(--cb-faint)] hover:underline">← Itens do cardápio</Link>
      <Cabecalho titulo="Novo item" descricao="O item entra no fim da seção escolhida. Depois dá para mudar a ordem na lista." />
      <FormItem grupos={grupos} grupoInicial={typeof grupo === "string" ? Number(grupo) : undefined} />
    </>
  );
}
