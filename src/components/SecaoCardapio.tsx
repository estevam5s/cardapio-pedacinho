import Image from "next/image";
import type { ItemDB, SecaoCompleta } from "@/lib/menu";
import { formatarPreco, urlImagem } from "@/lib/util";

function LinhaItem({ item }: { item: ItemDB }) {
  const esgotado = item.status === "esgotado";
  const temDesc = Boolean(item.description || item.salad_optional);
  return (
    <li className={`cv-item${temDesc ? " cv-item-desc" : ""}${esgotado ? " cv-esgotado" : ""}`}>
      <div className="cv-linha">
        {item.image_key && (
          <Image src={urlImagem(item.image_key)} alt="" width={64} height={64} className="cv-foto" />
        )}
        <span className="cv-nome">
          {item.name}
          {item.obs && <sup className="cv-obs"> {item.obs}</sup>}
          {item.featured && <span className="cv-selo">Destaque da casa</span>}
          {esgotado && <span className="cv-selo cv-selo-esgotado">Esgotado hoje</span>}
        </span>
        <span className="cv-preco">{formatarPreco(item.price)}</span>
      </div>
      {item.description && <p className="cv-desc">{item.description}</p>}
      {item.salad_optional && <p className="cv-desc cv-salada">Salada opcional, solicite ao garçom.</p>}
    </li>
  );
}

/** Seção do cardápio. O tamanho da letra muda por seção, como no Canva. */
export function SecaoCardapio({ secao, compacta }: { secao: SecaoCompleta; compacta?: boolean }) {
  return (
    <section
      id={secao.slug}
      className={`cv-secao${compacta ? " cv-compacta" : ""}`}
      aria-labelledby={`${secao.slug}-titulo`}
    >
      <h2 id={`${secao.slug}-titulo`} className="cv-script cv-titulo">
        {secao.title}
      </h2>
      {secao.subtitle && <p className="cv-script cv-subtitulo">{secao.subtitle}</p>}

      {secao.grupos.map((grupo) => (
        <div key={grupo.id} className="cv-grupo">
          {grupo.title && <h3 className="cv-script cv-titulo-grupo">{grupo.title}</h3>}
          <ul className="cv-lista">
            {grupo.itens.map((item) => (
              <LinhaItem key={item.id} item={item} />
            ))}
          </ul>
          {grupo.note && <p className="cv-nota">{grupo.note}</p>}
        </div>
      ))}
    </section>
  );
}
