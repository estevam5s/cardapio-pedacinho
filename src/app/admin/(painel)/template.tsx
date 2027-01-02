"use client";

import { motion } from "motion/react";

/** Cada troca de rota: a página sobe um pouco e assenta; os painéis pousam em ordem (CSS .cb-page). */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div className="cb-page" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
      {children}
    </motion.div>
  );
}
