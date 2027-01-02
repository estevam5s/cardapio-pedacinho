"use client";

/**
 * Primitivas do painel, portadas do design system Corbel:
 * números que contam, títulos que sobem, controle segmentado e abas com
 * pílula deslizante, cartões que pousam em ordem, gaveta lateral e odômetro.
 * Vocabulário de movimento: chega rápido, assenta devagar, sem quique.
 */
import { ArrowUp, Info, X } from "lucide-react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";

export const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
export const BACK: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Deslocamento vertical (%) para uma barra que enche de baixo para cima. */
export const fillY = (v: number, max: number) => (max <= 0 ? 100 : Math.max(0, 100 - (v / max) * 100));

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const fmtBRL = (n: number) => brl.format(n);
export const fmtInt = (n: number) => Math.round(n).toLocaleString("pt-BR");
export const fmtPct = (n: number, d = 0) => `${(n * 100).toFixed(d).replace(".", ",")}%`;

/** Número que conta até o valor, a partir de onde está. */
export function Count({
  value,
  format,
  duration = 1.2,
  delay = 0,
  className,
}: {
  value: number;
  format: (n: number) => string;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => format(v));
  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const c = animate(mv, value, { duration, delay, ease: [0.33, 1, 0.68, 1] });
    return () => c.stop();
  }, [value, duration, delay, reduce, mv]);
  return <motion.span className={className}>{text}</motion.span>;
}

/** Variação em pílula verde/vermelha. */
export function Delta({ v, texto }: { v: number; texto?: string }) {
  const zero = Math.abs(v) < 0.0005;
  const down = v < 0;
  return (
    <span className={`cb-delta ${zero ? "is-flat" : down ? "is-down" : ""}`}>
      {!zero && <ArrowUp size={12} strokeWidth={2.4} aria-hidden="true" />}
      <span className="sr-only">{zero ? "estável " : down ? "queda de " : "alta de "}</span>
      {texto ?? `${Math.abs(v * 100).toFixed(1).replace(".", ",")}%`}
    </span>
  );
}

export function InfoDot({ text }: { text: string }) {
  return (
    <span className="cb-faint inline-grid cursor-help place-items-center rounded-full" tabIndex={0} role="note" aria-label={text} title={text}>
      <Info size={14} aria-hidden="true" />
    </span>
  );
}

