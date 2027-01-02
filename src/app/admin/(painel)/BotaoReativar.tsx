"use client";

import { useTransition } from "react";
import { useResultado } from "@/components/admin/Toast";
import { alterarStatus } from "../acoes";

export function BotaoReativar({ id }: { id: number }) {
  const [pendente, iniciar] = useTransition();
  const mostrar = useResultado();
  return (
    <button
      className="botao botao-sm"
      disabled={pendente}
      onClick={() => iniciar(async () => mostrar({ ...(await alterarStatus(id, "ativo")), msg: "Item voltou ao cardápio." }))}
    >
      {pendente ? "..." : "Voltou"}
    </button>
  );
}
