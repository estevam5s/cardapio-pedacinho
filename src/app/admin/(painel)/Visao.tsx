"use client";

import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, Clock, Download, Plus } from "lucide-react";
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { BotaoReativar } from "./BotaoReativar";
import {
  BACK,
  Count,
  Delta,
  EXPO,
  IN_OUT,
  InfoDot,
  Land,
  RiseTitle,
  Segmented,
  fillY,
  fmtBRL,
  fmtInt,
  fmtPct,
  useSize,
} from "@/components/admin/ui";
import { useToast } from "@/components/admin/Toast";

type Status = "ativo" | "esgotado" | "oculto";
export type DadosVisao = {
  nome: string;
  secoes: { id: number; title: string; slug: string; visible: boolean; fotos: number }[];
  itens: { id: number; name: string; price: number; status: Status; featured: boolean; foto: boolean; descricao: boolean; section_id: number; group_id: number; grupo: string }[];
  precos: { item_id: number; name: string; antes: number; depois: number; changed_at: string; changed_by: string; reason: string | null }[];
  atividade: { id: number; actor: string; summary: string; created_at: string; entity: string; entity_id: string | null }[];
  calor: number[][];
  serie: { dia: string; n: number }[];
};

const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const PERIODOS = ["Até 11h", "11h às 15h", "15h às 19h", "Depois das 19h"];
const PERIODOS_CURTO = ["<11h", "11–15h", "15–19h", ">19h"];
const FAIXAS = [25, 50, 100, 150, 200, Infinity];
const NOMES_FAIXA = ["até R$ 25", "R$ 25–50", "R$ 50–100", "R$ 100–150", "R$ 150–200", "acima de R$ 200"];

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function Visao({ dados }: { dados: DadosVisao }) {
  const toast = useToast();
  const [escopo, setEscopo] = useState<string>("tudo");
  const [exportado, setExportado] = useState(false);

  const opcoes = [{ id: "tudo", label: "Tudo" }, ...dados.secoes.map((s) => ({ id: String(s.id), label: s.title }))];
  const itens = useMemo(
    () => (escopo === "tudo" ? dados.itens : dados.itens.filter((i) => String(i.section_id) === escopo)),
    [escopo, dados.itens],
  );
  const visiveis = itens.filter((i) => i.status !== "oculto");
  const ativos = itens.filter((i) => i.status === "ativo");
  const media = visiveis.length ? visiveis.reduce((a, i) => a + i.price, 0) / visiveis.length : 0;
  const disponibilidade = visiveis.length ? ativos.length / visiveis.length : 1;
  const faixas = FAIXAS.map((lim, k) => visiveis.filter((i) => i.price < lim && (k === 0 || i.price >= FAIXAS[k - 1])).length);

  // agrupamento para mini barras e rosca: por seção (tudo) ou por grupo (uma seção)
  const partes = useMemo(() => {
    if (escopo === "tudo") return dados.secoes.map((s) => ({ label: s.title, value: dados.itens.filter((i) => i.section_id === s.id && i.status !== "oculto").length }));
    const mapa = new Map<string, number>();
    for (const i of visiveis) mapa.set(i.grupo, (mapa.get(i.grupo) ?? 0) + 1);
    return [...mapa].map(([label, value]) => ({ label, value }));
  }, [escopo, dados, visiveis]);

  // atividade: últimos 7 dias vs 7 anteriores
  const ult7 = dados.serie.slice(7).reduce((a, d) => a + d.n, 0);
  const ant7 = dados.serie.slice(0, 7).reduce((a, d) => a + d.n, 0);

  // saúde do cardápio: componentes reais e acionáveis
  const secoesAlvo = escopo === "tudo" ? dados.secoes : dados.secoes.filter((s) => String(s.id) === escopo);
  const comFotos = secoesAlvo.filter((s) => s.fotos >= 4).length / Math.max(1, secoesAlvo.length);
  const destaques = itens.filter((i) => i.featured && i.status !== "oculto").length;
  const metaDestaques = escopo === "tudo" ? 3 : 1;
  const pontos = {
    disponibilidade: 45 * disponibilidade,
    fotos: 25 * comFotos,
    destaques: 15 * Math.min(1, destaques / metaDestaques),
    visivel: 15 * (itens.length ? visiveis.length / itens.length : 1),
  };
  const score = Math.round(pontos.disponibilidade + pontos.fotos + pontos.destaques + pontos.visivel);
  const dica =
    disponibilidade < 1
      ? ["Há itens esgotados", `${visiveis.length - ativos.length} item(ns) aparecem riscados. Reative quando voltar ao estoque.`]
      : destaques < metaDestaques
        ? ["Escolha os destaques da casa", `Marque ${metaDestaques - destaques} item(ns) como destaque para chegar a 100.`]
        : comFotos < 1
          ? ["Complete as faixas de fotos", "Cada seção fica melhor com 4 fotos na faixa amarela."]
          : ["Cardápio em ótima forma", "Tudo disponível, com fotos e destaques definidos."];

  function exportar() {
    const linhas: (string | number)[][] = [
      ["Pedacinho do Céu", `Visão geral (${opcoes.find((o) => o.id === escopo)?.label})`, new Date().toLocaleString("pt-BR")],
      [],
      ["Indicador", "Valor"],
      ["Itens no ar", visiveis.length],
      ["Itens esgotados", visiveis.length - ativos.length],
      ["Itens ocultos", itens.length - visiveis.length],
      ["Preço médio", media.toFixed(2).replace(".", ",")],
      ["Saúde do cardápio", score],
      [],
      ["Faixa de preço", "Itens"],
      ...NOMES_FAIXA.map((n, k) => [n, faixas[k]]),
      [],
      ["Item", "Grupo", "Preço", "Status"],
      ...itens.map((i) => [i.name, i.grupo, i.price.toFixed(2).replace(".", ","), i.status]),
    ];
    const csv = "﻿" + linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `visao-geral-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportado(true);
    setTimeout(() => setExportado(false), 1600);
    toast("ok", "Planilha da visão geral baixada.");
  }

  const hora = new Date().getHours();
  const saudacao = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";

  return (
    <div className="flex flex-col gap-4">
      <div className="mb-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <RiseTitle text={`${saudacao}, ${dados.nome}`} />
          <motion.p className="cb-muted mt-2 flex items-center gap-1.5 text-[13.5px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
            <Clock size={15} aria-hidden="true" /> Dados do cardápio que está no ar agora
          </motion.p>
        </div>
      </div>

      <motion.div className="flex flex-wrap items-center justify-between gap-2.5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.15 }}>
        <div className="cb-noscroll max-w-full overflow-x-auto max-sm:w-full">
          <Segmented label="Parte do cardápio" items={opcoes} value={escopo} onChange={setEscopo} />
        </div>
        <div className="flex gap-2 max-sm:w-full">
          <Link href="/admin/itens" className="cb-btn max-sm:flex-1">Ver itens</Link>
          <button type="button" className="cb-btn max-sm:flex-1" onClick={exportar}>
            <motion.span key={String(exportado)} initial={{ scale: 0.72 }} animate={{ scale: 1 }} transition={{ duration: 0.55, ease: BACK }} className="inline-flex">
              {exportado ? <Check size={16} aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
            </motion.span>
            Exportar
          </button>
          <Link href="/admin/itens/novo" className="cb-btn cb-btn-ink max-sm:flex-1">
            <Plus size={16} aria-hidden="true" /> Novo item
          </Link>
        </div>
      </motion.div>

      <div className="@container">
        <div className="grid grid-cols-12 gap-4 max-sm:gap-3">
          <section aria-label="Indicadores" className="col-span-12 grid grid-cols-2 gap-4 max-sm:gap-2.5 @[760px]:grid-cols-4">
            <KpiTile i={0} tom="sky" rotulo="Itens no ar" dica="Itens visíveis no site (no cardápio ou esgotados)." valor={visiveis.length} formato={fmtInt} rodape={`de ${itens.length} cadastrados`} mais="Ver itens" href="/admin/itens">
              <MiniBars valores={partes.map((p) => p.value).slice(0, 5)} atraso={0.45} />
            </KpiTile>
            <KpiTile i={1} tom="mint" rotulo="Preço médio" dica="Média dos itens visíveis no site." valor={media} formato={fmtBRL} rodape={visiveis.length ? `${fmtBRL(Math.min(...visiveis.map((i) => i.price)))} a ${fmtBRL(Math.max(...visiveis.map((i) => i.price)))}` : "sem itens"} mais="Reajustar preços" href="/admin/precos">
              <Equaliser valores={faixas.map((f) => f / Math.max(1, ...faixas))} atraso={0.45} />
            </KpiTile>
            <KpiTile i={2} tom="lemon" rotulo="Disponibilidade" dica="Parte dos itens visíveis que não está esgotada." valor={disponibilidade} formato={(n) => fmtPct(n)} rodape={`${visiveis.length - ativos.length} esgotado(s)`} mais="Ver esgotados" href="/admin/itens?status=esgotado">
              <MiniRing parte={disponibilidade} atraso={0.45} />
            </KpiTile>
            <KpiTile
              i={3}
              tom="coral"
              rotulo="Alterações (7 dias)"
              dica="Ações feitas no painel nos últimos 7 dias, comparadas aos 7 anteriores."
              valor={ult7}
              formato={fmtInt}
              delta={ant7 ? (ult7 - ant7) / ant7 : ult7 ? 1 : 0}
              rodape="vs 7 dias antes"
              mais="Ver histórico"
              href="/admin/historico"
            >
              <Spark valores={dados.serie.map((d) => d.n)} atraso={0.45} />
            </KpiTile>
          </section>

          <Land i={1} className="cb-ocean col-span-12 flex flex-col p-5 max-sm:p-4 @[700px]:grid @[700px]:grid-cols-2 @[700px]:items-center @[700px]:gap-x-6 @[1100px]:col-span-4 @[1100px]:flex" label="Saúde do cardápio">
            <header className="mb-3.5 flex min-h-8 items-center @[700px]:col-span-2">
              <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
                Saúde do cardápio <InfoDot text="Nota de 0 a 100: disponibilidade (45), faixas de fotos completas (25), destaques definidos (15) e itens visíveis (15)." />
              </h2>
            </header>
            <Gauge score={score} />
            <div className="flex flex-col @[1100px]:contents">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={dica[0]} className="mt-4 grid gap-1" aria-live="polite" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.2 } }} transition={{ duration: 0.5, ease: BACK }}>
                  <h3 className="text-sm font-semibold">{dica[0]}</h3>
                  <p className="cb-muted text-[12.5px]">{dica[1]}</p>
                </motion.div>
              </AnimatePresence>
              <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-[12px]">
                {[
                  ["Estoque", pontos.disponibilidade, 45],
                  ["Fotos", pontos.fotos, 25],
                  ["Destaques", pontos.destaques, 15],
                  ["Visíveis", pontos.visivel, 15],
                ].map(([n, v, m]) => (
                  <li key={n as string} className="flex justify-between">
                    <span className="cb-muted">{n}</span>
                    <b className="font-semibold">
                      {Math.round(v as number)}/{m}
                    </b>
                  </li>
                ))}
              </ul>
              <Link href="/admin/itens" className="mt-auto inline-flex items-center gap-1.5 self-start pt-3.5 text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current">
                Melhorar a nota <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </Land>

          <Land i={2} className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-8" label="Preços">
            <GraficoPrecos key={escopo} itens={visiveis} tudo={escopo === "tudo"} />
          </Land>

          <Land i={3} className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-7" label="Atividade no painel">
            <Calor calor={dados.calor} />
          </Land>

          <Land i={4} className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-5" label="Composição">
            <Rosca key={escopo} titulo={escopo === "tudo" ? "Itens por seção" : "Itens por grupo"} partes={partes} />
          </Land>

          <Land i={5} className="cb-pane col-span-12 p-5 @[900px]:col-span-4" label="Esgotados agora">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">Esgotados agora</h2>
              <Link href="/admin/itens?status=esgotado" className="text-[12.5px] font-semibold text-[var(--cb-primary-ink)] hover:underline">ver todos</Link>
            </div>
            {dados.itens.filter((i) => i.status === "esgotado").length === 0 ? (
              <Vazio texto="Nenhum item esgotado. Tudo disponível." />
            ) : (
              <ul className="divide-y divide-[var(--cb-line)]">
                {dados.itens
                  .filter((i) => i.status === "esgotado")
                  .slice(0, 8)
                  .map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-2 py-2 text-[13.5px]">
                      <Link href={`/admin/itens/${e.id}`} className="truncate hover:underline">{e.name}</Link>
                      <BotaoReativar id={e.id} />
                    </li>
                  ))}
              </ul>
            )}
          </Land>

          <Land i={6} className="cb-pane col-span-12 p-5 @[900px]:col-span-4" label="Mudanças de preço">
            <h2 className="mb-3 text-[15px] font-semibold">Últimas mudanças de preço</h2>
            {dados.precos.length === 0 ? (
              <Vazio texto="Nenhum preço foi alterado pelo painel ainda." />
            ) : (
              <ul className="divide-y divide-[var(--cb-line)]">
                {dados.precos.map((p, i) => {
                  const subiu = p.depois > p.antes;
                  return (
                    <li key={i} className="py-2 text-[13.5px]">
                      <div className="flex items-center justify-between gap-2">
                        <Link href={`/admin/itens/${p.item_id}`} className="truncate hover:underline">{p.name}</Link>
                        <span className={`flex shrink-0 items-center gap-0.5 text-xs font-bold ${subiu ? "text-[var(--cb-down)]" : "text-[var(--cb-up)]"}`}>
                          {subiu ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                          {fmtBRL(p.depois)}
                        </span>
                      </div>
                      <p className="cb-faint text-xs">antes {fmtBRL(p.antes)} · {dataHora(p.changed_at)}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Land>

          <Land i={7} className="cb-pane col-span-12 p-5 @[900px]:col-span-4" label="Atividade recente">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">Atividade recente</h2>
              <Link href="/admin/historico" className="text-[12.5px] font-semibold text-[var(--cb-primary-ink)] hover:underline">histórico</Link>
            </div>
            <ol className="relative ml-1.5 border-l border-dashed border-[var(--cb-line-2)]">
              {dados.atividade.map((a, i) => (
                <motion.li key={a.id} className="relative pb-3 pl-4 last:pb-0" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6 + i * 0.05 }}>
                  <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-[var(--cb-primary)] shadow-[0_0_0_3px_var(--cb-float)]" />
                  <p className="text-[13px] leading-snug">{a.summary}</p>
                  <p className="cb-faint text-xs">{a.actor === "sistema" ? "sistema" : a.actor.split("@")[0]} · {dataHora(a.created_at)}</p>
                </motion.li>
              ))}
            </ol>
          </Land>
        </div>
      </div>
    </div>
  );
}

function Vazio({ texto }: { texto: string }) {
  return (
    <div className="cb-well grid place-items-center rounded-2xl px-4 py-8 text-center">
      <Check size={20} className="cb-faint mb-1.5" aria-hidden="true" />
      <p className="cb-muted text-[13px]">{texto}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cartões de indicador                                                */
/* ------------------------------------------------------------------ */

function KpiTile({
  i,
  tom,
  rotulo,
  dica,
  valor,
  formato,
  delta,
  rodape,
  mais,
  href,
  children,
}: {
  i: number;
  tom: "sky" | "mint" | "lemon" | "coral";
  rotulo: string;
  dica: string;
  valor: number;
  formato: (n: number) => string;
  delta?: number;
  rodape: string;
  mais: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <motion.article
      className={`cb-tile cb-${tom} grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:gap-2 max-sm:p-3.5`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: BACK, delay: 0.27 + i * 0.08 }}
      whileHover={{ y: -3, transition: { duration: 0.45, ease: BACK } }}
    >
      <h2 className="cb-muted flex items-center gap-1.5 text-[12.5px] font-semibold">
        {rotulo} <InfoDot text={dica} />
      </h2>
      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-2">
          <p className="whitespace-nowrap text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[21px]">
            <Count value={valor} format={formato} duration={1.3} delay={0.45} />
          </p>
          <p className="cb-faint flex flex-wrap items-center gap-1.5 text-[12.5px]">
            {delta !== undefined && <Delta v={delta} />}
            <span className="max-sm:hidden">{rodape}</span>
          </p>
        </div>
        <div className="flex h-11 w-[84px] flex-none items-end justify-end max-sm:hidden" aria-hidden="true">
          {children}
        </div>
      </div>
      <Link
        href={href}
        className="cb-muted inline-flex w-full items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current max-sm:text-xs"
      >
        {mais}
      </Link>
    </motion.article>
  );
}

function MiniBars({ valores, atraso }: { valores: number[]; atraso: number }) {
  const max = Math.max(1, ...valores);
  return (
    <span className="flex h-[42px] items-stretch gap-[5px]">
      {valores.map((v, i) => (
        <span key={i} className="cb-well relative w-[13px] overflow-hidden rounded-[5px]">
          <motion.span
            className="absolute inset-0 rounded-[5px]"
            style={{ background: i === valores.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)" }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(v * 0.92, max)}%` }}
            transition={{ duration: 1, ease: EXPO, delay: atraso + i * 0.08 }}
          />
        </span>
      ))}
    </span>
  );
}

