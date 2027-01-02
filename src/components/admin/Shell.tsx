"use client";

import {
  Archive,
  BadgeDollarSign,
  Bell,
  ChevronDown,
  CornerDownLeft,
  ExternalLink,
  FileText,
  History,
  LayoutDashboard,
  LayoutList,
  LogOut,
  Moon,
  MoreHorizontal,
  Rows3,
  Search,
  Sun,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { sair } from "@/app/admin/login/actions";
import { ToastProvider } from "./Toast";
import { BACK, EXPO, Odometer, PillTabs, type PillItem } from "./ui";

export type Tema = "light" | "dark";
export type Paleta = "pedacinho" | "mono" | "ocean" | "sage";

export type Notificacao = { id: number; summary: string; actor: string; created_at: string; entity: string; entity_id: string | null };
export type ItemBusca = { id: number; name: string; secao: string; price: number; status: string };

const PAGINAS: { href: string; rotulo: string; curto: string; icone: LucideIcon; desc: string }[] = [
  { href: "/admin", rotulo: "Visão geral", curto: "Visão geral", icone: LayoutDashboard, desc: "Números e gráficos do cardápio" },
  { href: "/admin/itens", rotulo: "Itens do cardápio", curto: "Itens", icone: LayoutList, desc: "Preços, status, destaques e fotos" },
  { href: "/admin/precos", rotulo: "Reajuste de preços", curto: "Reajuste", icone: BadgeDollarSign, desc: "Aumentar ou reduzir vários preços" },
  { href: "/admin/secoes", rotulo: "Seções e fotos", curto: "Seções", icone: Rows3, desc: "Ordem, grupos e faixas de fotos" },
  { href: "/admin/conteudo", rotulo: "Textos do site", curto: "Textos", icone: FileText, desc: "Abertura, avisos, história, contatos" },
  { href: "/admin/historico", rotulo: "Histórico", curto: "Histórico", icone: History, desc: "Tudo o que foi feito no painel" },
  { href: "/admin/backup", rotulo: "Backup", curto: "Backup", icone: Archive, desc: "Baixar e restaurar o cardápio" },
  { href: "/admin/conta", rotulo: "Minha conta", curto: "Conta", icone: UserRound, desc: "Senha, aparência e acessos" },
];
const ABAS_ESTREITO = 5;

type Aparencia = { tema: Tema; paleta: Paleta; setTema: (t: Tema, origem?: HTMLElement | null) => void; setPaleta: (p: Paleta) => void };
const AparenciaCtx = createContext<Aparencia | null>(null);
export const useAparencia = () => useContext(AparenciaCtx)!;

function useMedia(q: string) {
  const [m, setM] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [q]);
  return m;
}

function assinarVisto(cb: () => void) {
  window.addEventListener("pdc-notif", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("pdc-notif", cb);
    window.removeEventListener("storage", cb);
  };
}

function iniciais(nome: string) {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
}

