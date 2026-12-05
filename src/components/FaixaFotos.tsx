import Image from "next/image";

export type Foto = { src: string; alt: string; formato: "retrato" | "paisagem" };

/** Faixa amarela com fotos que transbordam a borda, como no design original. */
export function FaixaFotos({ fotos }: { fotos: Foto[] }) {
  return (
    <div className="faixa">
      <div className="faixa-fotos">
        {fotos.map((f) => (
          <figure key={f.src} className={`faixa-foto faixa-${f.formato}`}>
            <Image
              src={f.src}
              alt={f.alt}
              fill
              sizes="(max-width: 700px) 50vw, 25vw"
              className="faixa-img"
            />
          </figure>
        ))}
      </div>
    </div>
  );
}