function Spark({ valores, atraso }: { valores: number[]; atraso: number }) {
  const id = useId().replace(/:/g, "");
  const pts = valores.slice(-8);
  const hi = Math.max(1, ...pts);
  const xy = pts.map((v, i) => [4 + i * (76 / Math.max(1, pts.length - 1)), 34 - (v / hi) * 28] as const);
  const linha = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const fim = xy[xy.length - 1] ?? [80, 34];
  return (
    <svg viewBox="0 0 84 40" className="h-10 w-[84px] overflow-visible">
      <defs>
        <linearGradient id={`${id}g`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--cb-c1)", stopOpacity: 0.28 }} />
          <stop offset="1" style={{ stopColor: "var(--cb-c1)", stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      <motion.path d={`${linha} L80 40 L4 40 Z`} fill={`url(#${id}g)`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: atraso + 0.6 }} />
      <motion.path d={linha} fill="none" stroke="var(--cb-c1)" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.3, ease: IN_OUT, delay: atraso }} />
      <motion.circle cx={fim[0]} cy={fim[1]} r={3.2} fill="var(--cb-surface)" stroke="var(--cb-c1)" strokeWidth={2.2} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.5, ease: BACK, delay: atraso + 1.15 }} />
    </svg>
  );
}

function MiniRing({ parte, atraso }: { parte: number; atraso: number }) {
  return (
    <span className="relative h-[46px] w-[46px]">
      <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90">
        <circle cx="22" cy="22" r="17" fill="none" strokeWidth={5} stroke="var(--cb-well)" />
        <motion.circle cx="22" cy="22" r="17" fill="none" strokeWidth={5} stroke="var(--cb-c3)" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: parte }} transition={{ duration: 1.4, ease: IN_OUT, delay: atraso }} />
      </svg>
    </span>
  );
}