/** Controle segmentado de colunas iguais: a pílula só anda no eixo x. */
export function Segmented<T extends string>({
  items,
  value,
  onChange,
  label,
  small = false,
  counts,
}: {
  items: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  small?: boolean;
  counts?: Partial<Record<T, number>>;
}) {
  const i = Math.max(0, items.findIndex((x) => x.id === value));
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n = (i + (e.key === "ArrowRight" ? 1 : items.length - 1)) % items.length;
    const next = items[n];
    if (!next) return;
    onChange(next.id);
    e.currentTarget.querySelectorAll("button")[n]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKey} className="cb-well relative inline-grid w-max auto-cols-fr grid-flow-col rounded-full p-[3px]">
      <span className="pointer-events-none absolute inset-y-[3px] left-[3px]" style={{ width: `calc((100% - 6px) / ${items.length})` }} aria-hidden="true">
        <motion.span
          className="block h-full rounded-full bg-[var(--cb-glass-3)] shadow-[0_2px_8px_rgba(20,20,60,.12)]"
          initial={false}
          animate={{ x: `${i * 100}%` }}
          transition={{ duration: 0.5, ease: EXPO }}
        />
      </span>
      {items.map((it) => {
        const on = it.id === value;
        const n = counts?.[it.id];
        return (
          <button
            key={it.id}
            type="button"
            role="tab"
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(it.id)}
            className={`relative z-[1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors ${
              small ? "h-7 px-[11px] text-xs" : "h-8 px-3.5 text-[12.5px]"
            } ${on ? "" : "cb-muted hover:text-[var(--cb-text)]"}`}
          >
            {it.label}
            {n !== undefined && (
              <span
                className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold leading-[18px] transition-colors ${
                  on ? "bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]" : "cb-well cb-faint"
                }`}
              >
                {n}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export interface PillItem {
  id: string;
  label: string;
  href?: string;
  count?: number;
  trail?: ReactNode;
  onClick?: () => void;
  expanded?: boolean;
}

/**
 * Abas cuja pílula estica as duas bordas de forma independente até a nova aba;
 * o texto fica claro exatamente na borda (clip-path sobre uma cópia).
 */
export function PillTabs({ items, value, label, variant }: { items: PillItem[]; value: string | null; label: string; variant: "ink" | "glass" }) {
  const track = useRef<HTMLDivElement>(null);
  const l = useMotionValue(0);
  const r = useMotionValue(0);
  const t = useMotionValue(0);
  const b = useMotionValue(0);
  const op = useMotionValue(0);
  const clip = useTransform([l, r, t, b], ([a, c, d, e]) => `inset(${d}px ${c}px ${e}px ${a}px round 999px)`);
  const prev = useRef<[number, number] | null>(null);
  const reduce = useReducedMotion();
  const place = useCallback(
    (animated: boolean) => {
      const box = track.current;
      if (!box) return;
      const el = value ? box.querySelector<HTMLElement>(`[data-tab="${value}"]`) : null;
      if (!el || !el.offsetWidth) {
        animate(op, 0, { duration: 0.2 });
        prev.current = null;
        return;
      }
      const W = box.scrollWidth;
      const H = box.offsetHeight;
      const L0 = el.offsetLeft;
      const R0 = W - (el.offsetLeft + el.offsetWidth);
      t.set(el.offsetTop);
      b.set(H - (el.offsetTop + el.offsetHeight));
      const p = prev.current;
      prev.current = [L0, R0];
      if (!animated || reduce || !p) {
        l.set(L0);
        r.set(R0);
        animate(op, 1, { duration: p || !animated ? 0 : 0.25 });
        return;
      }
      animate(op, 1, { duration: 0.2 });
      const right = L0 > p[0];
      animate(l, L0, { duration: right ? 0.55 : 0.36, ease: right ? IN_OUT : BACK });
      animate(r, R0, { duration: right ? 0.36 : 0.55, ease: right ? BACK : IN_OUT });
    },
    [value, reduce, l, r, t, b, op],
  );
  useLayoutEffect(() => {
    place(true);
  }, [place]);
  useEffect(() => {
    const box = track.current;
    if (!box) return;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(box);
    return () => ro.disconnect();
  }, [place]);

  const ink = variant === "ink";
  const cls = `inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold ${ink ? "px-4 py-2.5 text-[13.5px]" : "px-[15px] py-2 text-[13.5px]"}`;
  const conteudo = (it: PillItem, copia: boolean) => (
    <>
      {it.label}
      {it.count ? (
        <span className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold leading-4 ${copia && ink ? "bg-white/20" : "cb-well"}`}>{it.count}</span>
      ) : null}
      {it.trail}
    </>
  );
  return (
    <nav
      aria-label={label}
      className={`cb-noscroll min-w-0 max-w-full overflow-x-auto rounded-full bg-[var(--cb-glass)] ${
        ink ? "shadow-[inset_0_0_0_1px_var(--cb-rim)]" : "shadow-[inset_0_0_0_1px_var(--cb-rim),var(--cb-shadow)] backdrop-blur-md"
      }`}
    >
      <div ref={track} className="relative flex w-max gap-0.5 p-1">
        {items.map((it) => {
          const on = it.id === value;
          const k = `${cls} relative z-[1] transition-colors ${on ? "" : ink ? "hover:bg-[var(--cb-well)]" : "cb-muted hover:text-[var(--cb-text)]"}`;
          return it.href ? (
            <Link key={it.id} href={it.href} data-tab={it.id} aria-current={on ? "page" : undefined} className={k}>
              {conteudo(it, false)}
            </Link>
          ) : (
            <button key={it.id} type="button" data-tab={it.id} aria-expanded={it.expanded} onClick={it.onClick} className={k}>
              {conteudo(it, false)}
            </button>
          );
        })}
        <motion.span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-[2] flex gap-0.5 p-1 ${
            ink ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "bg-[var(--cb-glass-3)]"
          }`}
          style={{ clipPath: clip, opacity: op }}
        >
          {items.map((it) => (
            <span key={it.id} className={cls}>
              {conteudo(it, true)}
            </span>
          ))}
        </motion.span>
      </div>
    </nav>
  );
}

/** Letras sobem de dentro de uma máscara, palavra por palavra. */
export function RiseTitle({ text, as: Tag = "h1" }: { text: string; as?: "h1" | "h2" }) {
  const words = text.split(" ");
  let n = 0;
  return (
    <Tag aria-label={text} className="text-[28px] font-semibold leading-[1.08] tracking-[-0.025em] lg:text-[clamp(28px,2.4vw,38px)]">
      {words.map((w, wi) => (
        <span key={`${text}-${wi}`} aria-hidden="true">
          <span className="-mb-[.08em] inline-block overflow-hidden pb-[.08em] align-top">
            {[...w].map((c, ci) => {
              const d = n++ * 0.02;
              return (
                <motion.span key={ci} className="inline-block" initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 0.8, ease: EXPO, delay: d }}>
                  {c}
                </motion.span>
              );
            })}
          </span>
          {wi < words.length - 1 ? " " : null}
        </span>
      ))}
    </Tag>
  );
}

/** Odômetro: cada dígito é uma fita que rola. */
export function Odometer({ value }: { value: number }) {
  const s = fmtInt(value);
  return (
    <span className="inline-flex h-[1.3em] overflow-hidden leading-[1.3]" aria-hidden="true">
      {[...s].map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={s.length - i} className="inline-block h-[1.3em] w-[.62em] overflow-hidden text-center">
            <motion.span className="flex flex-col" initial={{ y: 0 }} animate={{ y: `${-Number(ch) * 1.3}em` }} transition={{ duration: 0.9, ease: EXPO }}>
              {"0123456789".split("").map((d) => (
                <span key={d} className="h-[1.3em]">
                  {d}
                </span>
              ))}
            </motion.span>
          </span>
        ) : (
          <span key={`s${s.length - i}`}>{ch}</span>
        ),
      )}
    </span>
  );
}

/** Cartão que pousa em ordem de leitura: sobe, um toque de escala, assenta. */
export function Land({
  i = 0,
  className = "",
  children,
  as = "section",
  label,
}: {
  i?: number;
  className?: string;
  children: ReactNode;
  as?: "section" | "div";
  label?: string;
}) {
  const Comp = as === "section" ? motion.section : motion.div;
  return (
    <Comp
      aria-label={label}
      className={className}
      initial={{ opacity: 0, y: 26, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.9, ease: EXPO, delay: 0.05 + i * 0.07 }}
    >
      {children}
    </Comp>
  );
}

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setSize({ w: e.contentRect.width, h: e.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Gaveta lateral com foco preso no botão de fechar e Esc para sair. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return;
    back.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const t = window.setTimeout(() => closeRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      back.current?.focus();
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.div
            className="absolute inset-0 bg-[rgba(14,14,40,.3)] backdrop-blur-[6px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === "string" ? title : "Detalhes"}
            className="cb-float absolute bottom-3 right-3 top-3 flex w-[min(480px,calc(100vw-24px))] flex-col overflow-hidden rounded-[28px] max-sm:inset-0 max-sm:w-full max-sm:rounded-none"
            initial={{ x: "105%" }}
            animate={{ x: 0 }}
            exit={{ x: "105%" }}
            transition={{ duration: 0.55, ease: EXPO }}
          >
            <div className="flex items-center gap-2.5 border-b border-[var(--cb-line)] px-[22px] py-5">
              <h2 className="text-[21px] font-bold tracking-[-0.02em]">{title}</h2>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="cb-muted ml-auto grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="cb-scroll grid flex-1 content-start gap-[18px] overflow-y-auto p-[22px]">{children}</div>
            {footer && <div className="flex items-center justify-end gap-2 border-t border-[var(--cb-line)] px-[22px] py-3.5">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
