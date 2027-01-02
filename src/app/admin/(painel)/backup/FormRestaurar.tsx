"use client";

import { useActionState, useEffect } from "react";
import { useResultado } from "@/components/admin/Toast";
import { restaurarBackup, type Resultado } from "../../acoes";

export function FormRestaurar() {
  const [estado, acao, enviando] = useActionState<Resultado, FormData>(restaurarBackup, {});
  const mostrar = useResultado();
  useEffect(() => mostrar(estado), [estado]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form action={acao} className="mt-4 space-y-3">
      <input type="file" name="arquivo" accept="application/json,.json" required className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-[var(--cb-well)] file:px-3 file:py-1.5 file:text-sm file:font-semibold" aria-label="Arquivo de backup" />
      <div>
        <label className="rotulo" htmlFor="confirmacao">Digite RESTAURAR para confirmar</label>
        <input id="confirmacao" name="confirmacao" className="campo" autoComplete="off" />
      </div>
      <button className="botao botao-perigo" disabled={enviando}>{enviando ? "Restaurando..." : "Restaurar backup"}</button>
    </form>
  );
}
