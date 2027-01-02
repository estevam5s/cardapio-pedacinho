import Image from "next/image";
import type { FotoDB } from "@/lib/menu";
import { urlImagem } from "@/lib/util";

// bordas levemente irregulares, como os recortes de pincel do Canva
const RECORTES = [
  "polygon(0.6% 1.2%, 99% 0%, 100% 98.6%, 0% 100%)",
  "polygon(0% 0.4%, 100% 1.4%, 99.2% 100%, 0.8% 98.8%)",
  "polygon(1% 0%, 100% 0.8%, 99.4% 99%, 0% 100%)",
  "polygon(0% 1%, 99.4% 0%, 100% 100%, 0.6% 99.2%)",
];

/** Faixa amarela com 4 fotos, como no design original. */
export function FaixaFotos({ fotos }: { fotos: FotoDB[] }) {
  if (fotos.length === 0) return null;
  return (
    <div className="cv-faixa">
      {fotos.slice(0, 4).map((f, i) => (
        <figure key={f.id} className="cv-faixa-foto" style={{ clipPath: RECORTES[i % 4] }}>
          <Image src={urlImagem(f.src)} alt={f.alt} fill sizes="(max-width: 700px) 45vw, 22vw" className="cv-faixa-img" />
        </figure>
      ))}
    </div>
  );
}
