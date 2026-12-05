# Cardápio digital Pedacinho do Céu

Recriação em Next.js do cardápio digital do Restaurante Pedacinho do Céu (Pântano do Sul, Florianópolis), feito antes no Canva.

- Layout, cores e fotos: tirados da captura do site no Canva (`../PROMPT.md`, `../assets`).
- Itens e preços: `../Cardapio_12_2025.pdf` (cardápio de dezembro de 2025).

## Rodar

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

## Atualizar o cardápio

Todos os itens, preços, avisos, a história e os contatos ficam em `src/data/cardapio.ts`.
Mude o arquivo e publique de novo. Os preços são números (`preco: 115`) e aparecem formatados como `R$ 115,00`.

## Estrutura

```
src/app/page.tsx              página única: capa, cardápio, história, contatos
src/app/globals.css           estilos (azul #282571, amarelo #FAF016)
src/components/SecaoCardapio  lista de itens com preço
src/components/FaixaFotos     faixa amarela com fotos
src/data/cardapio.ts          dados do cardápio
public/img/                   fotos e logo (otimizadas a partir da captura)
```

## Fontes

O original usa fontes licenciadas do Canva (Playlist Script e Now). Aqui elas foram trocadas por equivalentes livres do Google Fonts: Kaushan Script (títulos), Montserrat (itens) e Playfair Display (textos).
