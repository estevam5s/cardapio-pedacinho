"use client";

import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { useActionState, useEffect, useState, useTransition } from "react";
import { useResultado } from "@/components/admin/Toast";
import { excluirGrupo, moverGrupo, salvarGrupo, type Resultado } from "../../../acoes";

type Grupo = { id: number; title: string | null; note: string | null; itens: number };

export function Grupos({ secaoId, grupos }: { secaoId: number; grupos: Grupo[] }) {
  const [editando, setEditando] = useState<number | "novo" | null>(null);
  const [pendente, iniciar] = useTransition();
  const mostrar = useResultado();
  const rodar = (fn: () => Promise<Resultado>) => iniciar(async () => mostrar(await fn()));

  return (
    <div className="space-y-2">
      {grupos.map((g, i) =>
        editando === g.id ? (
          <FormGrupo key={g.id} secaoId={secaoId} grupo={g} onFim={() => setEditando(null)} />
        ) : (
          <div key={g.id} className="flex items-center gap-3 rounded-lg border border-[var(--cb-line)] px-3 py-2.5">
            <div className="flex flex-col">
              <button className="rounded p-0.5 text-[var(--cb-faint)] hover:bg-[var(--cb-well)] disabled:opacity-30" disabled={pendente || i === 0} onClick={() => rodar(() => moverGrupo(g.id, "cima"))} aria-label="Subir grupo"><ArrowUp size={14} /></button>
              <button className="rounded p-0.5 text-[var(--cb-faint)] hover:bg-[var(--cb-well)] disabled:opacity-30" disabled={pendente || i === grupos.length - 1} onClick={() => rodar(() => moverGrupo(g.id, "baixo"))} aria-label="Descer grupo"><ArrowDown size={14} /></button>
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{g.title ?? <span className="italic text-[var(--cb-faint)]">Sem título (itens gerais)</span>}</p>
              <p className="text-xs text-[var(--cb-faint)]">{g.itens} itens{g.note ? ` · nota: ${g.note}` : ""}</p>
            </div>
            <button className="rounded-md p-1.5 text-[var(--cb-faint)] hover:bg-[var(--cb-well)]" onClick={() => setEditando(g.id)} title="Editar grupo"><Pencil size={15} /></button>
            <button
              className="rounded-md p-1.5 text-[var(--cb-down)] hover:bg-[var(--cb-down-soft)] disabled:opacity-30"
              disabled={pendente || g.itens > 0}
              title={g.itens > 0 ? "Esvazie o grupo para excluir" : "Excluir grupo"}
              onClick={() => rodar(() => excluirGrupo(g.id))}
            >
              <Trash2 size={15} />
            </button>
          </div>
        ),
      )}
      {editando === "novo" ? (
        <FormGrupo secaoId={secaoId} onFim={() => setEditando(null)} />
      ) : (
        <button className="botao botao-sm" onClick={() => setEditando("novo")}>+ Novo grupo</button>
      )}
    </div>
  );
}

function FormGrupo({ secaoId, grupo, onFim }: { secaoId: number; grupo?: Grupo; onFim: () => void }) {
  const [estado, acao, enviando] = useActionState<Resultado, FormData>(salvarGrupo, {});
  const mostrar = useResultado();
  useEffect(() => {
    mostrar(estado);
    if (estado.ok) onFim();
  }, [estado]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form action={acao} className="grid gap-3 rounded-lg border border-[var(--cb-line-2)] bg-[var(--cb-primary-soft)] p-3 sm:grid-cols-[1fr_1fr_auto]">
      <input type="hidden" name="section_id" value={secaoId} />
      {grupo && <input type="hidden" name="id" value={grupo.id} />}
      <input name="title" className="campo" defaultValue={grupo?.title ?? ""} placeholder="Título (ex.: Cervejas)" maxLength={80} aria-label="Título do grupo" autoFocus />
      <input name="note" className="campo" defaultValue={grupo?.note ?? ""} placeholder="Nota no fim (opcional)" maxLength={200} aria-label="Nota do grupo" />
      <div className="flex gap-2">
        <button className="botao botao-primario" disabled={enviando}>Salvar</button>
        <button type="button" className="botao" onClick={onFim}>Cancelar</button>
      </div>
    </form>
  );
}
