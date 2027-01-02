import type { Metadata } from "next";
import { Urbanist } from "next/font/google";
import "./admin.css";

// Fonte do design system Corbel
const painel = Urbanist({ variable: "--font-painel", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "Painel | Pedacinho do Céu",
  robots: { index: false, follow: false },
};

export default function AdminRoot({ children }: LayoutProps<"/admin">) {
  return <div className={`${painel.variable} min-h-screen`}>{children}</div>;
}
