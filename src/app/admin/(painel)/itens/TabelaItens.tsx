"use client";

import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  ImageIcon,
  Pencil,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState, useTransition, type CSSProperties } from "react";
import { Confirmar } from "@/components/admin/Confirmar";
import { useResultado } from "@/components/admin/Toast";
import { BACK, Count, Segmented } from "@/components/admin/ui";
import type { GrupoDB, ItemDB, SecaoDB, Status } from "@/lib/menu";
import { formatarPreco, lerPreco } from "@/lib/util";
import {
  acaoEmLote,
  alterarPreco,
  alterarStatus,
  alternarDestaque,
  duplicarItem,
  excluirItem,
  moverItem,
} from "../../acoes";

type Grupo = GrupoDB & { section_title: string };
type Ordem = "cardapio" | "nome" | "preco-asc" | "preco-desc" | "recentes";

const normal = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function TabelaItens({
  itens,
  grupos,
  secoes,
  filtroInicial,
}: {
  itens: ItemDB[];
  grupos: Grupo[];
  secoes: SecaoDB[];
  filtroInicial: { secao: number; status: string; busca: string };
}) {
  const [busca, setBusca] = useState(filtroInicial.busca);
  const [secao, setSecao] = useState(filtroInicial.secao);
  const [status, setStatus] = useState(filtroInicial.status);
  const [soDestaques, setSoDestaques] = useState(false);
  const [ordem, setOrdem] = useState<Ordem>("cardapio");
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [confirmar, setConfirmar] = useState<null | { titulo: string; texto: React.ReactNode; rotulo: string; acao: () => Promise<unknown> }>(null);
  const [pendente, iniciar] = useTransition();
  const mostrar = useResultado();

  const grupoPorId = useMemo(() => new Map(grupos.map((g) => [g.id, g])), [grupos]);

  const filtrados = useMemo(() => {
    const termo = normal(busca.trim());
    const lista = itens.filter((i) => {
      const g = grupoPorId.get(i.group_id);
      if (secao && g?.section_id !== secao) return false;
      if (status && i.status !== status) return false;
      if (soDestaques && !i.featured) return false;
      if (termo) {
        const alvo = normal(`${i.name} ${i.description ?? ""} ${i.obs ?? ""} ${i.tags.join(" ")}`);
        if (!termo.split(/\s+/).every((t) => alvo.includes(t))) return false;
      }
      return true;
    });
    const ord = [...lista];
    if (ordem === "nome") ord.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    if (ordem === "preco-asc") ord.sort((a, b) => a.price - b.price);
    if (ordem === "preco-desc") ord.sort((a, b) => b.price - a.price);
    if (ordem === "recentes") ord.sort((a, b) => +new Date(b.updated_at) - +new Date(a.updated_at));
    return ord;
  }, [itens, busca, secao, status, soDestaques, ordem, grupoPorId]);

  const todosMarcados = filtrados.length > 0 && filtrados.every((i) => sel.has(i.id));
  const filtroAtivo = busca || secao || status || soDestaques;

  function alternar(id: number) {
    setSel((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function executar(fn: () => Promise<{ ok?: boolean; erro?: string; msg?: string }>, limparSel = false) {
    iniciar(async () => {
      const r = await fn();
      mostrar(r);
      if (r?.ok && limparSel) setSel(new Set());
      setConfirmar(null);
    });
  }

  function lote(acao: Parameters<typeof acaoEmLote>[1], grupo?: number) {
    executar(() => acaoEmLote([...sel], acao, grupo), true);
  }

  function exportarCsv() {
    const linhas = [
      ["Seção", "Grupo", "Item", "Preço", "Status", "Destaque", "Descrição", "Observação", "Tags"],
      ...filtrados.map((i) => {
        const g = grupoPorId.get(i.group_id);
        return [g?.section_title ?? "", g?.title ?? "", i.name, i.price.toFixed(2).replace(".", ","),
          i.status, i.featured ? "sim" : "não", i.description ?? "", i.obs ?? "", i.tags.join(", ")];
      }),
    ];
    const csv = linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `cardapio-itens-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const contagem = useMemo(() => {
    const base = itens.filter((i) => !secao || grupoPorId.get(i.group_id)?.section_id === secao);
    return {
      "": base.length,
      ativo: base.filter((i) => i.status === "ativo").length,
      esgotado: base.filter((i) => i.status === "esgotado").length,
      oculto: base.filter((i) => i.status === "oculto").length,
    } as Record<string, number>;
  }, [itens, secao, grupoPorId]);

  const botaoLote =
    "rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition-colors bg-[color-mix(in_srgb,var(--cb-on-pill)_12%,transparent)] hover:bg-[color-mix(in_srgb,var(--cb-on-pill)_22%,transparent)] disabled:opacity-50";

  return (
    <>
      {/* Filtros */}
      <div className="cartao mb-4 grid grid-cols-[minmax(0,1fr)] gap-3 p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cb-faint)]" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome, descrição ou tag (sem acento também)"
              className="campo pl-10"
              aria-label="Buscar itens"
            />
          </div>
          <select className="campo w-auto" value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)} aria-label="Ordenar">
            <option value="cardapio">Ordem do cardápio</option>
            <option value="nome">Nome (A a Z)</option>
            <option value="preco-asc">Menor preço</option>
            <option value="preco-desc">Maior preço</option>
            <option value="recentes">Alterados por último</option>
          </select>
          <button
            type="button"
            className={`botao botao-sm ${soDestaques ? "botao-primario" : ""}`}
            aria-pressed={soDestaques}
            onClick={() => setSoDestaques((v) => !v)}
          >
            <Star size={14} fill={soDestaques ? "currentColor" : "none"} /> Destaques
          </button>
          <AnimatePresence>
            {filtroAtivo ? (
              <motion.button
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="botao botao-sm"
                onClick={() => {
                  setBusca("");
                  setSecao(0);
                  setStatus("");
                  setSoDestaques(false);
                }}
              >
                <X size={14} /> Limpar
              </motion.button>
            ) : null}
          </AnimatePresence>
          <button className="botao botao-sm ml-auto" onClick={exportarCsv} title="Baixar planilha com os itens filtrados">
            <Download size={14} /> CSV
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="cb-noscroll max-w-full overflow-x-auto">
            <Segmented
              small
              label="Seção"
              items={[{ id: "0", label: "Todas" }, ...secoes.map((s) => ({ id: String(s.id), label: s.title }))]}
              value={String(secao)}
              onChange={(v) => setSecao(Number(v))}
            />
          </div>
          <div className="cb-noscroll max-w-full overflow-x-auto">
            <Segmented
              small
              label="Status"
              items={[
                { id: "", label: "Todos" },
                { id: "ativo", label: "No cardápio" },
                { id: "esgotado", label: "Esgotados" },
                { id: "oculto", label: "Ocultos" },
              ]}
              value={status}
              onChange={setStatus}
              counts={contagem}
            />
          </div>
        </div>
      </div>

      {/* Barra de lote */}
      <AnimatePresence>
        {sel.size > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98, transition: { duration: 0.18 } }}
            transition={{ duration: 0.45, ease: BACK }}
            className="sticky top-2 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-[22px] bg-[var(--cb-pill)] px-3.5 py-2.5 text-sm text-[var(--cb-on-pill)] shadow-[var(--cb-shadow-pop)]"
          >
            <span className="mr-1 inline-flex items-center gap-2 font-semibold">
              <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[var(--cb-accent)] px-1.5 text-[12px] font-bold text-[#14202a]">
                <Count value={sel.size} format={(n) => String(Math.round(n))} duration={0.4} />
              </span>
              selecionado{sel.size > 1 ? "s" : ""}
            </span>
            <button className={botaoLote} disabled={pendente} onClick={() => lote("ativo")}>No cardápio</button>
            <button className={botaoLote} disabled={pendente} onClick={() => lote("esgotado")}>Esgotado</button>
            <button className={botaoLote} disabled={pendente} onClick={() => lote("oculto")}>Ocultar</button>
            <button className={botaoLote} disabled={pendente} onClick={() => lote("destacar")}>Destacar</button>
            <button className={botaoLote} disabled={pendente} onClick={() => lote("tirar-destaque")}>Tirar destaque</button>
            <select
              className={`${botaoLote} border-0 [&>option]:text-[#111]`}
              value=""
              disabled={pendente}
              onChange={(e) => e.target.value && lote("mover", Number(e.target.value))}
              aria-label="Mover para"
            >
              <option value="">Mover para...</option>
              {grupos.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.section_title}
                  {g.title ? ` / ${g.title}` : ""}
                </option>
              ))}
            </select>
            <Link href={`/admin/precos?ids=${[...sel].join(",")}`} className="rounded-full bg-[var(--cb-accent)] px-3 py-1.5 text-[12.5px] font-bold text-[#14202a] hover:brightness-95">
              Reajustar preços
            </Link>
            <button
              className="rounded-full px-3 py-1.5 text-[12.5px] font-semibold text-[var(--cb-coral)] hover:bg-[color-mix(in_srgb,var(--cb-on-pill)_12%,transparent)]"
              disabled={pendente}
              onClick={() =>
                setConfirmar({
                  titulo: `Excluir ${sel.size} itens?`,
                  texto: "Os itens somem do cardápio e do painel. Para só tirar do site, use Ocultar.",
                  rotulo: "Excluir",
                  acao: async () => lote("excluir"),
                })
              }
            >
              Excluir
            </button>
            <button className="ml-auto rounded-full px-3 py-1.5 text-[12.5px] opacity-75 hover:opacity-100" onClick={() => setSel(new Set())}>
              Limpar seleção
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.p key={filtrados.length} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} className="mb-2 text-xs text-[var(--cb-faint)]">
        Mostrando <b className="text-[var(--cb-text)]">{filtrados.length}</b> de {itens.length} itens
        {ordem !== "cardapio" && " · as setas de ordem aparecem só na ordem do cardápio"}
      </motion.p>

      <div className="cartao overflow-x-auto">
        <table className="tabela min-w-[860px]">
          <thead>
            <tr>
              <th className="w-10">
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--cb-primary)]"
                  checked={todosMarcados}
                  onChange={() =>
                    setSel(todosMarcados ? new Set() : new Set(filtrados.map((i) => i.id)))
                  }
                  aria-label="Selecionar todos os itens filtrados"
                />
              </th>
              <th>Item</th>
              <th>Seção</th>
              <th className="text-right">Preço</th>
              <th>Status</th>
              <th className="w-[200px] text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 && (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[var(--cb-faint)]">
                  Nenhum item encontrado com esses filtros.
                </td>
              </tr>
            )}
            {filtrados.map((i, idx) => {
              const g = grupoPorId.get(i.group_id);
              return (
                <tr key={i.id} style={{ "--n": Math.min(idx, 30) } as CSSProperties} className={sel.has(i.id) ? "[&>td]:bg-[var(--cb-primary-soft)]" : ""}>
                  <td>
                    <input
                      type="checkbox"
                      className="size-4 accent-[var(--cb-primary)]"
                      checked={sel.has(i.id)}
                      onChange={() => alternar(i.id)}
                      aria-label={`Selecionar ${i.name}`}
                    />
                  </td>
                  <td className="max-w-[360px]">
                    <div className="flex items-center gap-1.5">
                      <Link href={`/admin/itens/${i.id}`} className="font-medium text-[var(--cb-text)] hover:underline">
                        {i.name}
                      </Link>
                      {i.image_key && <ImageIcon size={13} className="text-[var(--cb-faint)]" aria-label="tem foto" />}
                    </div>
                    {i.description && <p className="truncate text-xs text-[var(--cb-faint)]">{i.description}</p>}
                    {i.tags.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {i.tags.map((t) => (
                          <span key={t} className="rounded bg-[var(--cb-well)] px-1.5 py-px text-[11px] text-[var(--cb-muted)]">{t}</span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="text-sm text-[var(--cb-muted)]">
                    {g?.section_title}
                    {g?.title && <span className="block text-xs text-[var(--cb-faint)]">{g.title}</span>}
                  </td>
                  <td className="text-right">
                    <PrecoEditavel item={i} />
                  </td>
                  <td>
                    <select
                      value={i.status}
                      disabled={pendente}
                      onChange={(e) => executar(() => alterarStatus(i.id, e.target.value as Status))}
                      className={`etiqueta etiqueta-${i.status} cursor-pointer border-0 py-1 pr-6`}
                      aria-label={`Status de ${i.name}`}
                    >
                      <option value="ativo">No cardápio</option>
                      <option value="esgotado">Esgotado</option>
                      <option value="oculto">Oculto</option>
                    </select>
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-0.5">
                      <button
                        className={`rounded-full p-1.5 hover:bg-[var(--cb-well)] ${i.featured ? "text-amber-500" : "text-[var(--cb-faint)]"}`}
                        onClick={() => executar(() => alternarDestaque(i.id))}
                        disabled={pendente}
                        title={i.featured ? "Tirar dos destaques" : "Marcar como destaque"}
                        aria-pressed={i.featured}
                      >
                        <Star size={16} fill={i.featured ? "currentColor" : "none"} />
                      </button>
                      {ordem === "cardapio" && (
                        <>
                          <button className="rounded-full p-1.5 text-[var(--cb-faint)] hover:bg-[var(--cb-well)]" disabled={pendente} onClick={() => executar(() => moverItem(i.id, "cima"))} title="Subir">
                            <ArrowUp size={16} />
                          </button>
                          <button className="rounded-full p-1.5 text-[var(--cb-faint)] hover:bg-[var(--cb-well)]" disabled={pendente} onClick={() => executar(() => moverItem(i.id, "baixo"))} title="Descer">
                            <ArrowDown size={16} />
                          </button>
                        </>
                      )}
                      <Link href={`/admin/itens/${i.id}`} className="rounded-full p-1.5 text-[var(--cb-faint)] hover:bg-[var(--cb-well)]" title="Editar">
                        <Pencil size={16} />
                      </Link>
                      <button className="rounded-full p-1.5 text-[var(--cb-faint)] hover:bg-[var(--cb-well)]" disabled={pendente} onClick={() => executar(() => duplicarItem(i.id))} title="Duplicar">
                        <Copy size={16} />
                      </button>
                      <button
                        className="rounded-full p-1.5 text-[var(--cb-down)] hover:bg-[var(--cb-down-soft)]"
                        disabled={pendente}
                        title="Excluir"
                        onClick={() =>
                          setConfirmar({
                            titulo: `Excluir "${i.name}"?`,
                            texto: "O item some do cardápio e do painel. Se for só por um tempo, prefira Oculto.",
                            rotulo: "Excluir",
                            acao: async () => executar(() => excluirItem(i.id)),
                          })
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Confirmar
        aberto={!!confirmar}
        titulo={confirmar?.titulo ?? ""}
        texto={confirmar?.texto}
        rotuloOk={confirmar?.rotulo}
        perigo
        pendente={pendente}
        onOk={() => confirmar?.acao()}
        onCancelar={() => setConfirmar(null)}
      />
    </>
  );
}

function PrecoEditavel({ item }: { item: ItemDB }) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState("");
  const [pendente, iniciar] = useTransition();
  const mostrar = useResultado();

  function salvar() {
    const novo = lerPreco(valor);
    if (novo === null) {
      mostrar({ erro: "Preço inválido. Exemplo: 115,00" });
      return;
    }
    if (novo === item.price) {
      setEditando(false);
      return;
    }
    iniciar(async () => {
      const r = await alterarPreco(item.id, valor);
      mostrar(r.ok ? { msg: `${item.name}: ${formatarPreco(novo)}` } : r);
      if (r.ok) setEditando(false);
    });
  }

  if (!editando) {
    return (
      <button
        className="num rounded-md px-2 py-1 font-semibold text-[var(--cb-text)] hover:bg-[#faf016]/40"
        onClick={() => {
          setValor(item.price.toFixed(2).replace(".", ","));
          setEditando(true);
        }}
        title="Clique para editar o preço"
      >
        {formatarPreco(item.price)}
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1">
      <span className="text-xs text-[var(--cb-faint)]">R$</span>
      <input
        autoFocus
        inputMode="decimal"
        value={valor}
        disabled={pendente}
        onChange={(e) => setValor(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") salvar();
          if (e.key === "Escape") setEditando(false);
        }}
        onBlur={() => !pendente && salvar()}
        className="campo num w-24 py-1 text-right"
        aria-label={`Novo preço de ${item.name}`}
      />
    </span>
  );
}
