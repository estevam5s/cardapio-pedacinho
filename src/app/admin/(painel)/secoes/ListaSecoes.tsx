"use client";

import { ArrowDown, ArrowUp, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { useResultado } from "@/components/admin/Toast";
import { alternarSecao, moverSecao } from "../../acoes";

type Linha = { id: number; title: string; subtitle: string | null; visible: boolean; slug: string; grupos: number; itens: number; fotos: number };

export function ListaSecoes({ secoes }: { secoes: Linha[] }) {
  const [pendente, iniciar] = useTransition();
  const mostrar = useResultado();
  const rodar = (fn: () => Promise<{ ok?: boolean; erro?: string }>) => iniciar(async () => mostrar(await fn()));

  return (
    <ul className="space-y-3">
      {secoes.map((s, i) => (
        <li key={s.id} className={`cartao flex items-center gap-4 p-4 ${!s.visible ? "opacity-70" : ""}`}>
          <div className="flex flex-col">
            <button className="rounded p-1 text-[var(--cb-faint)] hover:bg-[var(--cb-well)] disabled:opacity-30" disabled={pendente || i === 0} onClick={() => rodar(() => moverSecao(s.id, "cima"))} aria-label={`Subir ${s.title}`}>
              <ArrowUp size={16} />
            </button>
            <button className="rounded p-1 text-[var(--cb-faint)] hover:bg-[var(--cb-well)] disabled:opacity-30" disabled={pendente || i === secoes.length - 1} onClick={() => rodar(() => moverSecao(s.id, "baixo"))} aria-label={`Descer ${s.title}`}>
              <ArrowDown size={16} />
            </button>
          </div>
          <div className="min-w-0 flex-1">
            <Link href={`/admin/secoes/${s.id}`} className="text-lg font-semibold hover:underline">{s.title}</Link>
            {s.subtitle && <span className="ml-2 text-sm text-[var(--cb-faint)]">({s.subtitle})</span>}
            <p className="text-sm text-[var(--cb-faint)]">
              {s.itens} itens · {s.grupos} grupo{s.grupos === 1 ? "" : "s"} · {s.fotos} foto{s.fotos === 1 ? "" : "s"} · /#{s.slug}
            </p>
          </div>
          <button
            className={`botao botao-sm ${s.visible ? "" : "border-[color-mix(in_srgb,var(--cb-warn)_40%,transparent)] bg-[var(--cb-warn-soft)] text-[var(--cb-warn)]"}`}
            disabled={pendente}
            onClick={() => rodar(() => alternarSecao(s.id))}
            title={s.visible ? "Esconder do site" : "Mostrar no site"}
          >
            {s.visible ? <Eye size={14} /> : <EyeOff size={14} />}
            {s.visible ? "Visível" : "Escondida"}
          </button>
          <Link href={`/admin/secoes/${s.id}`} className="botao botao-sm">Abrir</Link>
        </li>
      ))}
    </ul>
  );
}
