"use client";

import { LoaderCircle } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { Confirmar } from "@/components/admin/Confirmar";
import { useResultado } from "@/components/admin/Toast";
import type { GrupoDB, ItemDB, SecaoDB } from "@/lib/menu";
import { formatarPreco, reajustar, type Arredondamento } from "@/lib/util";
import { aplicarReajuste } from "../../acoes";

type Grupo = GrupoDB & { section_title: string };
type Escopo = "todos" | "secao" | "grupo" | "selecao";

export function Reajuste({
  itens,
  grupos,
  secoes,
  selecionados,
}: {
  itens: ItemDB[];
  grupos: Grupo[];
  secoes: SecaoDB[];
  selecionados: number[];
}) {
  const [escopo, setEscopo] = useState<Escopo>(selecionados.length ? "selecao" : "todos");
  const [secao, setSecao] = useState(secoes[0]?.id ?? 0);
  const [grupo, setGrupo] = useState(grupos[0]?.id ?? 0);
  const [tipo, setTipo] = useState<"percentual" | "valor">("percentual");
  const [valorTxt, setValorTxt] = useState("10");
  const [arred, setArred] = useState<Arredondamento>("inteiro");
  const [incluirOcultos, setIncluirOcultos] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [pendente, iniciar] = useTransition();
  const mostrar = useResultado();

  const valor = Number(valorTxt.replace(",", "."));
  const valorOk = Number.isFinite(valor) && valor !== 0 && valor >= -90 && valor <= 1000;
  const grupoPorId = useMemo(() => new Map(grupos.map((g) => [g.id, g])), [grupos]);

  const previa = useMemo(() => {
    if (!valorOk) return [];
    return itens
      .filter((i) => {
        if (!incluirOcultos && i.status === "oculto") return false;
        const g = grupoPorId.get(i.group_id);
        if (escopo === "secao") return g?.section_id === secao;
        if (escopo === "grupo") return i.group_id === grupo;
        if (escopo === "selecao") return selecionados.includes(i.id);
        return true;
      })
      .map((i) => ({ ...i, novo: reajustar(i.price, tipo, valor, arred) }))
      .filter((i) => i.novo !== i.price);
  }, [itens, escopo, secao, grupo, tipo, valor, valorOk, arred, incluirOcultos, selecionados, grupoPorId]);

  const somaAntes = previa.reduce((s, i) => s + i.price, 0);
  const somaDepois = previa.reduce((s, i) => s + i.novo, 0);
  const variacao = somaAntes ? ((somaDepois - somaAntes) / somaAntes) * 100 : 0;

  function aplicar() {
    iniciar(async () => {
      const r = await aplicarReajuste({
        escopo,
        alvo: escopo === "secao" ? secao : escopo === "grupo" ? grupo : undefined,
        ids: escopo === "selecao" ? selecionados : undefined,
        tipo,
        valor,
        arredondamento: arred,
        incluirOcultos,
        motivo,
      });
      mostrar(r);
      setConfirmar(false);
      if (r.ok) setMotivo("");
    });
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
      <div className="cartao h-fit space-y-5 p-5">
        <div>
          <label className="rotulo" htmlFor="escopo">Quais itens</label>
          <select id="escopo" className="campo" value={escopo} onChange={(e) => setEscopo(e.target.value as Escopo)}>
            <option value="todos">Todo o cardápio</option>
            <option value="secao">Uma seção</option>
            <option value="grupo">Um grupo (ex.: Cervejas)</option>
            {selecionados.length > 0 && <option value="selecao">Os {selecionados.length} itens selecionados</option>}
          </select>
        </div>
        {escopo === "secao" && (
          <select className="campo" value={secao} onChange={(e) => setSecao(Number(e.target.value))} aria-label="Seção">
            {secoes.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        )}
        {escopo === "grupo" && (
          <select className="campo" value={grupo} onChange={(e) => setGrupo(Number(e.target.value))} aria-label="Grupo">
            {grupos.map((g) => (
              <option key={g.id} value={g.id}>{g.section_title}{g.title ? ` / ${g.title}` : " (geral)"}</option>
            ))}
          </select>
        )}

        <div>
          <span className="rotulo">Tipo de reajuste</span>
          <div className="grid grid-cols-2 gap-2">
            {(["percentual", "valor"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTipo(t)}
                className={`botao ${tipo === t ? "botao-primario" : "text-[var(--cb-muted)]"}`}
                aria-pressed={tipo === t}
              >
                {t === "percentual" ? "Porcentagem" : "Valor em R$"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="rotulo" htmlFor="valor">{tipo === "percentual" ? "Variação (%)" : "Variação (R$)"}</label>
          <input id="valor" className="campo num" inputMode="decimal" value={valorTxt} onChange={(e) => setValorTxt(e.target.value)} />
          <p className="ajuda">Use número negativo para reduzir. Ex.: {tipo === "percentual" ? "-5" : "-2,50"}</p>
        </div>

        <div>
          <label className="rotulo" htmlFor="arred">Arredondar para</label>
          <select id="arred" className="campo" value={arred} onChange={(e) => setArred(e.target.value as Arredondamento)}>
            <option value="nenhum">Não arredondar (centavos exatos)</option>
            <option value="inteiro">Real inteiro (R$ 127,00)</option>
            <option value="meio">Meio real (R$ 126,50)</option>
            <option value="noventa">Final ,90 (R$ 126,90)</option>
          </select>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={incluirOcultos} onChange={(e) => setIncluirOcultos(e.target.checked)} className="size-4 accent-[var(--cb-primary)]" />
          Incluir itens ocultos
        </label>

        <div>
          <label className="rotulo" htmlFor="motivo">Motivo</label>
          <input id="motivo" className="campo" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: reajuste de janeiro" maxLength={200} />
        </div>

        <button
          className="botao botao-primario w-full"
          disabled={!valorOk || previa.length === 0 || motivo.trim().length < 3 || pendente}
          onClick={() => setConfirmar(true)}
        >
          {pendente && <LoaderCircle size={16} className="animate-spin" />}
          Aplicar em {previa.length} itens
        </button>
        {motivo.trim().length < 3 && previa.length > 0 && <p className="ajuda -mt-3">Escreva o motivo para liberar.</p>}
      </div>

      <div className="cartao overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cb-line)] px-5 py-4">
          <div>
            <h2 className="font-semibold">Prévia</h2>
            <p className="text-xs text-[var(--cb-faint)]">Nada muda até você clicar em Aplicar.</p>
          </div>
          {previa.length > 0 && (
            <p className="num text-sm text-[var(--cb-muted)]">
              Soma dos preços: {formatarPreco(somaAntes)} → <strong>{formatarPreco(somaDepois)}</strong>{" "}
              <span className={variacao >= 0 ? "text-[var(--cb-down)]" : "text-[var(--cb-up)]"}>
                ({variacao >= 0 ? "+" : ""}{variacao.toFixed(1).replace(".", ",")}%)
              </span>
            </p>
          )}
        </div>
        <div className="max-h-[620px] overflow-y-auto">
          <table className="tabela">
            <thead>
              <tr><th>Item</th><th>Seção</th><th className="text-right">Atual</th><th className="text-right">Novo</th><th className="text-right">Dif.</th></tr>
            </thead>
            <tbody>
              {!valorOk && (
                <tr><td colSpan={5} className="py-10 text-center text-[var(--cb-faint)]">Informe uma variação entre -90 e 1000.</td></tr>
              )}
              {valorOk && previa.length === 0 && (
                <tr><td colSpan={5} className="py-10 text-center text-[var(--cb-faint)]">Nenhum preço mudaria com esses parâmetros.</td></tr>
              )}
              {previa.map((i) => {
                const g = grupoPorId.get(i.group_id);
                const dif = i.novo - i.price;
                return (
                  <tr key={i.id}>
                    <td className="font-medium">{i.name}</td>
                    <td className="text-xs text-[var(--cb-faint)]">{g?.section_title}{g?.title ? ` / ${g.title}` : ""}</td>
                    <td className="num text-right text-[var(--cb-faint)]">{formatarPreco(i.price)}</td>
                    <td className="num text-right font-semibold">{formatarPreco(i.novo)}</td>
                    <td className={`num text-right text-xs ${dif > 0 ? "text-[var(--cb-down)]" : "text-[var(--cb-up)]"}`}>
                      {dif > 0 ? "+" : ""}{formatarPreco(dif)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Confirmar
        aberto={confirmar}
        titulo={`Aplicar reajuste em ${previa.length} itens?`}
        texto={<>Os novos preços entram no site na hora. Você pode desfazer depois em <strong>Reajustes anteriores</strong>.</>}
        rotuloOk="Aplicar reajuste"
        pendente={pendente}
        onOk={aplicar}
        onCancelar={() => setConfirmar(false)}
      />
    </div>
  );
}
