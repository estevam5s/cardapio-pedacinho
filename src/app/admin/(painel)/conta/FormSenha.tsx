"use client";

import { useActionState, useEffect, useRef } from "react";
import { useResultado } from "@/components/admin/Toast";
import { trocarSenha, type Resultado } from "../../acoes";

export function FormSenha() {
  const [estado, acao, enviando] = useActionState<Resultado, FormData>(trocarSenha, {});
  const mostrar = useResultado();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    mostrar(estado);
    if (estado.ok) form.current?.reset();
  }, [estado]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form ref={form} action={acao} className="mt-4 space-y-4">
      <div>
        <label className="rotulo" htmlFor="atual">Senha atual</label>
        <input id="atual" name="atual" type="password" autoComplete="current-password" className="campo" required />
      </div>
      <div>
        <label className="rotulo" htmlFor="nova">Nova senha</label>
        <input id="nova" name="nova" type="password" autoComplete="new-password" className="campo" required minLength={10} />
      </div>
      <div>
        <label className="rotulo" htmlFor="confirma">Repita a nova senha</label>
        <input id="confirma" name="confirma" type="password" autoComplete="new-password" className="campo" required minLength={10} />
      </div>
      <button className="botao botao-primario" disabled={enviando}>{enviando ? "Salvando..." : "Trocar senha"}</button>
    </form>
  );
}
