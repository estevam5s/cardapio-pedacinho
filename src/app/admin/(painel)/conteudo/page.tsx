import { Cabecalho } from "@/components/admin/Cabecalho";
import { exigirAdmin } from "@/lib/auth";
import { lerConteudo } from "@/lib/menu";
import { FormConteudo } from "./FormConteudo";

export default async function ConteudoPage() {
  await exigirAdmin();
  const c = await lerConteudo();
  return (
    <>
      <Cabecalho titulo="Textos do site" descricao="Abertura, avisos, Nossa História e contatos. As mudanças entram no site ao salvar." />
      <FormConteudo conteudo={c} />
    </>
  );
}
