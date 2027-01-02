"use client";

import { ArrowLeft, ArrowRight, Trash2, Upload } from "lucide-react";
import { useActionState, useEffect, useRef, useTransition } from "react";
import { useResultado } from "@/components/admin/Toast";
import type { FotoDB } from "@/lib/menu";
import { urlImagem } from "@/lib/util";
import { adicionarFoto, editarFoto, excluirFoto, moverFoto, type Resultado } from "../../../acoes";

export function Fotos({ secaoId, fotos }: { secaoId: number; fotos: FotoDB[] }) {
  const [pendente, iniciar] = useTransition();
  const mostrar = useResultado();
  const rodar = (fn: () => Promise<Resultado>) => iniciar(async () => mostrar(await fn()));
  const [estado, acao, enviando] = useActionState<Resultado, FormData>(adicionarFoto, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    mostrar(estado);
    if (estado.ok) form.current?.reset();
  }, [estado]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {fotos.length === 0 && <p className="mb-4 text-sm text-[var(--cb-faint)]">Sem fotos. A faixa amarela não aparece no site.</p>}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {fotos.map((f, i) => (
          <figure key={f.id} className={`overflow-hidden rounded-lg border border-[var(--cb-line)] ${i >= 4 ? "opacity-50" : ""}`}>
            <div className="relative aspect-[4/3] bg-[var(--cb-well)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urlImagem(f.src)} alt={f.alt} className="h-full w-full object-cover" />
              {i >= 4 && <span className="absolute left-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">não aparece</span>}
            </div>
            <figcaption className="space-y-2 p-2">
              <input
                defaultValue={f.alt}
                className="campo py-1 text-xs"
                placeholder="Descrição da foto"
                aria-label="Descrição da foto"
                onBlur={(e) => e.target.value !== f.alt && rodar(() => editarFoto(f.id, e.target.value, f.shape))}
              />
              <select
                  defaultValue={f.shape}
                  className="campo py-1 text-xs"
                  aria-label="Formato"
                  onChange={(e) => rodar(() => editarFoto(f.id, f.alt, e.target.value as "retrato" | "paisagem"))}
                >
                  <option value="retrato">Em pé</option>
                  <option value="paisagem">Deitada</option>
                </select>
              <div className="flex items-center justify-between">
                <button className="rounded p-1 text-[var(--cb-faint)] hover:bg-[var(--cb-well)] disabled:opacity-30" disabled={pendente || i === 0} onClick={() => rodar(() => moverFoto(f.id, "cima"))} aria-label="Mover para a esquerda"><ArrowLeft size={14} /></button>
                <button className="rounded p-1 text-[var(--cb-faint)] hover:bg-[var(--cb-well)] disabled:opacity-30" disabled={pendente || i === fotos.length - 1} onClick={() => rodar(() => moverFoto(f.id, "baixo"))} aria-label="Mover para a direita"><ArrowRight size={14} /></button>
                <button className="rounded p-1 text-[var(--cb-down)] hover:bg-[var(--cb-down-soft)]" disabled={pendente} onClick={() => rodar(() => excluirFoto(f.id))} aria-label="Remover foto"><Trash2 size={14} /></button>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>

      <form ref={form} action={acao} className="mt-5 grid gap-3 rounded-lg border border-dashed border-[var(--cb-line-2)] p-4 sm:grid-cols-[1fr_1fr_140px_auto] sm:items-end">
        <input type="hidden" name="section_id" value={secaoId} />
        <div>
          <label className="rotulo" htmlFor="foto-nova">Nova foto</label>
          <input id="foto-nova" type="file" name="foto" accept="image/jpeg,image/png,image/webp" required className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-[var(--cb-well)] file:px-3 file:py-1.5 file:text-sm file:font-semibold" />
        </div>
        <div>
          <label className="rotulo" htmlFor="foto-alt">Descrição</label>
          <input id="foto-alt" name="alt" className="campo" placeholder="Ex.: Moqueca de garoupa" maxLength={140} />
        </div>
        <div>
          <label className="rotulo" htmlFor="foto-shape">Formato</label>
          <select id="foto-shape" name="shape" className="campo">
            <option value="retrato">Em pé</option>
            <option value="paisagem">Deitada</option>
          </select>
        </div>
        <button className="botao botao-primario" disabled={enviando}>
          <Upload size={15} /> {enviando ? "Enviando..." : "Enviar"}
        </button>
      </form>
    </>
  );
}
