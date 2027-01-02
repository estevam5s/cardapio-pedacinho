import type { Metadata, Viewport } from "next";
import { Didact_Gothic, Montserrat, Playfair_Display, Water_Brush } from "next/font/google";
import "./globals.css";

// Substitutos livres das fontes do design original no Canva
// (Playlist Script, Now e Playfair Display).
const script = Water_Brush({
  variable: "--font-script",
  weight: "400",
  subsets: ["latin"],
});

const sans = Montserrat({
  variable: "--font-sans",
  subsets: ["latin"],
});

// Substituto livre da fonte "Now" usada nos itens do Canva
const corpo = Didact_Gothic({
  variable: "--font-corpo",
  weight: "400",
  subsets: ["latin"],
});

const serif = Playfair_Display({
  variable: "--font-serif",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Cardápio digital | Restaurante Pedacinho do Céu",
  description:
    "Cardápio do Restaurante Pedacinho do Céu, no Pântano do Sul, Florianópolis: petiscos, frutos do mar, pratos da casa, bebidas e sobremesas.",
  openGraph: {
    title: "Cardápio digital | Restaurante Pedacinho do Céu",
    description:
      "Peixes e frutos do mar no Pântano do Sul, Florianópolis. Confira o cardápio e os preços.",
    images: ["/img/logo.png"],
    locale: "pt_BR",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#282571",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${script.variable} ${sans.variable} ${serif.variable} ${corpo.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
