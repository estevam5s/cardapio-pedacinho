"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Link = { href: string; rotulo: string };

/**
 * Navegação do topo. No computador mostra os links em linha, como no Canva;
 * no celular vira o botão "Menu" com a lista das seções.
 */
export function MenuTopo({ secoes }: { secoes: Link[] }) {
  const [aberto, setAberto] = useState(false);
  const [naHistoria, setNaHistoria] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);

  // Marca "Nossa História" como ativo quando a rolagem chega lá
  useEffect(() => {
    const alvo = document.getElementById("historia");
    if (!alvo) return;
    const obs = new IntersectionObserver(
      ([e]) => setNaHistoria(e.isIntersecting || e.boundingClientRect.top < 0),
      { rootMargin: "0px 0px -60% 0px" },
    );
    obs.observe(alvo);
    return () => obs.disconnect();
  }, []);

  // Fecha com Esc ou clique fora
  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    const clique = (e: PointerEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false);
    };
    document.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", clique);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.removeEventListener("pointerdown", clique);
    };
  }, [aberto]);

  const fechar = () => setAberto(false);

  return (
    <div ref={raiz} className="cv-topo-menu">
      <nav aria-label="Principal" className="cv-topo-nav">
        <a href="#inicio" className={naHistoria ? undefined : "ativo"}>Cardápio</a>
        <a href="#historia" className={naHistoria ? "ativo" : undefined}>Nossa História</a>
      </nav>

      <button
        type="button"
        className="cv-topo-botao"
        aria-expanded={aberto}
        aria-controls="menu-celular"
        onClick={() => setAberto((v) => !v)}
      >
        Menu
        {aberto ? <X size={22} strokeWidth={1.6} aria-hidden /> : <Menu size={22} strokeWidth={1.6} aria-hidden />}
      </button>

      <nav id="menu-celular" aria-label="Seções" className="cv-topo-gaveta" hidden={!aberto}>
        <a href="#inicio" onClick={fechar} className="cv-gaveta-pagina">Cardápio</a>
        <ul>
          {secoes.map((s) => (
            <li key={s.href}>
              <a href={s.href} onClick={fechar}>{s.rotulo}</a>
            </li>
          ))}
        </ul>
        <a href="#historia" onClick={fechar} className="cv-gaveta-pagina">Nossa História</a>
        <a href="#contatos" onClick={fechar} className="cv-gaveta-pagina">Contatos</a>
      </nav>
    </div>
  );
}
