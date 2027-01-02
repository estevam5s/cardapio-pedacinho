import { exigirAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { Visao, type DadosVisao } from "./Visao";

export default async function VisaoGeral() {
  const admin = await exigirAdmin();

  const [secoes, itens, fotos, precos, atividade, calor, porDia] = await Promise.all([
    sql`select id, title, slug, visible from sections order by sort_order, id`,
    sql`select i.id, i.name, i.price::float price, i.status, i.featured, (i.image_key is not null) foto,
               (i.description is not null) descricao, g.section_id, i.group_id, coalesce(g.title, s.title) grupo
        from items i join menu_groups g on g.id = i.group_id join sections s on s.id = g.section_id
        order by s.sort_order, s.id, g.sort_order, g.id, i.sort_order, i.id`,
    sql`select section_id, count(*)::int n from section_photos group by section_id`,
    sql`select h.item_id, i.name, h.old_price::float antes, h.new_price::float depois, h.changed_at, h.changed_by, h.reason
        from item_price_history h join items i on i.id = h.item_id
        where h.old_price is not null order by h.changed_at desc limit 8`,
    sql`select id, actor, summary, created_at, entity, entity_id from audit_log order by created_at desc limit 8`,
    // atividade das últimas 4 semanas por dia da semana x período do dia (horário de Brasília)
    sql`select extract(isodow from created_at at time zone 'America/Sao_Paulo')::int dia,
               case when extract(hour from created_at at time zone 'America/Sao_Paulo') < 11 then 0
                    when extract(hour from created_at at time zone 'America/Sao_Paulo') < 15 then 1
                    when extract(hour from created_at at time zone 'America/Sao_Paulo') < 19 then 2 else 3 end periodo,
               count(*)::int n
        from audit_log where created_at > now() - interval '28 days' and actor <> 'sistema'
        group by 1, 2`,
    // alterações por dia, últimos 14 dias
    sql`select (created_at at time zone 'America/Sao_Paulo')::date dia, count(*)::int n
        from audit_log where created_at > now() - interval '14 days' and actor <> 'sistema'
        group by 1`,
  ]);

  // série diária completa (dias sem atividade = 0)
  const hoje = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const serie = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(hoje);
    d.setDate(d.getDate() - (13 - i));
    const chave = d.toISOString().slice(0, 10);
    const linha = porDia.find((r) => new Date(r.dia).toISOString().slice(0, 10) === chave);
    return { dia: chave, n: linha ? (linha.n as number) : 0 };
  });

  const mapa = Array.from({ length: 4 }, () => Array(7).fill(0) as number[]);
  for (const c of calor) mapa[c.periodo as number][(c.dia as number) - 1] = c.n as number;

  const dados: DadosVisao = {
    nome: admin.name.split(" ")[0],
    secoes: secoes.map((s) => ({
      id: s.id as number,
      title: s.title as string,
      slug: s.slug as string,
      visible: s.visible as boolean,
      fotos: (fotos.find((f) => f.section_id === s.id)?.n as number) ?? 0,
    })),
    itens: itens as DadosVisao["itens"],
    precos: precos.map((p) => ({ ...p, changed_at: new Date(p.changed_at).toISOString() })) as DadosVisao["precos"],
    atividade: atividade.map((a) => ({ ...a, created_at: new Date(a.created_at).toISOString() })) as DadosVisao["atividade"],
    calor: mapa,
    serie,
  };

  return <Visao dados={dados} />;
}