function Equaliser({ valores, atraso }: { valores: number[]; atraso: number }) {
  return (
    <span className="flex h-[42px] items-stretch gap-[3px]">
      {valores.map((v, i) => (
        <span key={i} className="cb-well relative w-[7px] overflow-hidden rounded-[3px]">
          <motion.span
            className="absolute inset-0 rounded-[3px]"
            style={{ background: v === Math.max(...valores) ? "var(--cb-primary)" : "var(--cb-c2)" }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(v, 1)}%` }}
            transition={{ duration: 0.9, ease: EXPO, delay: atraso + i * 0.05 }}
          />
        </span>
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Medidor                                                             */
/* ------------------------------------------------------------------ */

const TICKS = 31;
const ARCO = "M30 125 A90 90 0 0 1 210 125";
const LINHAS_TICK = Array.from({ length: TICKS }, (_, i) => {
  const a = Math.PI - (i / (TICKS - 1)) * Math.PI;
  const r1 = 104;
  const r2 = i % 5 === 0 ? 113 : 109;
  return { x1: 120 + r1 * Math.cos(a), y1: 125 - r1 * Math.sin(a), x2: 120 + r2 * Math.cos(a), y2: 125 - r2 * Math.sin(a) };
});

/** Um único valor animado move o arco, o botão, os traços e o número. */
function Gauge({ score }: { score: number }) {
  const id = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const v = useMotionValue(0);
  const primeiro = useRef(true);
  useEffect(() => {
    if (reduce) {
      v.set(score);
      return;
    }
    const c = animate(v, score, { duration: 1.7, delay: primeiro.current ? 0.45 : 0, ease: IN_OUT });
    primeiro.current = false;
    return () => c.stop();
  }, [score, reduce, v]);
  const len = useTransform(v, (x) => x / 100);
  const kx = useTransform(v, (x) => 120 + 90 * Math.cos(Math.PI - (x / 100) * Math.PI));
  const ky = useTransform(v, (x) => 125 - 90 * Math.sin(Math.PI - (x / 100) * Math.PI));
  const txt = useTransform(v, (x) => String(Math.round(x)));
  const [aceso, setAceso] = useState(-1);
  useMotionValueEvent(v, "change", (x) => {
    const n = x > 0.5 ? Math.round((x / 100) * (TICKS - 1)) : -1;
    setAceso((p) => (p === n ? p : n));
  });
  return (
    <div className="relative mx-auto mt-0.5 w-full max-w-[290px]">
      <svg viewBox="0 0 240 136" className="block h-auto w-full overflow-visible" role="img" aria-label={`Nota ${score} de 100`}>
        <defs>
          <linearGradient id={`${id}g`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" style={{ stopColor: "var(--cb-c2)" }} />
            <stop offset=".55" style={{ stopColor: "var(--cb-c1)" }} />
            <stop offset="1" style={{ stopColor: "var(--cb-c4)" }} />
          </linearGradient>
        </defs>
        {LINHAS_TICK.map((t, i) => (
          <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke="var(--cb-primary)" strokeWidth={2} strokeLinecap="round" style={{ opacity: i <= aceso ? 0.85 : 0.14, transition: "opacity .25s" }} />
        ))}
        <path d={ARCO} fill="none" stroke="var(--cb-well)" strokeWidth={16} strokeLinecap="round" />
        <motion.path d={ARCO} fill="none" stroke={`url(#${id}g)`} strokeWidth={16} strokeLinecap="round" style={{ pathLength: len }} />
        <motion.circle r={10} cx={kx} cy={ky} fill="var(--cb-surface)" stroke="var(--cb-primary)" strokeWidth={3} />
        <motion.circle r={4} cx={kx} cy={ky} fill="var(--cb-primary)" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 grid justify-items-center gap-0.5">
        <motion.b className="text-[34px] font-semibold leading-none tracking-[-0.035em]">{txt}</motion.b>
        <small className="cb-faint text-xs">de 100 pontos</small>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Gráfico de preços com lente deslizante                              */
/* ------------------------------------------------------------------ */

function GraficoPrecos({ itens, tudo }: { itens: DadosVisao["itens"]; tudo: boolean }) {
  const [ordem, setOrdem] = useState<"menu" | "preco">(tudo ? "preco" : "menu");
  const lista = useMemo(() => {
    const base = ordem === "preco" ? [...itens].sort((a, b) => b.price - a.price) : itens;
    return base.slice(0, 24);
  }, [itens, ordem]);
  const n = Math.max(1, lista.length);
  const [fixo, setFixo] = useState(0);
  const [mostrado, setMostrado] = useState(0);
  const [entrou, setEntrou] = useState(false);
  const [plotRef, plot] = useSize<HTMLDivElement>();
  const colsRef = useRef<HTMLDivElement>(null);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const reduce = useReducedMotion();
  useEffect(() => {
    const t = window.setTimeout(() => setEntrou(true), reduce ? 0 : 1500);
    return () => window.clearTimeout(t);
  }, [reduce]);

  const maxBruto = Math.max(1, ...lista.map((i) => i.price));
  const passo = maxBruto > 200 ? 100 : maxBruto > 100 ? 50 : maxBruto > 40 ? 20 : 10;
  const max = Math.ceil(maxBruto / passo) * passo;
  const media = lista.length ? lista.reduce((a, i) => a + i.price, 0) / lista.length : 0;
  const atual = lista[Math.min(mostrado, n - 1)];
  const v = atual?.price ?? 0;
  const H = plot.h || 238;
  const topoBarra = (H * fillY(v, max)) / 100;
  const tipY = Math.max(-10, topoBarra - 96 - 14);
  const perto = (x: number) => {
    const box = colsRef.current?.getBoundingClientRect();
    if (!box || !box.width) return mostrado;
    return Math.max(0, Math.min(n - 1, Math.floor(((x - box.left) / box.width) * n)));
  };
  const onKey = (i: number) => (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const k = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (k < 0 || k > n - 1) return;
    e.preventDefault();
    setFixo(k);
    setMostrado(k);
    btns.current[k]?.focus();
  };
  const desliza = entrou ? { duration: 0.55, ease: EXPO } : { duration: 0.7, ease: EXPO, delay: 1.5 };

  if (lista.length === 0) return <Vazio texto="Nenhum item visível nesta parte do cardápio." />;

  return (
    <>
      <header className="mb-3.5 flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
          Preços {tudo ? "mais altos" : "da seção"} <InfoDot text="Passe o mouse ou use as setas do teclado para ler cada item. A linha tracejada é a média." />
        </h2>
        <span className="cb-faint text-[12.5px] max-sm:order-3 max-sm:w-full">
          {lista.length} itens · média {fmtBRL(media)}
        </span>
        <div className="ml-auto">
          <Segmented small label="Ordenar" items={[{ id: "menu", label: "Ordem do cardápio" }, { id: "preco", label: "Maior preço" }]} value={ordem} onChange={(o) => { setOrdem(o as "menu" | "preco"); setFixo(0); setMostrado(0); }} />
        </div>
      </header>
      <div className="relative pb-7">
        <div ref={plotRef} className="relative h-[238px] max-sm:h-[210px]">
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="relative h-0 pl-12 max-sm:pl-10">
                <motion.i className="block origin-left border-t border-dashed border-[var(--cb-line-2)]" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.1, ease: EXPO, delay: 0.55 + i * 0.06 }} />
                <span className="cb-faint absolute -top-2 left-0 w-10 text-right text-[11px] max-sm:w-8">
                  <Count value={max * (1 - i / 4)} format={(x) => `R$${Math.round(x)}`} duration={0.9} />
                </span>
              </div>
            ))}
          </div>
          <motion.div
            className="pointer-events-none absolute left-12 right-0 top-0 z-[2] h-0 border-t-[1.5px] border-dashed border-[var(--cb-c4)] max-sm:left-10"
            initial={{ opacity: 0, y: H }}
            animate={{ opacity: 1, y: H * (1 - media / max) }}
            transition={{ duration: 1, ease: EXPO, delay: entrou ? 0.15 : 1.3 }}
            aria-hidden="true"
          >
            <span className="absolute -top-[21px] right-0 rounded-md bg-[var(--cb-sea-soft)] px-[7px] py-px text-[11px] font-semibold text-[var(--cb-sea)]">média {fmtBRL(media)}</span>
          </motion.div>
          <div
            ref={colsRef}
            role="group"
            aria-label="Preço de cada item. Use as setas para ler."
            className="absolute inset-y-0 left-12 right-0 grid max-sm:left-10"
            style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
            onPointerMove={(e) => {
              if (e.pointerType === "mouse") {
                const i = perto(e.clientX);
                if (i !== mostrado) setMostrado(i);
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") setMostrado(fixo);
            }}
            onClick={(e) => {
              const i = perto(e.clientX);
              setFixo(i);
              setMostrado(i);
            }}
          >
            <motion.div
              className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex justify-center"
              style={{ width: `calc(100% / ${n})` }}
              initial={{ x: "0%", opacity: 0 }}
              animate={{ x: `${mostrado * 100}%`, opacity: 1 }}
              transition={{ x: desliza, opacity: { duration: 0.3, delay: entrou ? 0 : 1.4 } }}
              aria-hidden="true"
            >
              <span className="relative h-full w-[min(26px,70%)] overflow-hidden rounded-full">
                <motion.span
                  className="cb-lens absolute inset-0 rounded-full"
                  initial={{ y: "100%" }}
                  animate={{ y: `${fillY(v, max)}%` }}
                  transition={entrou ? { duration: 0.6, ease: EXPO } : { duration: 0.8, ease: EXPO, delay: 1.5 }}
                >
                  <span className="absolute left-1/2 top-[6px] -ml-[4px] h-2 w-2 rounded-full bg-white shadow-[0_0_0_3px_rgba(255,255,255,.3)]" />
                </motion.span>
              </span>
            </motion.div>
            {lista.map((it, i) => (
              <button
                key={it.id}
                ref={(el) => {
                  btns.current[i] = el;
                }}
                type="button"
                tabIndex={i === fixo ? 0 : -1}
                aria-label={`${it.name}: ${fmtBRL(it.price)}`}
                onFocus={() => setMostrado(i)}
                onBlur={() => setMostrado(fixo)}
                onKeyDown={onKey(i)}
                className="relative flex h-full justify-center rounded-[10px] focus-visible:outline-offset-[-2px]"
              >
                <span className="relative h-full w-[min(26px,70%)] overflow-hidden rounded-full">
                  <motion.span
                    className={`absolute inset-0 rounded-full ${it.status === "esgotado" ? "opacity-50" : ""} cb-hatch`}
                    initial={{ y: "100%" }}
                    animate={{ y: `${fillY(it.price, max)}%` }}
                    transition={{ duration: entrou ? 0.77 : 1.1, ease: EXPO, delay: (entrou ? 0.05 : 0.55) + i * (entrou ? 0.02 : 0.03) }}
                  />
                </span>
                <motion.span
                  className={`absolute -bottom-[25px] text-[10.5px] transition-colors ${i === mostrado ? "font-bold" : "cb-faint"}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: n > 16 && i % 2 && i !== mostrado ? 0 : 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.5 + i * 0.02 }}
                >
                  {i + 1}
                </motion.span>
              </button>
            ))}
            <motion.div
              className="pointer-events-none absolute left-0 top-0 z-[3]"
              style={{ width: `calc(100% / ${n})` }}
              initial={{ x: "0%", y: tipY, opacity: 0, scale: 0.9 }}
              animate={{ x: `${mostrado * 100}%`, y: tipY, opacity: 1, scale: 1 }}
              transition={{ x: desliza, y: desliza, opacity: { duration: 0.4, delay: entrou ? 0 : 1.95 }, scale: { duration: 0.5, ease: BACK, delay: entrou ? 0 : 1.95 } }}
              aria-hidden="true"
            >
              <motion.div className="cb-tip absolute left-1/2 top-0 w-[200px] rounded-xl px-3 py-2.5 text-xs" initial={false} animate={{ x: `-${10 + (mostrado / Math.max(1, n - 1)) * 80}%` }} transition={desliza}>
                <p className="mb-[7px] truncate font-semibold">{atual?.name}</p>
                <dl className="m-0 grid gap-1">
                  <div className="flex justify-between gap-[18px]">
                    <dt className="opacity-70">Preço</dt>
                    <dd className="m-0 font-semibold">
                      <Count value={v} format={fmtBRL} duration={0.6} />
                    </dd>
                  </div>
                  <div className="flex justify-between gap-[18px]">
                    <dt className="opacity-70">vs média</dt>
                    <dd className={`m-0 font-semibold ${v >= media ? "is-up" : "is-down"}`}>
                      {media ? `${v >= media ? "+" : "−"}${Math.abs(((v - media) / media) * 100).toFixed(0)}%` : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-[18px]">
                    <dt className="opacity-70">Grupo</dt>
                    <dd className="m-0 truncate font-semibold">{atual?.grupo}</dd>
                  </div>
                </dl>
              </motion.div>
            </motion.div>
          </div>
        </div>
        <p className="sr-only" aria-live="polite">
          {atual?.name}: {fmtBRL(v)}
        </p>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Mapa de calor                                                       */
/* ------------------------------------------------------------------ */

function Calor({ calor }: { calor: number[][] }) {
  const max = Math.max(1, ...calor.flat());
  const total = calor.flat().reduce((a, b) => a + b, 0);
  const nivel = (v: number) => (v <= 0 ? 0 : Math.max(1, Math.ceil((v / max) * 4)));
  const [quente, setQuente] = useState<{ r: number; c: number; x: number; y: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const mostrar = (r: number, c: number, el: HTMLElement) => {
    const card = cardRef.current?.getBoundingClientRect();
    const rc = el.getBoundingClientRect();
    if (!card) return;
    setQuente({ r, c, x: rc.left - card.left + rc.width / 2, y: rc.top - card.top });
  };
  const pico = calor.flatMap((row, r) => row.map((v, c) => ({ v, r, c }))).sort((a, b) => b.v - a.v)[0];
  return (
    <div ref={cardRef} className="relative">
      <header className="mb-3.5 flex min-h-8 flex-wrap items-center gap-2.5">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
          Atividade no painel <InfoDot text="Quando a equipe mexe no cardápio, nas últimas 4 semanas (horário de Brasília)." />
        </h2>
        <span className="cb-faint text-[12.5px]">{total} ações em 4 semanas</span>
        <div className="cb-faint ml-auto flex items-center gap-1 text-[11px]" aria-hidden="true">
          <span className="mx-[3px]">0</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <i key={l} className="h-3.5 w-3.5 rounded" style={{ background: `var(--cb-heat-${l})` }} />
          ))}
          <span className="mx-[3px]">{max}</span>
        </div>
      </header>
      <div
        className="grid grid-cols-[104px_repeat(7,minmax(0,1fr))] items-center gap-[7px] max-md:grid-cols-[50px_repeat(7,minmax(0,1fr))] max-md:gap-[5px]"
        role="img"
        aria-label={pico && pico.v ? `Mais movimento: ${DIAS[pico.c]}, ${PERIODOS[pico.r]}, com ${pico.v} ações.` : "Sem atividade no período."}
        onPointerLeave={() => setQuente(null)}
      >
        <span />
        {DIAS.map((d) => (
          <span key={d} className="cb-faint text-center text-[11px]">{d}</span>
        ))}
        {calor.map((row, r) => (
          <div key={r} className="contents">
            <span className="cb-faint whitespace-nowrap text-[11px]">
              <span className="max-md:hidden">{PERIODOS[r]}</span>
              <span className="md:hidden">{PERIODOS_CURTO[r]}</span>
            </span>
            {row.map((v, c) => (
              <span key={c} className="h-8 max-md:h-[26px]" onPointerEnter={(e) => mostrar(r, c, e.currentTarget)}>
                <motion.i
                  className="block h-full rounded-[10px] max-md:rounded-[7px]"
                  style={{
                    background: `var(--cb-heat-${nivel(v)})`,
                    boxShadow: quente && quente.r === r && quente.c === c ? "0 0 0 2px var(--cb-surface), 0 0 0 3.5px var(--cb-primary)" : undefined,
                    transition: "background-color .35s, box-shadow .2s",
                  }}
                  initial={{ scale: 0.3, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.7, ease: BACK, delay: 0.6 + (r * 7 + c) * 0.027 }}
                />
              </span>
            ))}
          </div>
        ))}
      </div>
      <AnimatePresence>
        {quente && (
          <motion.div
            className="cb-tip pointer-events-none absolute left-0 top-0 z-[3] grid gap-px whitespace-nowrap rounded-[10px] px-[11px] py-[7px] text-xs"
            initial={{ opacity: 0, scale: 0.94, x: quente.x, y: quente.y - 52 }}
            animate={{ opacity: 1, scale: 1, x: quente.x, y: quente.y - 52 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ x: { duration: 0.35, ease: BACK }, y: { duration: 0.35, ease: BACK }, default: { duration: 0.25, ease: BACK } }}
            style={{ translateX: "-50%" }}
            aria-hidden="true"
          >
            <b className="font-semibold">{calor[quente.r]?.[quente.c] ?? 0} ações</b>
            <span className="opacity-70">
              {DIAS[quente.c]}, {PERIODOS[quente.r].toLowerCase()}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Rosca                                                               */
/* ------------------------------------------------------------------ */

const GAP = 1.4;
function Rosca({ titulo, partes }: { titulo: string; partes: { label: string; value: number }[] }) {
  const total = Math.max(1, partes.reduce((a, p) => a + p.value, 0));
  const [foco, setFoco] = useState(-1);
  const segs = partes.map((p, i) => ({
    start: partes.slice(0, i).reduce((a, x) => a + (x.value / total) * 100, 0),
    len: (p.value / total) * 100,
  }));
  const maior = partes.reduce((b, p, j) => (p.value > (partes[b]?.value ?? 0) ? j : b), 0);
  const k = foco < 0 ? maior : foco;
  const p = partes[k];
  return (
    <>
      <header className="mb-3.5 flex min-h-8 items-center">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
          {titulo} <InfoDot text="Itens visíveis no site. Passe o mouse para destacar." />
        </h2>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)_168px] items-center gap-[18px] max-sm:grid-cols-1">
        <div className="min-w-0">
          <p className="text-[26px] font-semibold leading-[1.1] tracking-[-0.025em]">
            <Count value={total} format={fmtInt} duration={1.3} delay={0.8} />
          </p>
          <p className="cb-faint mt-1 text-[12.5px]">itens no ar</p>
          <ul className="m-0 mt-3 grid list-none gap-0.5 p-0">
            {partes.map((parte, i) => (
              <li key={parte.label}>
                <button
                  type="button"
                  aria-pressed={foco === i}
                  onPointerEnter={() => setFoco(i)}
                  onPointerLeave={() => setFoco(-1)}
                  onFocus={() => setFoco(i)}
                  onBlur={() => setFoco(-1)}
                  className={`-ml-2 flex w-full items-center gap-[9px] rounded-[9px] px-2 py-1.5 transition-[background-color,opacity] duration-200 hover:bg-[var(--cb-well)] ${foco >= 0 && foco !== i ? "opacity-40" : ""}`}
                >
                  <i className="h-2.5 w-2.5 flex-none rounded-[3px]" style={{ background: `var(--cb-c${(i % 6) + 1})` }} />
                  <span className="cb-muted flex-1 truncate text-left text-[12.5px]">{parte.label}</span>
                  <b className="text-[12.5px] font-semibold">
                    <Count value={parte.value} format={fmtInt} duration={1.1} delay={0.8} />
                  </b>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative aspect-square w-[168px] max-sm:row-start-1 max-sm:w-40 max-sm:justify-self-center">
          <svg viewBox="0 0 160 160" className="block h-full w-full overflow-visible" role="img" aria-label={titulo}>
            <circle cx="80" cy="80" r="62" fill="none" stroke="var(--cb-well)" strokeWidth={20} />
            {segs.map((s, i) => (
              <motion.circle
                key={i}
                cx="80"
                cy="80"
                r="62"
                fill="none"
                strokeWidth={20}
                stroke={`var(--cb-c${(i % 6) + 1})`}
                className="cursor-pointer"
                onPointerEnter={() => setFoco(i)}
                onPointerLeave={() => setFoco(-1)}
                initial={{ pathLength: 0, rotate: -90 }}
                animate={{
                  pathLength: Math.max(0, s.len - GAP) / 100,
                  rotate: -90 + (s.start + GAP / 2) * 3.6,
                  opacity: foco < 0 || foco === i ? 1 : 0.32,
                  scale: foco === i ? 1.06 : 1,
                }}
                transition={{
                  pathLength: { duration: 1.1, ease: IN_OUT, delay: 0.7 + i * 0.15 },
                  rotate: { duration: 1.1, ease: IN_OUT, delay: 0.7 + i * 0.15 },
                  default: { duration: 0.45, ease: BACK },
                }}
                style={{ originX: "50%", originY: "50%" }}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
            <b className="text-[26px] font-semibold leading-[1.1] tracking-[-0.03em]">
              <Count value={p ? (p.value / total) * 100 : 0} format={(x) => `${Math.round(x)}%`} duration={0.6} />
            </b>
            <small className="cb-faint max-w-[90px] truncate text-xs">{p?.label}</small>
          </div>
        </div>
      </div>
    </>
  );
}
