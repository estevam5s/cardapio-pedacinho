import Image from "next/image";
import { FaixaFotos, type Foto } from "@/components/FaixaFotos";
import {
  IconeEmail,
  IconeFacebook,
  IconeInstagram,
  IconeLocal,
  IconeTelefone,
} from "@/components/Icones";
import { SecaoCardapio } from "@/components/SecaoCardapio";
import {
  avisos,
  bebidas,
  contatos,
  historia,
  petiscos,
  pratos,
  sobremesas,
} from "@/data/cardapio";

const fotosPetiscos: Foto[] = [
  { src: "/img/ostras-gratinadas.jpg", alt: "Ostras gratinadas", formato: "retrato" },
  { src: "/img/petiscos-variados.jpg", alt: "Porção de frutos do mar", formato: "retrato" },
  { src: "/img/camarao.jpg", alt: "Camarão grelhado", formato: "retrato" },
  { src: "/img/mariscos-vinagrete.jpg", alt: "Mariscos ao vinagrete", formato: "retrato" },
];

const fotosBebidas: Foto[] = [
  { src: "/img/caipirinha.jpg", alt: "Caipirinha com vista para o mar", formato: "retrato" },
  { src: "/img/heineken.jpg", alt: "Copo de cerveja Heineken", formato: "paisagem" },
  { src: "/img/cachaca.jpg", alt: "Cachaça com limão", formato: "paisagem" },
  { src: "/img/refrigerante.jpg", alt: "Refrigerantes", formato: "paisagem" },
];

const fotosPratos: Foto[] = [
  { src: "/img/prato-casa.jpg", alt: "Prato da casa servido para dois", formato: "paisagem" },
  { src: "/img/peixe-pedacinho.jpg", alt: "Peixe servido no Pedacinho do Céu", formato: "retrato" },
  { src: "/img/peixe-grelhado.jpg", alt: "Peixe grelhado", formato: "retrato" },
  { src: "/img/moqueca.jpg", alt: "Moqueca", formato: "paisagem" },
];

