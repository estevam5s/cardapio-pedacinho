import { lerImagem } from "@/lib/s3";

const KEY_VALIDA = /^(itens|secoes)\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

export async function GET(_req: Request, ctx: RouteContext<"/api/img/[...key]">) {
  const { key } = await ctx.params;
  const caminho = key.join("/");
  if (!KEY_VALIDA.test(caminho)) {
    return new Response("Não encontrado", { status: 404 });
  }
  try {
    const { body, tipo } = await lerImagem(caminho);
    return new Response(Buffer.from(body), {
      headers: {
        "Content-Type": tipo,
        // o nome do arquivo é único (uuid), então o conteúdo nunca muda
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Não encontrado", { status: 404 });
  }
}
