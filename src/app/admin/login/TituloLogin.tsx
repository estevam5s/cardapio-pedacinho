"use client";

import { motion } from "motion/react";
import { RiseTitle } from "@/components/admin/ui";

export function TituloLogin() {
  return (
    <>
      <RiseTitle text="Entrar no painel" />
      <motion.p className="cb-muted mt-2 text-[14px]" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.6 }}>
        Acesso restrito à equipe do restaurante.
      </motion.p>
    </>
  );
}
