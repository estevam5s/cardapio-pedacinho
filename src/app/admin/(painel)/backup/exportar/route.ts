import { registrar } from "@/lib/audit";
import { adminAtual } from "@/lib/auth";
import { cardapioCompleto, lerConteudo } from "@/lib/menu";

export async function GET(req: Request) {
  const admin = await adminAtual();
  if (!admin) return new Response("Não autorizado", { status: 401 });

  const formato = new URL(req.url).searchParams.get("formato") === "csv" ? "csv" : "json";
  const [secoes, conteudo] = await Promise.all([cardapioCompleto({ publico: false }), lerConteudo()]);
  const data = new Date().toISOString().slice(0, 10);
  await registrar(admin, "exportar", "backup", null, `Baixou backup (${formato.toUpperCase()})`);

  if (formato === "csv") {
    const linhas = [["Seção", "Grupo", "Item", "Preço", "Status", "Destaque", "Descrição", "Observação"]];
    for (const s of secoes)
      for (const g of s.grupos)
        for (const i of g.itens)
          linhas.push([s.title, g.title ?? "", i.name, i.price.toFixed(2).replace(".", ","), i.status,
            i.featured ? "sim" : "não", i.description ?? "", i.obs ?? ""]);
    const csv = "﻿" + linhas.map((l) => l.map((c) => `"${c.replace(/"/g, '""')}"`).join(";")).join("\r\n");
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="cardapio-pedacinho-${data}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const backup = {
    versao: 1,
    gerado_em: new Date().toISOString(),
    gerado_por: admin.email,
    secoes: secoes.map((s) => ({
      slug: s.slug,
      title: s.title,
      subtitle: s.subtitle,
      visible: s.visible,
      fotos: s.fotos.map((f) => ({ src: f.src, alt: f.alt, shape: f.shape })),
      grupos: s.grupos.map((g) => ({
        title: g.title,
        note: g.note,
        itens: g.itens.map((i) => ({
          name: i.name, price: i.price, description: i.description, obs: i.obs,
          salad_optional: i.salad_optional, status: i.status, featured: i.featured,
          tags: i.tags, image_key: i.image_key,
        })),
      })),
    })),
    conteudo,
  };
  return new Response(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="backup-cardapio-${data}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
