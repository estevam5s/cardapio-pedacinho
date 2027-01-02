"use client";

import { useState, useTransition } from "react";
import { Confirmar } from "@/components/admin/Confirmar";
import { useResultado } from "@/components/admin/Toast";
import { excluirSecao } from "../../../acoes";

export function ZonaPerigo({ secaoId, titulo, itens }: { secaoId: number; titulo: string; itens: number }) {
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();
  const mostrar = useResultado();
  return (
    <section className="cartao border-[color-mix(in_srgb,var(--cb-down)_35%,transparent)] p-5">
      <h2 className="font-semibold text-[var(--cb-down)]">Excluir seção</h2>
      <p className="mt-1 text-xs text-[var(--cb-muted)]">
        {itens > 0
          ? `Só é possível excluir uma seção vazia. Mova ou exclua os ${itens} itens antes. Para tirar do site sem apagar, deixe a seção escondida.`
          : "A seção está vazia e pode ser excluída."}
      </p>
      <button className="botao botao-perigo mt-3 w-full" disabled={itens > 0} onClick={() => setAberto(true)}>
        Excluir “{titulo}”
      </button>
      <Confirmar
        aberto={aberto}
        titulo={`Excluir a seção "${titulo}"?`}
        texto="A seção, os grupos e as fotos dela serão apagados."
        rotuloOk="Excluir seção"
        perigo
        pendente={pendente}
        onCancelar={() => setAberto(false)}
        onOk={() => iniciar(async () => { mostrar(await excluirSecao(secaoId)); setAberto(false); })}
      />
    </section>
  );
}