function tempoRelativo(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

function gravarCookie(nome: string, valor: string) {
  document.cookie = `${nome}=${valor}; path=/admin; max-age=31536000; samesite=lax`;
}

export function Shell({
  admin,
  temaInicial,
  paletaInicial,
  notificacoes,
  itens,
  noAr,
  children,
}: {
  admin: { name: string; email: string };
  temaInicial: Tema;
  paletaInicial: Paleta;
  notificacoes: Notificacao[];
  itens: ItemBusca[];
  noAr: number;
  children: React.ReactNode;
}) {
  const caminho = usePathname();
  const reduce = useReducedMotion();
  const [tema, setTemaState] = useState<Tema>(temaInicial);
  const [paleta, setPaletaState] = useState<Paleta>(paletaInicial);
  const [sino, setSino] = useState(false);
  const [mais, setMais] = useState(false);
  const [maisMobile, setMaisMobile] = useState(false);
  const [busca, setBusca] = useState(false);
  const vistoAte = useSyncExternalStore(
    assinarVisto,
    () => Number(localStorage.getItem("pdc_notif_visto") ?? 0),
    () => Number.MAX_SAFE_INTEGER,
  );
  const largo = useMedia("(min-width: 1440px)");
  const naoLidas = notificacoes.filter((n) => n.id > vistoAte).length;

  const setTema = useCallback(
    (proximo: Tema, origem?: HTMLElement | null) => {
      if (proximo === tema) return;
      gravarCookie("pdc_tema", proximo);
      const trocar = () => flushSync(() => setTemaState(proximo));
      const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
      if (!doc.startViewTransition || reduce || !origem) return trocar();
      const r = origem.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const fim = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      doc
        .startViewTransition(trocar)
        .ready.then(() => {
          document.documentElement.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${fim}px at ${x}px ${y}px)`] },
            { duration: 620, easing: "cubic-bezier(.65,0,.35,1)", pseudoElement: "::view-transition-new(root)" },
          );
        })
        .catch(() => {});
    },
    [tema, reduce],
  );
  const setPaleta = useCallback((p: Paleta) => {
    gravarCookie("pdc_paleta", p);
    setPaletaState(p);
  }, []);

  // ⌘K / Ctrl+K abre a busca
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setBusca((b) => !b);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // fecha sino e menu Mais com Esc ou clique fora
  useEffect(() => {
    if (!sino && !mais) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSino(false);
        setMais(false);
      }
    };
    const onDown = (e: PointerEvent) => {
      const alvo = e.target as HTMLElement;
      if (!alvo.closest("[data-pdc-sino]")) setSino(false);
      if (!alvo.closest("[data-pdc-mais]")) setMais(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [sino, mais]);

  const [caminhoAnterior, setCaminhoAnterior] = useState(caminho);
  if (caminho !== caminhoAnterior) {
    setCaminhoAnterior(caminho);
    setMais(false);
    setMaisMobile(false);
    setSino(false);
  }

  const atual = PAGINAS.find((p) => (p.href === "/admin" ? caminho === "/admin" : caminho.startsWith(p.href)))?.href ?? null;
  const visiveis = largo ? PAGINAS : PAGINAS.slice(0, ABAS_ESTREITO);
  const sobra = largo ? [] : PAGINAS.slice(ABAS_ESTREITO);
  const atualNaSobra = !!atual && sobra.some((p) => p.href === atual);
  const abas: PillItem[] = [
    ...visiveis.map((p) => ({ id: p.href, label: p.curto, href: p.href })),
    ...(sobra.length
      ? [
          {
            id: "mais",
            label: atualNaSobra ? sobra.find((p) => p.href === atual)!.curto : "Mais",
            expanded: mais,
            onClick: () => setMais((m) => !m),
            trail: <ChevronDown size={14} strokeWidth={2.4} aria-hidden="true" className={`-ml-0.5 transition-transform ${mais ? "rotate-180" : ""}`} />,
          },
        ]
      : []),
  ];

  const abrirSino = () => {
    setSino((s) => !s);
    const maior = notificacoes[0]?.id ?? 0;
    // marca como lidas depois de um instante, para o destaque "nova" ainda aparecer
    setTimeout(() => {
      localStorage.setItem("pdc_notif_visto", String(maior));
      window.dispatchEvent(new Event("pdc-notif"));
    }, 1600);
  };

  const aparencia = useMemo(() => ({ tema, paleta, setTema, setPaleta }), [tema, paleta, setTema, setPaleta]);

  const botoesDock: { id: string; rotulo: string; icone: LucideIcon; onClick?: (el: HTMLButtonElement) => void; href?: string; externo?: boolean; classe?: string; atual?: boolean; aberto?: boolean }[] = [
    { id: "busca", rotulo: "Buscar (⌘K)", icone: Search, onClick: () => setBusca(true) },
    { id: "site", rotulo: "Ver cardápio no ar", icone: ExternalLink, href: "/", externo: true, classe: "max-lg:hidden" },
    { id: "mais", rotulo: "Mais páginas", icone: MoreHorizontal, onClick: () => setMaisMobile((o) => !o), classe: "lg:hidden", aberto: maisMobile },
    { id: "sino", rotulo: "Notificações", icone: Bell, onClick: abrirSino, aberto: sino },
    { id: "tema", rotulo: tema === "dark" ? "Tema claro" : "Tema escuro", icone: tema === "dark" ? Sun : Moon, onClick: (el) => setTema(tema === "dark" ? "light" : "dark", el) },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <AparenciaCtx value={aparencia}>
        <ToastProvider>
          <div data-theme={tema} data-palette={paleta} className="cb relative isolate min-h-screen w-full overflow-x-clip lg:h-[100dvh] lg:overflow-hidden">
            <div className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>

            <div className="relative mx-auto flex w-full max-w-[100rem] flex-col lg:h-full">
              {/* dock: pílula escura à esquerda (lg+), barra embaixo no celular */}
              <div className="fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 flex justify-center lg:absolute lg:inset-x-auto lg:bottom-0 lg:left-5 lg:top-0 lg:items-center">
                <motion.nav
                  aria-label="Ferramentas"
                  data-pdc-sino=""
                  className="relative flex gap-1 rounded-full bg-[var(--cb-dock)] p-1.5 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-18px_rgba(10,10,40,.55)] backdrop-blur-[18px] lg:flex-col lg:p-2"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.7, ease: EXPO, delay: 0.1 }}
                >
                  <Link href="/admin" aria-current={caminho === "/admin" ? "page" : undefined} aria-label="Visão geral" className="cb-dock-btn lg:hidden">
                    <LayoutDashboard size={18} aria-hidden="true" />
                  </Link>
                  <Link href="/admin/itens" aria-current={caminho.startsWith("/admin/itens") ? "page" : undefined} aria-label="Itens do cardápio" className="cb-dock-btn lg:hidden">
                    <LayoutList size={18} aria-hidden="true" />
                  </Link>
                  <span className="mx-1 my-2.5 w-px bg-white/15 lg:hidden" aria-hidden="true" />
                  {botoesDock.map((b) => (
                    <div key={b.id} className={`contents ${b.classe ?? ""}`}>
                      {b.id === "sino" && <span className="mx-1 my-2.5 w-px bg-white/15 lg:mx-2.5 lg:my-1 lg:h-px lg:w-auto" aria-hidden="true" />}
                      {b.href ? (
                        <a href={b.href} target={b.externo ? "_blank" : undefined} rel="noopener" aria-label={b.rotulo} className={`cb-dock-btn ${b.classe ?? ""}`}>
                          <b.icone size={18} aria-hidden="true" />
                          <span className="cb-tipr">{b.rotulo}</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => b.onClick?.(e.currentTarget)}
                          aria-label={b.rotulo}
                          aria-expanded={b.id === "sino" || b.id === "mais" ? b.aberto : undefined}
                          className={`cb-dock-btn ${b.classe ?? ""}`}
                        >
                          <motion.span
                            key={b.id === "tema" ? tema : b.id}
                            className="inline-flex"
                            initial={b.id === "tema" ? { opacity: 0, scale: 0.6, rotate: -40 } : false}
                            animate={{ opacity: 1, scale: 1, rotate: 0 }}
                            transition={{ duration: 0.45, ease: BACK }}
                          >
                            <b.icone size={18} aria-hidden="true" />
                          </motion.span>
                          {b.id === "sino" && naoLidas > 0 && (
                            <span className="absolute right-[11px] top-[10px] h-2 w-2 rounded-full bg-[var(--cb-down)] shadow-[0_0_0_2px_var(--cb-dock)]" aria-hidden="true" />
                          )}
                          <span className="cb-tipr">{b.rotulo}</span>
                        </button>
                      )}
                    </div>
                  ))}
                  <form action={sair} className="contents">
                    <button type="submit" aria-label="Sair" className="cb-dock-btn max-lg:hidden">
                      <LogOut size={18} aria-hidden="true" />
                      <span className="cb-tipr">Sair</span>
                    </button>
                  </form>

                  <AnimatePresence>
                    {sino && (
                      <div className="absolute bottom-[calc(100%+10px)] left-1/2 w-[min(380px,calc(100vw-24px))] -translate-x-1/2 lg:bottom-auto lg:left-[calc(100%+14px)] lg:top-1/2 lg:-translate-y-1/2 lg:translate-x-0">
                        <motion.div
                          role="dialog"
                          aria-label="Notificações"
                          className="cb-float overflow-hidden rounded-[22px] text-[var(--cb-text)]"
                          initial={{ opacity: 0, scale: 0.95, y: 8 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.97, y: 4, transition: { duration: 0.15 } }}
                          transition={{ duration: 0.35, ease: BACK }}
                        >
                          <div className="flex items-center justify-between border-b border-[var(--cb-line)] px-4 py-3.5">
                            <b className="text-sm font-bold">Atividade recente</b>
                            <Link href="/admin/historico" className="text-[12.5px] font-semibold text-[var(--cb-primary-ink)] hover:underline">
                              Ver histórico
                            </Link>
                          </div>
                          {notificacoes.length === 0 ? (
                            <p className="cb-muted px-4 py-6 text-sm">Nada por aqui ainda.</p>
                          ) : (
                            <ul className="cb-scroll m-0 max-h-[420px] list-none overflow-y-auto p-0">
                              {notificacoes.map((n, i) => {
                                const nova = n.id > vistoAte;
                                return (
                                  <motion.li
                                    key={n.id}
                                    className={`flex gap-[11px] border-b border-[var(--cb-line)] px-4 py-3 last:border-b-0 ${nova ? "bg-[color-mix(in_srgb,var(--cb-primary-soft)_55%,transparent)]" : ""}`}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.05 + i * 0.035, duration: 0.4 }}
                                  >
                                    <span className="cb-well grid h-8 w-8 flex-none place-items-center rounded-full text-[11px] font-bold text-[var(--cb-primary)]">
                                      {iniciais(n.actor === "sistema" ? "Sistema" : n.actor.split("@")[0].replace(/[._-]/g, " "))}
                                    </span>
                                    <span className="min-w-0">
                                      <p className="text-[13px] leading-snug">{n.summary}</p>
                                      <small className="cb-faint text-xs">
                                        {tempoRelativo(n.created_at)}
                                        {nova ? " · nova" : ""}
                                      </small>
                                    </span>
                                  </motion.li>
                                );
                              })}
                            </ul>
                          )}
                        </motion.div>
                      </div>
                    )}
                  </AnimatePresence>
                </motion.nav>
              </div>

              {/* barra superior */}
              <motion.header
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 px-4 pb-3 pt-4 sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:gap-5 lg:pb-4 lg:pl-[104px] lg:pr-7 lg:pt-[22px]"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: EXPO }}
              >
                <Link href="/admin" className="inline-flex min-w-0 items-center gap-2.5 rounded-[14px]">
                  <span className="grid h-11 w-11 flex-none place-items-center overflow-hidden rounded-[14px] bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-rim)]">
                    <Image src="/img/logo.png" alt="" width={36} height={29} />
                  </span>
                  <span className="grid min-w-0 leading-[1.2]">
                    <b className="truncate text-[16px] font-bold tracking-[-0.02em]">Pedacinho do Céu</b>
                    <small className="cb-muted whitespace-nowrap text-xs max-xl:hidden">Painel do cardápio</small>
                  </span>
                </Link>
                <div className="relative hidden min-w-0 justify-self-center lg:block" data-pdc-mais="">
                  <PillTabs variant="ink" label="Principal" value={atualNaSobra ? "mais" : atual} items={abas} />
                  <AnimatePresence>
                    {mais && sobra.length > 0 && (
                      <motion.div
                        role="menu"
                        className="cb-float absolute right-0 top-[calc(100%+10px)] z-50 w-[300px] overflow-hidden rounded-[20px] p-1.5"
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.15 } }}
                        transition={{ duration: 0.35, ease: BACK }}
                      >
                        {sobra.map((p, i) => (
                          <motion.div key={p.href} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.03 + i * 0.04 }}>
                            <Link
                              role="menuitem"
                              href={p.href}
                              aria-current={atual === p.href ? "page" : undefined}
                              className={`flex items-center gap-3 rounded-[14px] px-3 py-2.5 transition-colors hover:bg-[var(--cb-well)] ${atual === p.href ? "bg-[var(--cb-well)]" : ""}`}
                            >
                              <span className="cb-well grid h-9 w-9 flex-none place-items-center rounded-full text-[var(--cb-primary)]">
                                <p.icone size={17} aria-hidden="true" />
                              </span>
                              <span className="min-w-0">
                                <b className="block text-[13.5px]">{p.rotulo}</b>
                                <small className="cb-faint block truncate text-xs">{p.desc}</small>
                              </span>
                            </Link>
                          </motion.div>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <div className="flex items-center gap-2.5 justify-self-end">
                  <a
                    href="/"
                    target="_blank"
                    rel="noopener"
                    className="inline-flex h-[34px] items-center gap-[7px] rounded-full bg-[var(--cb-mint)] pl-3 pr-[13px] text-[13px] font-semibold text-[#14202a] shadow-[inset_0_0_0_1px_rgba(0,0,0,.06)] max-sm:hidden"
                    title="Itens visíveis no site agora"
                  >
                    <span className="cb-ping relative h-[7px] w-[7px] rounded-full bg-current" aria-hidden="true" />
                    <Odometer value={noAr} />
                    <span className="sr-only">{noAr} itens</span>
                    <span className="font-medium">no ar</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setBusca(true)}
                    className="cb-btn cb-btn-sm hidden gap-2 xl:inline-flex"
                    aria-label="Buscar no painel"
                  >
                    <Search size={15} aria-hidden="true" />
                    <span className="cb-muted">Buscar</span>
                    <kbd className="cb-well rounded-md px-1.5 text-[11px] font-semibold">⌘K</kbd>
                  </button>
                  <Link
                    href="/admin/conta"
                    className="grid h-11 w-11 place-items-center rounded-full bg-[var(--cb-glass-2)] p-0.5 shadow-[inset_0_0_0_1px_var(--cb-rim)]"
                    title={`${admin.name} (${admin.email})`}
                  >
                    <span className="grid h-[38px] w-[38px] place-items-center rounded-full bg-[var(--cb-sky)] text-[12px] font-bold text-[#14202a]">{iniciais(admin.name)}</span>
                    <span className="sr-only">Conta de {admin.name}</span>
                  </Link>
                </div>
              </motion.header>

              <main className="cb-scroll min-w-0 flex-1 px-4 pb-[120px] sm:px-6 lg:overflow-y-auto lg:pb-12 lg:pl-[104px] lg:pr-7">{children}</main>
            </div>

            {/* celular: todas as páginas numa gaveta */}
            <AnimatePresence>
              {maisMobile && (
                <motion.div className="fixed inset-0 z-[60] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <div className="absolute inset-0 bg-[rgba(14,14,40,.35)] backdrop-blur-[6px]" onClick={() => setMaisMobile(false)} />
                  <motion.nav
                    aria-label="Páginas"
                    className="cb-float absolute inset-x-3 bottom-[88px] grid grid-cols-2 gap-1.5 rounded-[24px] p-2"
                    initial={{ y: 30, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: 20, opacity: 0 }}
                    transition={{ duration: 0.45, ease: EXPO }}
                  >
                    {PAGINAS.map((p) => (
                      <Link
                        key={p.href}
                        href={p.href}
                        className={`flex items-center gap-2.5 rounded-[16px] px-3 py-3 text-[13.5px] font-semibold ${atual === p.href ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "hover:bg-[var(--cb-well)]"}`}
                      >
                        <p.icone size={17} aria-hidden="true" />
                        {p.curto}
                      </Link>
                    ))}
                    <a href="/" target="_blank" rel="noopener" className="flex items-center gap-2.5 rounded-[16px] px-3 py-3 text-[13.5px] font-semibold hover:bg-[var(--cb-well)]">
                      <ExternalLink size={17} aria-hidden="true" /> Ver site
                    </a>
                    <form action={sair}>
                      <button className="flex w-full items-center gap-2.5 rounded-[16px] px-3 py-3 text-[13.5px] font-semibold text-[var(--cb-down)] hover:bg-[var(--cb-well)]">
                        <LogOut size={17} aria-hidden="true" /> Sair
                      </button>
                    </form>
                  </motion.nav>
                </motion.div>
              )}
            </AnimatePresence>

            <PaletaBusca aberto={busca} onFechar={() => setBusca(false)} itens={itens} />
          </div>
        </ToastProvider>
      </AparenciaCtx>
    </MotionConfig>
  );
}

const normal = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Busca ⌘K: páginas, itens e ações rápidas. */
function PaletaBusca({ aberto, onFechar, itens }: { aberto: boolean; onFechar: () => void; itens: ItemBusca[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const fechar = () => {
    setQ("");
    setSel(0);
    onFechar();
  };

  const resultados = useMemo(() => {
    const t = normal(q.trim());
    const acoes = [
      { tipo: "Ação", titulo: "Novo item", sub: "Cadastrar um item no cardápio", href: "/admin/itens/novo" },
      { tipo: "Ação", titulo: "Reajustar preços", sub: "Aumentar ou reduzir em massa", href: "/admin/precos" },
      { tipo: "Ação", titulo: "Ver itens esgotados", sub: "Filtrar a lista", href: "/admin/itens?status=esgotado" },
      { tipo: "Ação", titulo: "Baixar backup", sub: "Arquivo JSON completo", href: "/admin/backup/exportar?formato=json" },
    ];
    const paginas = PAGINAS.map((p) => ({ tipo: "Página", titulo: p.rotulo, sub: p.desc, href: p.href }));
    const its = itens.map((i) => ({
      tipo: "Item",
      titulo: i.name,
      sub: `${i.secao} · ${brl.format(i.price)}${i.status !== "ativo" ? ` · ${i.status}` : ""}`,
      href: `/admin/itens/${i.id}`,
    }));
    const todos = [...paginas, ...acoes, ...its];
    if (!t) return [...paginas, ...acoes];
    return todos.filter((r) => t.split(/\s+/).every((p) => normal(`${r.titulo} ${r.sub}`).includes(p))).slice(0, 12);
  }, [q, itens]);

  const ir = (href: string) => {
    fechar();
    if (href.includes("/exportar")) window.location.href = href;
    else router.push(href);
  };

  return (
    <AnimatePresence>
      {aberto && (
        <div className="fixed inset-0 z-[80] grid place-items-start justify-center px-3 pt-[12vh]">
          <motion.div className="absolute inset-0 bg-[rgba(14,14,40,.35)] backdrop-blur-[6px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={fechar} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Buscar no painel"
            className="cb-float relative w-[min(620px,100%)] overflow-hidden rounded-[24px]"
            initial={{ opacity: 0, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98, transition: { duration: 0.15 } }}
            transition={{ duration: 0.4, ease: BACK }}
          >
            <div className="flex items-center gap-3 border-b border-[var(--cb-line)] px-5">
              <Search size={18} className="cb-faint" aria-hidden="true" />
              <input
                autoFocus
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setSel(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") fechar();
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSel((s) => Math.min(resultados.length - 1, s + 1));
                  }
                  if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSel((s) => Math.max(0, s - 1));
                  }
                  if (e.key === "Enter" && resultados[sel]) ir(resultados[sel].href);
                }}
                placeholder="Buscar item, página ou ação..."
                className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[var(--cb-faint)]"
                aria-label="Buscar"
              />
              <kbd className="cb-well cb-faint rounded-md px-1.5 py-0.5 text-[11px] font-semibold">Esc</kbd>
            </div>
            <ul className="cb-scroll m-0 max-h-[420px] list-none overflow-y-auto p-2" role="listbox">
              {resultados.length === 0 && <li className="cb-muted px-3 py-8 text-center text-sm">Nada encontrado para “{q}”.</li>}
              {resultados.map((r, i) => (
                <li key={`${r.tipo}-${r.href}`} role="option" aria-selected={i === sel}>
                  <button
                    type="button"
                    onMouseEnter={() => setSel(i)}
                    onClick={() => ir(r.href)}
                    className={`relative flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left ${i === sel ? "bg-[var(--cb-well)]" : ""}`}
                  >
                    <span className="cb-well cb-faint w-[58px] flex-none rounded-full py-0.5 text-center text-[10.5px] font-bold uppercase tracking-wide">{r.tipo}</span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[13.5px]">{r.titulo}</b>
                      <small className="cb-faint block truncate text-xs">{r.sub}</small>
                    </span>
                    {i === sel && <CornerDownLeft size={15} className="cb-faint" aria-hidden="true" />}
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
