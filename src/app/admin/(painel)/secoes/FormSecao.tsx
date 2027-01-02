"use client";

import { useActionState, useEffect } from "react";
import { useResultado } from "@/components/admin/Toast";
import { salvarSecao, type Resultado } from "../../acoes";

type Secao = { id: number; title: string; subtitle: string | null; slug: string; visible: boolean };

export function FormSecao({ secao }: { secao?: Secao }) {
  const [estado, acao, enviando] = useActionState<Resultado, FormData>(salvarSecao, {});
  const mostrar = useResultado();
  useEffect(() => mostrar(estado), [estado]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form action={acao} className="space-y-4">
      {secao && <input type="hidden" name="id" value={secao.id} />}
      <div>
        <label className="rotulo" htmlFor="title">Nome da seção</label>
        <input id="title" name="title" className="campo" required maxLength={80} defaultValue={secao?.title} placeholder="Ex.: Porções" />
      </div>
      <div>
        <label className="rotulo" htmlFor="subtitle">Subtítulo (opcional)</label>
        <input id="subtitle" name="subtitle" className="campo" maxLength={120} defaultValue={secao?.subtitle ?? ""} placeholder="Ex.: Para 2 pessoas" />
      </div>
      <div>
        <label className="rotulo" htmlFor="slug">Endereço da âncora</label>
        <input id="slug" name="slug" className="campo" maxLength={60} defaultValue={secao?.slug} placeholder="gerado pelo nome" />
        <p className="ajuda">Usado no link direto: cardapio.../#endereco</p>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="visible" defaultChecked={secao?.visible ?? true} className="size-4 accent-[var(--cb-primary)]" />
        Visível no site
      </label>
      <button className="botao botao-primario w-full" disabled={enviando}>
        {enviando ? "Salvando..." : secao ? "Salvar seção" : "Criar seção"}
      </button>
    </form>
  );
}