const fotosSobremesas: Foto[] = [
  { src: "/img/cafe.jpg", alt: "Café espresso", formato: "paisagem" },
  { src: "/img/petit-gateau.jpg", alt: "Petit gateau com sorvete", formato: "paisagem" },
  { src: "/img/picole.jpg", alt: "Picolés Ypy", formato: "paisagem" },
  { src: "/img/petit-gateau-2.jpg", alt: "Petit gateau", formato: "retrato" },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Restaurant",
  name: "Restaurante Pedacinho do Céu",
  servesCuisine: ["Frutos do mar", "Culinária açoriana"],
  telephone: "+55 48 3237-7280",
  email: contatos.email,
  priceRange: "R$ 5,00 - R$ 289,00",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Praia do Pântano do Sul, 430",
    addressLocality: "Florianópolis",
    addressRegion: "SC",
    addressCountry: "BR",
  },
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="topo">
        <a href="#inicio" className="topo-marca">
          Cardápio digital Pedacinho
        </a>
        <nav aria-label="Principal" className="topo-nav">
          <a href="#cardapio">Cardápio</a>
          <a href="#historia">Nossa História</a>
          <a href="#contatos">Contatos</a>
        </nav>
      </header>

      <main id="inicio">
        {/* Capa */}
        <section className="capa" aria-label="Capa">
          <Image
            src="/img/mural-capita.jpg"
            alt=""
            fill
            priority
            sizes="100vw"
            className="capa-fundo"
          />
          <div className="capa-conteudo">
            <Image
              src="/img/logo.png"
              alt="Bar e Restaurante Pedacinho do Céu, Pântano do Sul"
              width={900}
              height={715}
              priority
              className="capa-logo"
            />
            <h1 className="titulo-script capa-titulo">Cardápio</h1>
          </div>
        </section>

        <div className="fundo-azul" id="cardapio">
          <section className="container intro">
            <h2 className="titulo-script intro-titulo">
              O melhor lugar do Pântano do Sul!
            </h2>
            <p className="intro-texto">
              A 30 km do centro, a Vila do Pântano do Sul está entre as
              últimas colônias de pescadores descendentes de açorianos que
              ainda preservam os costumes locais. Seus barcos chegam durante
              todo o dia com peixe, camarões, lulas e mariscos frescos. A praia
              comprida e larga convida à boa caminhada, seu mar calmo de águas
              limpas azul turquesa é a alegria das crianças.
            </p>
            <nav aria-label="Seções do cardápio" className="atalhos">
              <a href="#petiscos">Petiscos</a>
              <a href="#bebidas">Bebidas</a>
              <a href="#pratos">Pratos da Casa</a>
              <a href="#sobremesas">Sobremesas</a>
              <a href="#avisos">Avisos</a>
            </nav>
          </section>

          <SecaoCardapio secao={petiscos} />
          <FaixaFotos fotos={fotosPetiscos} />

          <SecaoCardapio secao={bebidas} />
          <FaixaFotos fotos={fotosBebidas} />

          <SecaoCardapio secao={pratos} />
          <FaixaFotos fotos={fotosPratos} />

          <SecaoCardapio secao={sobremesas} />
          <FaixaFotos fotos={fotosSobremesas} />

          <section id="avisos" className="container secao avisos" aria-labelledby="avisos-titulo">
            <h2 id="avisos-titulo" className="titulo-script titulo-secao">
              Avisos
            </h2>
            <ul>
              {avisos.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </section>
        </div>

        {/* Nossa História */}
        <section id="historia" aria-labelledby="historia-titulo">
          <div className="capa capa-secundaria">
            <Image
              src="/img/mural-historia.jpg"
              alt=""
              fill
              sizes="100vw"
              className="capa-fundo capa-fundo-historia"
            />
            <h2 id="historia-titulo" className="titulo-script capa-titulo">
              Nossa História
            </h2>
          </div>
          <div className="fundo-azul">
            <div className="container historia">
              <div className="historia-texto">
                {historia.map((p) => (
                  <p key={p.slice(0, 24)}>{p}</p>
                ))}
              </div>
              <figure className="historia-foto">
                <Image
                  src="/img/mural-historia.jpg"
                  alt="Mural com a Capitã Dona Zenaide pintado na fachada do restaurante"
                  width={750}
                  height={1000}
                  sizes="(max-width: 900px) 100vw, 400px"
                />
              </figure>
            </div>
            <p className="container historia-fecho">
              A Capitã agradece a sua presença. Fique à vontade e permita-se
              viver essa experiência gastronômica deliciosa que, com certeza,
              ficará na sua memória afetiva!
            </p>
          </div>
        </section>

        {/* Contatos */}
        <section id="contatos" aria-labelledby="contatos-titulo">
          <div className="capa capa-secundaria">
            <Image
              src="/img/mural-capita.jpg"
              alt=""
              fill
              sizes="100vw"
              className="capa-fundo"
            />
            <h2 id="contatos-titulo" className="titulo-script capa-titulo">
              Contatos
            </h2>
          </div>
          <div className="fundo-azul">
            <ul className="container contatos">
              <li>
                <IconeTelefone />
                <a href={contatos.telefoneLink}>{contatos.telefone}</a>
              </li>
              <li>
                <IconeFacebook />
                <a href={contatos.facebookLink} target="_blank" rel="noopener noreferrer">
                  {contatos.facebook}
                </a>
              </li>
              <li>
                <IconeInstagram />
                <a href={contatos.instagramLink} target="_blank" rel="noopener noreferrer">
                  {contatos.instagram}
                </a>
              </li>
              <li>
                <IconeEmail />
                <a href={`mailto:${contatos.email}`}>{contatos.email}</a>
              </li>
              <li>
                <IconeLocal />
                <a href={contatos.mapaLink} target="_blank" rel="noopener noreferrer">
                  {contatos.endereco}
                </a>
              </li>
            </ul>
          </div>
        </section>
      </main>

      <footer className="rodape">
        <strong>Restaurante Pedacinho do Céu</strong>
        <span>Pântano do Sul, Florianópolis</span>
        <span>Santa Catarina, Brasil</span>
      </footer>
    </>
  );
}
