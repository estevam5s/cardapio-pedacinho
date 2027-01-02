"use client";

import { Check, CircleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useState } from "react";
import { BACK } from "./ui";

type Toast = { id: number; tipo: "ok" | "erro"; texto: string };
const Ctx = createContext<(tipo: Toast["tipo"], texto: string) => void>(() => {});

/** Toasts em pílula, no estilo Corbel: entram de baixo e assentam. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [lista, setLista] = useState<Toast[]>([]);
  const mostrar = useCallback((tipo: Toast["tipo"], texto: string) => {
    const id = Date.now() + Math.random();
    setLista((l) => [...l.slice(-2), { id, tipo, texto }]);
    setTimeout(() => setLista((l) => l.filter((t) => t.id !== id)), tipo === "erro" ? 6500 : 3200);
  }, []);
  return (
    <Ctx value={mostrar}>
      {children}
      <div className="pointer-events-none fixed inset-x-3 bottom-[92px] z-[90] grid justify-items-center gap-2 lg:bottom-[18px]" role="status" aria-live="polite">
        <AnimatePresence>
          {lista.map((t) => (
            <motion.div
              key={t.id}
              layout
              className="pointer-events-auto flex max-w-[min(440px,calc(100vw-36px))] items-center gap-2.5 rounded-full bg-[var(--cb-pill)] py-2.5 pl-2.5 pr-4 text-[13.5px] font-semibold text-[var(--cb-on-pill)] shadow-[var(--cb-shadow-pop)]"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.2 } }}
              transition={{ duration: 0.45, ease: BACK }}
              onClick={() => setLista((l) => l.filter((x) => x.id !== t.id))}
            >
              <span
                className={`grid h-[26px] w-[26px] flex-none place-items-center rounded-full text-[#14202a] ${
                  t.tipo === "ok" ? "bg-[var(--cb-mint)]" : "bg-[var(--cb-coral)]"
                }`}
              >
                {t.tipo === "ok" ? <Check size={14} strokeWidth={2.4} aria-hidden="true" /> : <CircleAlert size={14} strokeWidth={2.4} aria-hidden="true" />}
              </span>
              {t.texto}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx>
  );
}

export const useToast = () => useContext(Ctx);

/** Mostra o resultado de uma Server Action como toast. */
export function useResultado() {
  const toast = useToast();
  return (r: { ok?: boolean; erro?: string; msg?: string } | undefined) => {
    if (!r) return;
    if (r.erro) toast("erro", r.erro);
    else if (r.msg) toast("ok", r.msg);
  };
}
