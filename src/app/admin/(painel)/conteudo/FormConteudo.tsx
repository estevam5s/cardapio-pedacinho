"use client";

import { Save } from "lucide-react";
import { useActionState, useEffect } from "react";
import { useResultado } from "@/components/admin/Toast";
import type { ConteudoSite } from "@/lib/menu";
import { salvarConteudo, type Resultado } from "../../acoes";

export function FormConteudo({ conteudo: c }: { conteudo: ConteudoSite }) {
  const [estado, acao, enviando] = useActionState<Resultado, FormData>(salvarConteudo, {});
  const mostrar = useResultado();
  useEffect(() => mostrar(estado), [estado]); // eslint-disable-line react-hooks/exhaustive-deps
  const zap = c.contatos.whatsappLink?.replace(/\D/g, "").replace(/^55/, "") ?? "";

  return (
    <form action={acao} className="space-y-6">
      <section className="cartao space-y-4 p-5">
        <h2 className="font-semibold">Abertura</h2>
        <div>
          <label className="rotulo" htmlFor="intro_titulo">Título</label>
          <input id="intro_titulo" name="intro_titulo" className="campo" defaultValue={c.intro.titulo} maxLength={120} />
        </div>
        <div>
          <label className="rotulo" htmlFor="intro_texto">Texto</label>
          <textarea id="intro_texto" name="intro_texto" className="campo" rows={4} defaultValue={c.intro.texto} maxLength={2000} />
        </div>
      </section>

      <section className="cartao space-y-2 p-5">
        <h2 className="font-semibold">Avisos</h2>
        <p className="text-xs text-[var(--cb-faint)]">Um aviso por linha.</p>
        <textarea name="avisos" className="campo" rows={7} defaultValue={c.avisos.join("\n")} aria-label="Avisos" />
      </section>

      <section className="cartao space-y-4 p-5">
        <h2 className="font-semibold">Nossa História</h2>
        <div>
          <label className="rotulo" htmlFor="historia">Texto</label>
          <textarea id="historia" name="historia" className="campo" rows={14} defaultValue={c.historia.join("\n\n")} />
          <p className="ajuda">Deixe uma linha em branco entre os parágrafos.</p>
        </div>
        <div>
          <label className="rotulo" htmlFor="historia_fecho">Frase final (em amarelo)</label>
          <textarea id="historia_fecho" name="historia_fecho" className="campo" rows={2} defaultValue={c.historia_fecho} maxLength={600} />
        </div>
      </section>

      <section className="cartao grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Contatos</h2>
        <Campo nome="telefone" rotulo="Telefone" valor={c.contatos.telefone} />
        <Campo nome="whatsapp" rotulo="WhatsApp (com DDD)" valor={zap} ajuda="Só números. Ex.: 4832377280" />
        <Campo nome="instagram" rotulo="Instagram" valor={c.contatos.instagram} />
        <Campo nome="facebook" rotulo="Facebook" valor={c.contatos.facebook} />
        <Campo nome="email" rotulo="E-mail" valor={c.contatos.email} tipo="email" />
        <Campo nome="endereco" rotulo="Endereço" valor={c.contatos.endereco} ajuda="O link do mapa é gerado a partir do endereço." />
      </section>

      <div className="sticky bottom-4 flex justify-end">
        <button className="botao botao-primario shadow-lg" disabled={enviando}>
          <Save size={16} /> {enviando ? "Salvando..." : "Salvar textos"}
        </button>
      </div>
    </form>
  );
}

function Campo({ nome, rotulo, valor, ajuda, tipo = "text" }: { nome: string; rotulo: string; valor: string; ajuda?: string; tipo?: string }) {
  return (
    <div>
      <label className="rotulo" htmlFor={nome}>{rotulo}</label>
      <input id={nome} name={nome} type={tipo} className="campo" defaultValue={valor} />
      {ajuda && <p className="ajuda">{ajuda}</p>}
    </div>
  );
}
