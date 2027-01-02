import type { NextConfig } from "next";

// Medidor, botão de topo e chat vêm do Portal e do Chatwoot; o mapa, do Google. Origem nova precisa entrar aqui.
const csp =
  "default-src 'self'; script-src 'self' 'unsafe-inline' https://sistemas.estevamsouza.com.br https://chat.estevamsouza.com.br; style-src 'self' 'unsafe-inline' https://sistemas.estevamsouza.com.br https://chat.estevamsouza.com.br; img-src 'self' data: blob: https:; font-src 'self' data: https://chat.estevamsouza.com.br; connect-src 'self' https://sistemas.estevamsouza.com.br https://chat.estevamsouza.com.br wss://chat.estevamsouza.com.br; frame-src 'self' https://chat.estevamsouza.com.br https://www.google.com; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: {
      // fotos enviadas pelo painel (até 5 MB)
      bodySizeLimit: "6mb",
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
