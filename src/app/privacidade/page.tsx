import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacidade | Cardápio do Pedacinho do Céu",
  description: "O que o cardápio digital do Restaurante Pedacinho do Céu guarda e para quê.",
};

const partes: [string, string][] = [
  ["Só para ler o cardápio", "Você não precisa informar nada. O cardápio não usa cookies com quem visita, nem ferramentas de propaganda."],
  ["Registros técnicos", "A empresa que hospeda a página (Vercel) registra dados técnicos do acesso, como o endereço de IP e o horário, para manter o serviço no ar e seguro."],
  ["Chat", "O que você escrever, os arquivos que mandar e o e-mail, se você deixar, servem para responder e retomar o assunto. Ficam no servidor de atendimento de quem cuida do site (Chatwoot, na Contabo, fora do Brasil). Não mande senha nem documento."],
  ["Equipe do restaurante", "Quem entra no painel do cardápio tem uma conta, e um cookie mantém essa pessoa conectada. Ele não é usado com os clientes."],
  ["Links para fora", "WhatsApp, Instagram, Facebook e mapa abrem os serviços dessas empresas, que seguem as próprias regras."],
];

export default function Privacidade() {
  return (
    <main style={{ maxWidth: "42rem", margin: "0 auto", padding: "2.5rem 1.25rem 6rem", color: "#282571", fontFamily: "var(--font-sans), sans-serif", lineHeight: 1.65 }}>
      <Link href="/" style={{ textDecoration: "underline" }}>Voltar ao cardápio</Link>
      <h1 style={{ fontSize: "2rem", fontWeight: 700, lineHeight: 1.2, margin: "1.5rem 0 0.25rem" }}>Privacidade</h1>
      <p>Atualizada em 30 de dezembro de 2026.</p>
      {partes.map(([titulo, texto]) => (
        <section key={titulo} style={{ marginTop: "1.5rem" }}>
          <h2 style={{ fontSize: "1.15rem", fontWeight: 700 }}>{titulo}</h2>
          <p>{texto}</p>
        </section>
      ))}
      <section style={{ marginTop: "1.5rem" }}>
        <h2 style={{ fontSize: "1.15rem", fontWeight: 700 }}>Seus direitos</h2>
        <p>
          Você pode pedir para ver, corrigir ou apagar o que mandou no chat, como garante a Lei Geral de Proteção de Dados. Escreva para{" "}
          <a href="mailto:restpedacinhodoceu@gmail.com" style={{ textDecoration: "underline" }}>restpedacinhodoceu@gmail.com</a>. As reservas têm regras próprias, na{" "}
          <a href="https://www.restpedacinhodoceu.com.br/privacidade" style={{ textDecoration: "underline" }}>política do site do restaurante</a>.
        </p>
      </section>
    </main>
  );
}
