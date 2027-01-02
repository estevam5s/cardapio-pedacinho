"use client";

import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useActionState, useState } from "react";
import { entrar, type EstadoLogin } from "./actions";

export function FormLogin() {
  const [estado, acao, enviando] = useActionState<EstadoLogin, FormData>(entrar, {});
  const [ver, setVer] = useState(false);

  return (
    <form action={acao} className="mt-7 space-y-4" noValidate>
      <div>
        <label htmlFor="email" className="rotulo">E-mail</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={estado.email}
          className="campo"
        />
      </div>
      <div>
        <label htmlFor="senha" className="rotulo">Senha</label>
        <div className="relative">
          <input
            id="senha"
            name="senha"
            type={ver ? "text" : "password"}
            autoComplete="current-password"
            required
            className="campo pr-11"
          />
          <button
            type="button"
            onClick={() => setVer((v) => !v)}
            className="cb-faint absolute inset-y-0 right-0 grid w-11 place-items-center hover:text-[var(--cb-text)]"
            aria-label={ver ? "Esconder senha" : "Mostrar senha"}
          >
            {ver ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      {estado.erro && (
        <p role="alert" className="rounded-2xl bg-[var(--cb-down-soft)] px-3.5 py-2.5 text-[13px] font-semibold text-[var(--cb-down)]">
          {estado.erro}
        </p>
      )}

      <button type="submit" disabled={enviando} className="botao botao-primario h-11 w-full">
        {enviando && <LoaderCircle size={16} className="animate-spin" />}
        {enviando ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}
