import { cookies } from "next/headers";
import { Shell, type Paleta, type Tema } from "@/components/admin/Shell";
import { exigirAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";

const PALETAS: Paleta[] = ["pedacinho", "mono", "ocean", "sage"];

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const admin = await exigirAdmin();
  const jar = await cookies();
  const tema: Tema = jar.get("pdc_tema")?.value === "dark" ? "dark" : "light";
  const p = jar.get("pdc_paleta")?.value as Paleta | undefined;
  const paleta: Paleta = p && PALETAS.includes(p) ? p : "pedacinho";

  const [notificacoes, itens, [{ no_ar }]] = await Promise.all([
    sql`select id::int, summary, actor, created_at, entity, entity_id from audit_log order by created_at desc limit 15`,
    sql`select i.id, i.name, i.price::float price, i.status, s.title secao
        from items i join menu_groups g on g.id = i.group_id join sections s on s.id = g.section_id
        order by s.sort_order, g.sort_order, i.sort_order`,
    sql`select count(*)::int no_ar from items i join menu_groups g on g.id = i.group_id join sections s on s.id = g.section_id
        where i.status <> 'oculto' and s.visible`,
  ]);

  return (
    <Shell
      admin={{ name: admin.name, email: admin.email }}
      temaInicial={tema}
      paletaInicial={paleta}
      notificacoes={notificacoes.map((n) => ({ ...n, created_at: new Date(n.created_at).toISOString() })) as never}
      itens={itens as never}
      noAr={no_ar}
    >
      {children}
    </Shell>
  );
}
