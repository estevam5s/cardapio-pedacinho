/** Funções puras usadas no servidor e no navegador. */

/** URL pública de uma imagem: arquivo estático (/img/...) ou objeto do storage. */
export function urlImagem(srcOuKey: string) {
  return srcOuKey.startsWith("/") ? srcOuKey : `/api/img/${srcOuKey}`;
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const formatarPreco = (v: number) => brl.format(v);

export function slugificar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

/** Aceita "115", "115,5", "1.115,90", "R$ 115,90". */
export function lerPreco(valor: string): number | null {
  const limpo = valor.replace(/[R$\s]/g, "").trim();
  if (!limpo) return null;
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const n = Number(normal);
  if (!Number.isFinite(n) || n < 0 || n >= 100000) return null;
  return Math.round(n * 100) / 100;
}

export function dataHora(d: string | Date) {
  return new Date(d).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export type Arredondamento = "nenhum" | "inteiro" | "meio" | "noventa";

/** Novo preço após reajuste. Mesma função no navegador (prévia) e no servidor (gravação). */
export function reajustar(
  preco: number,
  tipo: "percentual" | "valor",
  valor: number,
  arred: Arredondamento,
): number {
  let novo = tipo === "percentual" ? preco * (1 + valor / 100) : preco + valor;
  novo = Math.max(0, novo);
  if (arred === "inteiro") novo = Math.round(novo);
  else if (arred === "meio") novo = Math.round(novo * 2) / 2;
  else if (arred === "noventa") novo = Math.max(0.9, Math.round(novo) - 0.1);
  return Math.round(novo * 100) / 100;
}
