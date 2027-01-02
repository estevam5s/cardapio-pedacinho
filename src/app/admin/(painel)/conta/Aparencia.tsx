"use client";

import { Check, Moon, Sun } from "lucide-react";
import { motion } from "motion/react";
import { useAparencia, type Paleta } from "@/components/admin/Shell";
import { BACK, Segmented } from "@/components/admin/ui";

const PALETAS: { id: Paleta; nome: string; cores: string[] }[] = [
  { id: "pedacinho", nome: "Pedacinho", cores: ["#282571", "#faf016", "#cdd0f6", "#b8e3d1"] },
  { id: "mono", nome: "Preto e branco", cores: ["#121212", "#e2e2de", "#ffffff", "#8e8e89"] },
  { id: "ocean", nome: "Oceano", cores: ["#173f5f", "#9fcbef", "#9fdce0", "#8fc6d6"] },
  { id: "sage", nome: "Sálvia", cores: ["#234a3a", "#bfe0c4", "#ece2a8", "#e9c9a7"] },
];

export function Aparencia() {
  const { tema, paleta, setTema, setPaleta } = useAparencia();
  return (
    <div className="mt-4 grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[14px] font-semibold">Tema</p>
          <p className="cb-faint text-[12.5px]">Também dá para trocar pelo botão da lua no menu.</p>
        </div>
        <Segmented
          label="Tema"
          items={[
            { id: "light", label: "Claro" },
            { id: "dark", label: "Escuro" },
          ]}
          value={tema}
          onChange={(t) => setTema(t as "light" | "dark", document.activeElement as HTMLElement)}
        />
      </div>
      <div>
        <p className="text-[14px] font-semibold">Paleta de cores</p>
        <p className="cb-faint mb-3 text-[12.5px]">Muda só o painel. O site do cardápio continua igual.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {PALETAS.map((p) => {
            const on = p.id === paleta;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                onClick={() => setPaleta(p.id)}
                className={`relative grid gap-2.5 rounded-[18px] p-3 text-left transition-shadow ${
                  on ? "shadow-[inset_0_0_0_2px_var(--cb-text)]" : "shadow-[inset_0_0_0_1px_var(--cb-line-2)] hover:shadow-[inset_0_0_0_1px_var(--cb-text)]"
                }`}
              >
                <span className="flex h-10 overflow-hidden rounded-xl">
                  {p.cores.map((c) => (
                    <i key={c} className="flex-1" style={{ background: c }} />
                  ))}
                </span>
                <span className="text-[13px] font-semibold">{p.nome}</span>
                {on && (
                  <motion.span
                    layoutId="paleta-marcada"
                    className="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                    transition={{ duration: 0.45, ease: BACK }}
                  >
                    <Check size={14} strokeWidth={2.6} />
                  </motion.span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <p className="cb-faint flex items-center gap-1.5 text-[12px]">
        {tema === "dark" ? <Moon size={13} /> : <Sun size={13} />} A escolha fica salva neste navegador.
      </p>
    </div>
  );
}
