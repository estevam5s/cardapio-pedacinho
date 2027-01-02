import { Cabecalho } from "@/components/admin/Cabecalho";
import { exigirAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { dataHora } from "@/lib/util";
import { Aparencia } from "./Aparencia";
import { FormSenha } from "./FormSenha";

export default async function ContaPage() {
  const admin = await exigirAdmin();
  const acessos = await sql`select ip, success, created_at from login_attempts where email = ${admin.email} order by created_at desc limit 12`;
  return (
    <>
      <Cabecalho titulo="Minha conta" descricao={`${admin.name} · ${admin.email}`} />
      <section className="cartao mb-6 p-5">
        <h2 className="font-semibold">Aparência do painel</h2>
        <Aparencia />
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="cartao p-5">
          <h2 className="font-semibold">Trocar senha</h2>
          <p className="mt-1 text-xs text-[var(--cb-faint)]">Mínimo de 10 caracteres, com maiúsculas, minúsculas e números. Ao trocar, os outros aparelhos conectados saem do painel.</p>
          <FormSenha />
        </section>
        <section className="cartao p-5">
          <h2 className="font-semibold">Últimos acessos</h2>
          <table className="tabela mt-3">
            <thead><tr><th>Quando</th><th>IP</th><th>Resultado</th></tr></thead>
            <tbody>
              {acessos.map((a, i) => (
                <tr key={i}>
                  <td className="num text-xs">{dataHora(a.created_at)}</td>
                  <td className="num text-xs text-[var(--cb-faint)]">{a.ip}</td>
                  <td>{a.success ? <span className="etiqueta etiqueta-ativo">Entrou</span> : <span className="etiqueta etiqueta-esgotado">Senha errada</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}
