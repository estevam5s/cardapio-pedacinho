"use client";

import { motion } from "motion/react";
import { EXPO, RiseTitle } from "./ui";

/** Cabeçalho de página: título que sobe letra a letra, descrição e ações que deslizam. */
export function Cabecalho({
  titulo,
  descricao,
  children,
}: {
  titulo: string;
  descricao?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <RiseTitle key={titulo} text={titulo} />
        {descricao && (
          <motion.p
            className="cb-muted mt-2 max-w-2xl text-[14px]"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EXPO, delay: 0.2 }}
          >
            {descricao}
          </motion.p>
        )}
      </div>
      {children && (
        <motion.div
          className="flex flex-wrap items-center gap-2"
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: EXPO, delay: 0.15 }}
        >
          {children}
        </motion.div>
      )}
    </div>
  );
}

export function Etiqueta({ status }: { status: "ativo" | "esgotado" | "oculto" }) {
  const texto = { ativo: "No cardápio", esgotado: "Esgotado", oculto: "Oculto" }[status];
  return <span className={`etiqueta etiqueta-${status}`}>{texto}</span>;
}
