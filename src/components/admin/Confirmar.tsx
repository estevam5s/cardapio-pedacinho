"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { BACK } from "./ui";

/** Diálogo de confirmação: fundo desfocado e cartão que assenta, Esc cancela. */
export function Confirmar({
  aberto,
  titulo,
  texto,
  rotuloOk = "Confirmar",
  perigo,
  pendente,
  onOk,
  onCancelar,
}: {
  aberto: boolean;
  titulo: string;
  texto: React.ReactNode;
  rotuloOk?: string;
  perigo?: boolean;
  pendente?: boolean;
  onOk: () => void;
  onCancelar: () => void;
}) {
  useEffect(() => {
    if (!aberto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pendente) onCancelar();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aberto, pendente, onCancelar]);

  return (
    <AnimatePresence>
      {aberto && (
        <div className="fixed inset-0 z-[85] grid place-items-center p-4">
          <motion.div
            className="absolute inset-0 bg-[rgba(14,14,40,.35)] backdrop-blur-[6px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !pendente && onCancelar()}
          />
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-label={titulo}
            className="cb-float relative w-[min(440px,100%)] overflow-hidden rounded-[24px]"
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.15 } }}
            transition={{ duration: 0.4, ease: BACK }}
          >
            <div className="p-5">
              <h2 className="text-[17px] font-bold tracking-[-0.01em]">{titulo}</h2>
              <div className="cb-muted mt-2 text-[13.5px]">{texto}</div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[var(--cb-line)] px-5 py-3.5">
              <button className="botao" onClick={onCancelar} disabled={pendente}>
                Cancelar
              </button>
              <button className={`botao ${perigo ? "botao-perigo" : "botao-primario"}`} onClick={onOk} disabled={pendente} autoFocus>
                {pendente ? "Aguarde..." : rotuloOk}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
