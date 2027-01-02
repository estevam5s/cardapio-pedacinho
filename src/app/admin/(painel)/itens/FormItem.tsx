"use client";

import { ImagePlus, LoaderCircle, Save } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { useResultado } from "@/components/admin/Toast";
import type { GrupoDB, ItemDB } from "@/lib/menu";
import { formatarPreco, lerPreco, urlImagem } from "@/lib/util";
import { salvarItem, type Resultado } from "../../acoes";

type Grupo = GrupoDB & { section_title: string };

export function FormItem({ item, grupos, grupoInicial }: { item?: ItemDB; grupos: Grupo[]; grupoInicial?: number }) {
  const [estado, acao, enviando] = useActionState<Resultado, FormData>(salvarItem, {});
  const mostrar = useResultado();
  useEffect(() => mostrar(estado), [estado]); // eslint-disable-line react-hooks/exhaustive-deps

  const [nome, setNome] = useState(item?.name ?? "");
  const [preco, setPreco] = useState(item ? item.price.toFixed(2).replace(".", ",") : "");
  const [descricao, setDescricao] = useState(item?.description ?? "");
  const [obs, setObs] = useState(item?.obs ?? "");
  const [salada, setSalada] = useState(item?.salad_optional ?? false);
  const [destaque, setDestaque] = useState(item?.featured ?? false);
  const [status, setStatus] = useState(item?.status ?? "ativo");
  const [previa, setPrevia] = useState<string | null>(item?.image_key ? urlImagem(item.image_key) : null);
  const [removerFoto, setRemoverFoto] = useState(false);

  const precoNum = lerPreco(preco);
  const mudouPreco = item && precoNum !== null && precoNum !== item.price;

  return (
    <form action={acao} className="grid gap-6 xl:grid-cols-[1fr_360px]">
      {item && <input type="hidden" name="id" value={item.id} />}

      <div className="cartao space-y-5 p-5 sm:p-6">
        <div className="grid gap-5 sm:grid-cols-[1fr_170px]">
          <div>
            <label className="rotulo" htmlFor="name">Nome do item</label>
            <input id="name" name="name" className="campo" required maxLength={160} value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>
          <div>
            <label className="rotulo" htmlFor="price">Preço (R$)</label>
            <input
              id="price"
              name="price"
              className={`campo num text-right ${preco && precoNum === null ? "border-[color-mix(in_srgb,var(--cb-down)_35%,transparent)]" : ""}`}
              inputMode="decimal"
              required
              placeholder="0,00"
              value={preco}
              onChange={(e) => setPreco(e.target.value)}
            />
            {preco && precoNum === null && <p className="ajuda text-[var(--cb-down)]">Use o formato 115,00</p>}
          </div>
        </div>

        {mudouPreco && (
          <div className="rounded-lg border border-[color-mix(in_srgb,var(--cb-warn)_40%,transparent)] bg-[var(--cb-warn-soft)] p-3">
            <p className="text-sm text-[var(--cb-warn)]">
              Preço muda de <strong className="num">{formatarPreco(item.price)}</strong> para{" "}
              <strong className="num">{formatarPreco(precoNum!)}</strong> (
              {(((precoNum! - item.price) / item.price) * 100).toFixed(1).replace(".", ",")}%).
            </p>
            <label className="rotulo mt-2" htmlFor="motivo">Motivo (fica no histórico de preços)</label>
            <input id="motivo" name="motivo" className="campo" placeholder="Ex.: aumento do fornecedor" maxLength={200} />
          </div>
        )}

        <div>
          <label className="rotulo" htmlFor="group_id">Seção do cardápio</label>
          <select id="group_id" name="group_id" className="campo" defaultValue={item?.group_id ?? grupoInicial ?? grupos[0]?.id} required>
            {grupos.map((g) => (
              <option key={g.id} value={g.id}>
                {g.section_title}{g.title ? ` / ${g.title}` : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="rotulo" htmlFor="description">Acompanhamentos ou descrição</label>
          <textarea id="description" name="description" className="campo" maxLength={600} rows={3} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: Arroz, feijão e pirão de peixe" />
          <p className="ajuda">{descricao.length}/600</p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="rotulo" htmlFor="obs">Observação curta ao lado do nome</label>
            <input id="obs" name="obs" className="campo" maxLength={120} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: (Consulte opções)" />
          </div>
          <div>
            <label className="rotulo" htmlFor="tags">Tags internas</label>
            <input id="tags" name="tags" className="campo" defaultValue={item?.tags.join(", ")} placeholder="camarão, sem glúten, para 2" />
            <p className="ajuda">Separe por vírgula. Servem para busca no painel.</p>
          </div>
        </div>

        <fieldset className="grid gap-3 sm:grid-cols-3">
          <legend className="rotulo">Como aparece no site</legend>
          {(
            [
              ["ativo", "No cardápio", "Visível normalmente"],
              ["esgotado", "Esgotado", "Aparece riscado"],
              ["oculto", "Oculto", "Some do site"],
            ] as const
          ).map(([v, t, d]) => (
            <label key={v} className={`cursor-pointer rounded-lg border p-3 text-sm ${status === v ? "border-[var(--cb-primary)] bg-[var(--cb-primary-soft)] ring-1 ring-[var(--cb-primary)]" : "border-[var(--cb-line)]"}`}>
              <input type="radio" name="status" value={v} checked={status === v} onChange={() => setStatus(v)} className="sr-only" />
              <span className="block font-semibold">{t}</span>
              <span className="text-xs text-[var(--cb-faint)]">{d}</span>
            </label>
          ))}
        </fieldset>

        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" name="salad_optional" checked={salada} onChange={(e) => setSalada(e.target.checked)} className="size-4 accent-[var(--cb-primary)]" />
            Mostrar “Salada opcional, solicite ao garçom.”
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" name="featured" checked={destaque} onChange={(e) => setDestaque(e.target.checked)} className="size-4 accent-[var(--cb-primary)]" />
            Destaque da casa
          </label>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[var(--cb-line)] pt-5">
          <button type="submit" className="botao botao-primario" disabled={enviando || precoNum === null || !nome.trim()}>
            {enviando ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}
            {item ? "Salvar e publicar" : "Criar item"}
          </button>
        </div>
      </div>

      <aside className="space-y-6">
        <div className="cartao p-5">
          <p className="rotulo">Foto do item (opcional)</p>
          <div className="mt-2 grid aspect-square place-items-center overflow-hidden rounded-lg border border-dashed border-[var(--cb-line-2)] bg-[var(--cb-well)]">
            {previa && !removerFoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previa} alt="" className="h-full w-full object-cover" />
            ) : (
              <ImagePlus className="text-[var(--cb-faint)]" size={32} />
            )}
          </div>
          <input
            type="file"
            name="foto"
            accept="image/jpeg,image/png,image/webp"
            className="mt-3 block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-[var(--cb-well)] file:px-3 file:py-1.5 file:text-sm file:font-semibold"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f && f.size > 5 * 1024 * 1024) {
                mostrar({ erro: "A foto passa de 5 MB." });
                e.target.value = "";
                return;
              }
              setRemoverFoto(false);
              setPrevia(f ? URL.createObjectURL(f) : item?.image_key ? urlImagem(item.image_key) : null);
            }}
          />
          <p className="ajuda">JPG, PNG ou WebP, até 5 MB. Aparece pequena ao lado do nome.</p>
          {item?.image_key && (
            <label className="mt-2 flex items-center gap-2 text-sm text-[var(--cb-down)]">
              <input type="checkbox" name="remover_foto" checked={removerFoto} onChange={(e) => setRemoverFoto(e.target.checked)} className="size-4" />
              Remover a foto atual
            </label>
          )}
        </div>

        <div className="rounded-xl bg-[var(--cb-pill)] p-5 text-white">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/60">Prévia no cardápio</p>
          <div className={status === "esgotado" ? "opacity-60" : ""}>
            <div className="flex items-baseline gap-3 font-medium">
              <span className="flex-1">
                {nome || "Nome do item"}
                {obs && <small className="text-xs font-normal text-white/80"> {obs}</small>}
                {destaque && <span className="ml-2 rounded bg-[#faf016] px-1.5 py-px align-middle text-[10px] font-bold uppercase text-[var(--cb-primary-ink)]">Destaque da casa</span>}
              </span>
              <span className={`num font-semibold ${status === "esgotado" ? "line-through" : ""}`}>
                {precoNum !== null ? formatarPreco(precoNum) : "R$ 0,00"}
              </span>
            </div>
            {descricao && <p className="mt-1 text-sm text-white/85">{descricao}</p>}
            {salada && <p className="mt-0.5 text-xs italic text-white/65">Salada opcional, solicite ao garçom.</p>}
          </div>
          {status === "oculto" && <p className="mt-3 text-xs text-[#faf016]">Este item não aparece no site.</p>}
        </div>
      </aside>
    </form>
  );
}
