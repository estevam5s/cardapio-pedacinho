"use client";

import { Undo2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Confirmar } from "@/components/admin/Confirmar";
import { useResultado } from "@/components/admin/Toast";
import { desfazerReajuste } from "../../acoes";

export function BotaoDesfazer({ id, total }: { id: number; total: number }) {
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();
  const mostrar = useResultado();
  return (
    <>
      <button className="botao botao-sm" onClick={() => setAberto(true)}>
        <Undo2 size={14} /> Desfazer
      </button>
      <Confirmar
        aberto={aberto}
        titulo="Desfazer este reajuste?"
        texto={`Os ${total} preços voltam ao valor anterior. Itens cujo preço foi mudado de novo depois deste reajuste ficam como estão.`}
        rotuloOk="Desfazer reajuste"
        pendente={pendente}
        onCancelar={() => setAberto(false)}
        onOk={() =>
          iniciar(async () => {
            mostrar(await desfazerReajuste(id));
            setAberto(false);
          })
        }
      />
    </>
  );
}
