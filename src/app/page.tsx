import ChatSistema from "@/components/chat-sistema";
import Image from "next/image";
import QRCode from "qrcode";
import { FaixaFotos } from "@/components/FaixaFotos";
import {
  IconeEmail,
  IconeFacebook,
  IconeInstagram,
  IconeLocal,
  IconeWhatsapp,
} from "@/components/Icones";
import { MenuTopo } from "@/components/MenuTopo";
import { SecaoCardapio } from "@/components/SecaoCardapio";
import { dadosDoSite } from "@/lib/menu";
import { RESERVAR, reservas } from "@/lib/reservas";

// O painel revalida a página a cada alteração; isto é só uma rede de segurança.
export const revalidate = 600;

const URL_SITE = "https://cardapio-pedacinho.vercel.app";

function montarJsonLd(email: string, telefone: string, precoMin: number, precoMax: number) {
  const brl = (v: number) => `R$ ${v.toFixed(2).replace(".", ",")}`;
  return {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: "Restaurante Pedacinho do Céu",
    servesCuisine: ["Frutos do mar", "Culinária açoriana"],
    telephone: telefone,
    email,
    priceRange: `${brl(precoMin)} - ${brl(precoMax)}`,
    address: {
      "@type": "PostalAddress",
      streetAddress: "Praia do Pântano do Sul, 430",
      addressLocality: "Florianópolis",
      addressRegion: "SC",
      addressCountry: "BR",
    },
  };
}

export default async function Home() {
  const [{ secoes, conteudo }, reserva] = await Promise.all([dadosDoSite(), reservas()]);
  const { contatos, avisos, historia } = conteudo;
  const precos = secoes.flatMap((s) => s.grupos.flatMap((g) => g.itens.map((i) => i.price)));
  const jsonLd = montarJsonLd(
    contatos.email,
    contatos.telefone,
    precos.length ? Math.min(...precos) : 0,
    precos.length ? Math.max(...precos) : 0,
  );
  // No Canva o QR leva para a página "Nossa História"
  const qr = await QRCode.toString(`${URL_SITE}/#historia`, {
    type: "svg",
    margin: 1,
    color: { dark: "#000000", light: "#ffffff" },
  });

  return (
    <div className="cv">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <header className="cv-topo">
        <a href="#inicio" className="cv-topo-marca">Cardapio digital Pedacinho</a>
        <MenuTopo
          secoes={[
            ...secoes.map((s) => ({ href: `#${s.slug}`, rotulo: s.title })),
            { href: "#avisos", rotulo: "Avisos" },
          ]}
        />
      </header>

      <main id="inicio">
        {/* Capa */}
        <section className="cv-capa" aria-label="Capa">
          <Image src="/img/mural-capita.jpg" alt="" fill priority sizes="100vw" className="cv-capa-fundo" />
          <Image
            src="/img/logo.png"
            alt="Bar e Restaurante Pedacinho do Céu, Pântano do Sul"
            width={900}
            height={715}
            priority
            className="cv-capa-logo"
          />
          <h1 className="cv-script cv-capa-titulo">Cardápio</h1>
        </section>

        <div className="cv-azul">
          <section className="cv-intro">
            <h2 className="cv-script cv-intro-titulo">{conteudo.intro.titulo}</h2>
            <p className="cv-intro-texto">{conteudo.intro.texto}</p>
            <hr className="cv-linha-branca" />
          </section>

          {secoes.map((sec) => (
            <div key={sec.id}>
              <SecaoCardapio secao={sec} compacta={sec.slug === "petiscos"} />
              <FaixaFotos fotos={sec.fotos} />
            </div>
          ))}

          <section id="avisos" className="cv-avisos" aria-labelledby="avisos-titulo">
            <h2 id="avisos-titulo" className="cv-script cv-titulo">Avisos</h2>
            <ul>
              {avisos.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
              {reserva && (
                <li>
                  {reserva.texto}. <a href={RESERVAR} className="cv-reservar">Reservar mesa</a>
                </li>
              )}
              {reserva?.fechado && <li>{reserva.fechado}</li>}
              {reserva?.aviso && <li>{reserva.aviso}</li>}
            </ul>
          </section>
        </div>

        {/* Nossa História */}
        <section id="historia" aria-labelledby="historia-titulo">
          <div className="cv-capa cv-capa-historia">
            <Image src="/img/mural-historia.jpg" alt="" fill sizes="100vw" className="cv-capa-fundo" />
            <h2 id="historia-titulo" className="cv-script cv-capa-titulo">Nossa História</h2>
          </div>
          <div className="cv-azul cv-historia">
            {historia.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            {conteudo.historia_fecho && <p className="cv-historia-fecho">{conteudo.historia_fecho}</p>}
          </div>
        </section>

        {/* Contatos */}
        <section id="contatos" aria-labelledby="contatos-titulo">
          <div className="cv-capa cv-capa-contatos">
            <Image src="/img/mural-capita.jpg" alt="" fill sizes="100vw" className="cv-capa-fundo" />
            <h2 id="contatos-titulo" className="cv-script cv-capa-titulo">Contatos</h2>
          </div>
          <div className="cv-azul cv-contatos">
            <ul>
              <li>
                <IconeWhatsapp className="cv-ic" />
                <a href={contatos.whatsappLink} target="_blank" rel="noopener noreferrer">{contatos.telefone}</a>
              </li>
              <li>
                <IconeFacebook className="cv-ic" />
                <a href={contatos.facebookLink} target="_blank" rel="noopener noreferrer">{contatos.facebook}</a>
              </li>
              <li>
                <IconeInstagram className="cv-ic" />
                <a href={contatos.instagramLink} target="_blank" rel="noopener noreferrer">{contatos.instagram}</a>
              </li>
              <li className="cv-contato-menor">
                <IconeEmail className="cv-ic cv-ic-email" />
                <a href={`mailto:${contatos.email}`}>{contatos.email}</a>
              </li>
              <li className="cv-contato-menor">
                <IconeLocal className="cv-ic cv-ic-local" />
                <a href={contatos.mapaLink} target="_blank" rel="noopener noreferrer">{contatos.endereco}</a>
              </li>
              <li className="cv-contato-menor">
                <a href="/privacidade">Privacidade</a>
              </li>
            </ul>
            <div
              className="cv-qr"
              role="img"
              aria-label="QR code para a página Nossa História"
              dangerouslySetInnerHTML={{ __html: qr }}
            />
          </div>
        </section>
      </main>
      <ChatSistema />
    </div>
  );
}
