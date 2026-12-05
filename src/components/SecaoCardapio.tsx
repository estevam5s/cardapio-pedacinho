import { formatarPreco, type Item, type Secao } from "@/data/cardapio";

function LinhaItem({ item }: { item: Item }) {
  return (
    <li className="item">
      <div className="item-linha">
        <span className="item-nome">
          {item.nome}
          {item.obs && <small className="item-obs"> {item.obs}</small>}
        </span>
        <span className="item-preco">{formatarPreco(item.preco)}</span>
      </div>
      {item.descricao && <p className="item-desc">{item.descricao}</p>}
      {item.saladaOpcional && (
        <p className="item-desc item-salada">
          Salada opcional, solicite ao garçom.
        </p>
      )}
    </li>
  );
}

export function SecaoCardapio({ secao }: { secao: Secao }) {
  return (
    <section id={secao.id} className="secao container" aria-labelledby={`${secao.id}-titulo`}>
      <h2 id={`${secao.id}-titulo`} className="titulo-script titulo-secao">
        {secao.titulo}
      </h2>
      {secao.subtitulo && <p className="subtitulo-secao">({secao.subtitulo})</p>}

      {secao.grupos.map((grupo, i) => (
        <div key={grupo.titulo ?? i} className="grupo">
          {grupo.titulo && (
            <h3 className="titulo-script titulo-grupo">{grupo.titulo}</h3>
          )}
          <ul className="lista">
            {grupo.itens.map((item) => (
              <LinhaItem key={item.nome} item={item} />
            ))}
          </ul>
          {grupo.nota && <p className="grupo-nota">{grupo.nota}</p>}
        </div>
      ))}
    </section>
  );
}
