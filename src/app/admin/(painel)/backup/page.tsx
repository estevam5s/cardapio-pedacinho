import { Download, FileSpreadsheet } from "lucide-react";
import { Cabecalho } from "@/components/admin/Cabecalho";
import { exigirAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { dataHora } from "@/lib/util";
import { FormRestaurar } from "./FormRestaurar";

export default async function BackupPage() {
  await exigirAdmin();
  const ultimos = await sql`select summary, actor, created_at from audit_log where entity = 'backup' order by created_at desc limit 5`;
  return (
    <>
      <Cabecalho titulo="Backup" descricao="Baixe uma cópia completa do cardápio antes de mudanças grandes. Se algo der errado, restaure o arquivo aqui." />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="cartao p-5">
          <h2 className="font-semibold">Baixar</h2>
          <p className="mt-1 text-sm text-[var(--cb-muted)]">O arquivo JSON guarda tudo: seções, grupos, itens, fotos e textos. A planilha CSV abre no Excel e serve para conferir preços.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href="/admin/backup/exportar?formato=json" className="botao botao-primario"><Download size={16} /> Backup completo (.json)</a>
            <a href="/admin/backup/exportar?formato=csv" className="botao"><FileSpreadsheet size={16} /> Planilha de preços (.csv)</a>
          </div>
          {ultimos.length > 0 && (
            <ul className="mt-5 space-y-1.5 border-t border-[var(--cb-line)] pt-4 text-xs text-[var(--cb-faint)]">
              {ultimos.map((u, i) => <li key={i}>{u.summary} · {u.actor} · {dataHora(u.created_at)}</li>)}
            </ul>
          )}
        </section>
        <section className="cartao border-[color-mix(in_srgb,var(--cb-warn)_40%,transparent)] p-5">
          <h2 className="font-semibold">Restaurar</h2>
          <p className="mt-1 text-sm text-[var(--cb-muted)]">
            Substitui <strong>todo</strong> o cardápio atual pelo conteúdo do arquivo. Baixe um backup do estado atual antes. Se o arquivo tiver qualquer erro, nada é alterado.
          </p>
          <FormRestaurar />
        </section>
      </div>
    </>
  );
}
