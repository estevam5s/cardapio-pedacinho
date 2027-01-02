<div align="center">

<img src="public/img/logo.png" alt="Bar e Restaurante Pedacinho do Céu" width="160" />

# Cardápio digital Pedacinho do Céu

**O cardápio do Bar e Restaurante Pedacinho do Céu, no Pântano do Sul (Florianópolis), no ar e editável pelo próprio restaurante.**

Recriação em Next.js do cardápio que antes era um site do Canva: mesmo layout, mesmas cores e fotos, agora com um
**painel administrativo** para trocar preços, marcar itens esgotados, reajustar o cardápio inteiro e editar os textos
sem depender de ninguém. Os dados ficam no **Postgres do Neon** e as fotos no storage S3 do Neon.

[Cardápio no ar](https://cardapio.restpedacinhodoceu.com.br) · [Painel](https://cardapio.restpedacinhodoceu.com.br/admin) · [Design original no Canva](https://www.canva.com/design/DAEwG-zH_V8/lOWLoNLC7qNkLbx3xmKxiw/view?website)

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript_5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Neon](https://img.shields.io/badge/Neon_Postgres-00E599?style=flat-square&logo=postgresql&logoColor=black)
![Zod](https://img.shields.io/badge/Zod_4-3E67B1?style=flat-square&logo=zod&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)

</div>

> **Vai continuar o projeto (pessoa ou agente de IA)?** Leia [Como funciona em 30 segundos](#como-funciona-em-30-segundos),
> [Estrutura do repositório](#estrutura-do-repositório) e [Problemas comuns](#problemas-comuns) antes da primeira mudança.
> O site público imita o Canva medida a medida: mexer no CSS sem conferir em 375 px e 1440 px quebra o layout.

---

## Sumário

1. [Em números](#em-números)
2. [Como funciona em 30 segundos](#como-funciona-em-30-segundos)
3. [Funcionalidades](#funcionalidades)
4. [Layout e responsividade](#layout-e-responsividade)
5. [Arquitetura](#arquitetura)
6. [Stack](#stack)
7. [Estrutura do repositório](#estrutura-do-repositório)
8. [Banco de dados](#banco-de-dados)
9. [Rotas](#rotas)
10. [Segurança](#segurança)
11. [Configuração e segredos](#configuração-e-segredos)
12. [Rodar localmente](#rodar-localmente)
13. [Publicar](#publicar)
14. [Testes e checklist de entrega](#testes-e-checklist-de-entrega)
15. [Problemas comuns](#problemas-comuns)
16. [Perguntas frequentes](#perguntas-frequentes)
17. [Histórico de versões](#histórico-de-versões)
18. [Licença](#licença)

---

## Em números

Conferidos no código e no site no ar em 12/12/2026.

| Item | Quantidade |
|---|---|
| Itens no cardápio publicado | 74, em 4 seções (Petiscos, Bebidas, Pratos da Casa, Sobremesas) |
| Grupos dentro das seções | Cervejas, Caipiras e Doses (em Bebidas) |
| Telas do painel | 12 (login, visão geral, itens, novo item, editar item, reajuste de preços, seções, editar seção, textos do site, histórico, backup, minha conta) |
| Tabelas no Postgres | 9 |
| Status possíveis de um item | 3 (No cardápio, Esgotado, Oculto) |
| Formatos de backup | 2 (JSON completo e CSV) |
| Fotos e imagens do site | 19 em `public/img`, mais as enviadas pelo painel |
| Larguras testadas | 320, 375, 690, 800 e 1440 px, sem rolagem lateral |

---

## Como funciona em 30 segundos

1. O cliente lê o QR Code na mesa e abre `cardapio.restpedacinhodoceu.com.br`, uma página só: capa, cardápio, avisos, Nossa História e contatos.
2. A página é gerada no servidor a partir do banco (Neon) e fica em cache. Cada mudança feita no painel **revalida** a página na hora;
   o cache de 1 h é só uma rede de segurança.
3. O restaurante entra em `/admin`, troca preço, marca "Esgotado hoje", reordena, sobe fotos e edita os textos. Toda ação fica no **Histórico**.
4. Se o banco não responder, o site mostra o cardápio de reserva de `src/data/cardapio.ts` em vez de uma página de erro.

---

## Funcionalidades

### Site público

| Recurso | O que faz |
|---|---|
| Página única no layout do Canva | Capa com o mural e o logo, abertura, seções com títulos em letra script amarela, faixas amarelas de fotos, avisos, Nossa História e contatos |
| Menu do topo | No computador: "Cardápio" e "Nossa História", com o item ativo acompanhando a rolagem. No celular: botão **Menu** que abre a lista das seções (Petiscos, Bebidas, Pratos da Casa, Sobremesas, Avisos, Nossa História, Contatos) e fecha sozinho ao escolher |
| Itens | Nome, preço, descrição, observação, "salada opcional", foto em miniatura, selo **Destaque da casa** e **Esgotado hoje** (preço riscado) |
| Contatos | WhatsApp, Facebook, Instagram, e-mail e endereço com link para o mapa, mais um QR Code gerado no servidor |
| SEO | Título e descrição, Open Graph com o logo, dados estruturados `Restaurant` (schema.org) com faixa de preço calculada dos itens reais |
| Acessibilidade | Foco visível amarelo, `aria-label` nos menus e no QR, rolagem suave desligada para quem pede menos animação |

### Painel administrativo (`/admin`)

| Tela | O que faz |
|---|---|
| Visão geral | Itens no ar, esgotados, ocultos, preço médio, números por seção, faixas de preço, últimas mudanças |
| Itens do cardápio | Busca sem acento, filtros, ordenação, preço editável na própria lista, status, destaque, subir/descer, duplicar, excluir, ações em lote, CSV |
| Item | Todos os campos, foto (storage do Neon), prévia ao vivo, histórico de preços com motivo |
| Reajuste de preços | Porcentagem ou valor fixo, por cardápio inteiro, seção, grupo ou seleção; arredondamento; prévia; desfazer |
| Seções e fotos | Ordem e visibilidade das seções, grupos (Cervejas, Doses...), fotos da faixa amarela, zona de perigo para excluir |
| Textos do site | Abertura, avisos, Nossa História, contatos |
| Histórico | Auditoria de tudo: quem, o quê, quando e IP |
| Backup | Baixar JSON completo ou CSV; restaurar de um JSON (transação: com erro, nada muda) |
| Minha conta | Troca de senha (encerra as outras sessões), aparência e últimos acessos |

Status de um item: **No cardápio** (normal), **Esgotado** (aparece riscado com o selo "Esgotado hoje") e **Oculto** (some do site).

---

## Layout e responsividade

O Canva desenha numa "tela" fixa que escala com a janela. Para ficar igual, todas as medidas do site público são escritas em
`calc(N * var(--u))`, onde `--u` vale 1 px do design original medido a 1470 px de largura (`src/app/globals.css`).

| Largura | Comportamento |
|---|---|
| Acima de 700 px | Réplica do Canva: `--u = 100vw / 1470`, colunas e posições do original (QR à direita dos contatos, 4 fotos por faixa) |
| Até 700 px | Escala maior para ficar legível (`--u = min(100vw / 760, 0.6px)`), margens laterais de 18 px, faixas de fotos em 2 colunas, menu do topo vira o botão **Menu** |
| Contatos no celular | Tamanho fixo e legível (`clamp(15px, 4.4vw, 19px)`), ícones de 30 px e quebra de linha nos @ e e-mails longos, QR à direita embaixo |
| Até 360 px | Marca do topo menor para caber ao lado do botão Menu |

Regra para quem mexer: depois de qualquer mudança de CSS, conferir em **375 px** e **1440 px** que não há rolagem lateral
(`document.documentElement.scrollWidth` igual à largura da janela).

---

## Arquitetura

```
 Cliente no celular (QR da mesa)          Restaurante (/admin)
              │ HTTPS                              │ HTTPS + cookie de sessão (JWT, httpOnly)
              ▼                                    ▼
 ┌──────────────────────────────────────────────────────────────────┐
 │ Vercel: Next.js 16 (App Router)                                  │
 │  /            Server Component, ISR, revalidado a cada mudança   │
 │  /admin/*     proxy.ts barra quem não tem sessão; cada página e  │
 │               Server Action confere a sessão de novo no banco    │
 │  /api/img/*   entrega as fotos enviadas pelo painel (cache 1 ano)│
 └───────────────┬───────────────────────────────┬──────────────────┘
                 │ SQL (@neondatabase/serverless) │ S3 (aws-sdk)
                 ▼                                ▼
     ┌───────────────────────┐        ┌──────────────────────────┐
     │ Neon Postgres         │        │ Storage S3 do Neon       │
     │ itens, seções, preços,│        │ fotos de itens e seções  │
     │ textos, admin, logs   │        │ (nome = uuid)            │
     └───────────────────────┘        └──────────────────────────┘
```

**Princípios**

- **Uma página só para o cliente.** Rápida, em cache, sem JavaScript pesado: o único componente de cliente do site público é o menu do topo.
- **O painel nunca confia só no cookie.** O `proxy.ts` faz a checagem rápida; a versão da sessão é conferida no banco em toda página e ação.
- **Nada some sem rastro.** Mudança de preço grava o preço antigo, o novo e o motivo; toda ação vai para o `audit_log`.
- **Site nunca cai por causa do banco.** Sem banco, entra o cardápio de reserva.

---

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | Next.js 16 (App Router, Server Components, Server Actions, ISR), React 19, TypeScript 5 |
| Estilo | CSS próprio em `globals.css` (site público) e `admin.css` (painel), Tailwind CSS 4, lucide-react, motion |
| Fontes | Google Fonts livres no lugar das do Canva: Water Brush (títulos, pincel seco como a Playlist Script; 1,18x maior para igualar a largura), Didact Gothic (itens), Playfair Display (abertura), Montserrat |
| Banco | Neon Postgres via `@neondatabase/serverless` |
| Fotos | Storage S3 do Neon via `@aws-sdk/client-s3` |
| Login | bcryptjs (senha), jose (JWT da sessão), zod (validação dos formulários) |
| Outros | `qrcode` (QR dos contatos, gerado no servidor) |
| Hospedagem | Vercel |

---

## Estrutura do repositório

```
cardapio-pedacinho/
├── db/schema.sql                 schema do Postgres (idempotente)
├── scripts/setup-db.ts           cria as tabelas, importa o cardápio e cria/atualiza o admin
├── next.config.ts                cabeçalhos de segurança, noindex no painel, limite de upload
├── public/img/                   logo, murais das capas e fotos das faixas
└── src/
    ├── app/
    │   ├── page.tsx              página pública: capa, cardápio, avisos, história, contatos
    │   ├── globals.css           estilos do site público (azul #282571, amarelo #FAF016)
    │   ├── layout.tsx            fontes, metadados e Open Graph
    │   ├── api/img/[...key]/     entrega das fotos enviadas pelo painel
    │   └── admin/
    │       ├── login/            tela e ação de login (bloqueio por conta e por IP)
    │       ├── acoes.ts          Server Actions do painel
    │       ├── admin.css         design do painel
    │       └── (painel)/         visão geral, itens, preços, seções, conteúdo, histórico, backup, conta
    ├── components/
    │   ├── MenuTopo.tsx          menu do topo (links no computador, botão Menu no celular)
    │   ├── SecaoCardapio.tsx     lista de itens com preço
    │   ├── FaixaFotos.tsx        faixa amarela com 4 fotos
    │   ├── Icones.tsx            ícones dos contatos
    │   └── admin/                shell, cabeçalho, confirmação, toast, componentes de interface
    ├── data/cardapio.ts          cardápio de reserva e fonte da importação inicial (12/2025)
    ├── lib/                      db, menu, auth, session, audit, s3, util
    └── proxy.ts                  barra /admin sem sessão
```

---

## Banco de dados

`db/schema.sql` é idempotente (rodar de novo é seguro).

| Tabela | Para quê |
|---|---|
| `sections` | Seções do cardápio (slug, título, subtítulo, ordem, visível) |
| `menu_groups` | Grupos dentro da seção (Cervejas, Caipiras, Doses), com nota |
| `items` | Itens: nome, preço, descrição, observação, salada opcional, status, destaque, tags, foto, ordem |
| `item_price_history` | Cada mudança de preço com valor antigo, novo, motivo e quem mudou |
| `section_photos` | Fotos das faixas amarelas |
| `site_settings` | Textos do site (abertura, avisos, Nossa História, contatos) em JSON |
| `admin_users` | Usuários do painel, versão da sessão, tentativas e bloqueio |
| `login_attempts` | Tentativas de login por e-mail e IP |
| `audit_log` | Histórico de tudo que foi feito no painel |

---

## Rotas

| Rota | Acesso | O que é |
|---|---|---|
| `/` | público | Cardápio |
| `/api/img/{itens\|secoes}/{uuid}.{jpg\|png\|webp}` | público | Fotos enviadas pelo painel; qualquer outro caminho dá 404 |
| `/admin/login` | público | Login do painel |
| `/admin`, `/admin/itens`, `/admin/itens/novo`, `/admin/itens/{id}` | sessão | Visão geral e itens |
| `/admin/precos`, `/admin/secoes`, `/admin/secoes/{id}`, `/admin/conteudo` | sessão | Preços, seções e textos |
| `/admin/historico`, `/admin/backup`, `/admin/backup/exportar?formato=json\|csv`, `/admin/conta` | sessão | Auditoria, backup e conta |

---

## Segurança

| Camada | Controle |
|---|---|
| Senha | bcrypt; troca de senha encerra as outras sessões (`session_version`) |
| Sessão | JWT em cookie httpOnly, 8 h; conferida no banco em toda página e Server Action |
| Força bruta | Bloqueio de 15 min após 5 senhas erradas na conta, e por IP após 20 tentativas |
| Uploads | JPG, PNG e WebP até 5 MB, validados pela assinatura do arquivo (não só pela extensão); nome sorteado (uuid) |
| Cabeçalhos | HSTS com preload, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` |
| Painel | `noindex, nofollow` e `Cache-Control: no-store` em `/admin` |
| Auditoria | Quem, o quê, quando e IP de toda ação, na tela Histórico |
| Backup | Restaurar roda numa transação: se algo falhar, nada muda |

Segredo vazado (banco, storage, `AUTH_SECRET`): troque na hora no Neon e na Vercel. Trocar o `AUTH_SECRET` derruba todas as sessões.

---

## Configuração e segredos

Variáveis em `.env.local` (fora do git) e em **Vercel → Settings → Environment Variables**. Nunca no repositório.

| Variável | Para quê |
|---|---|
| `DATABASE_URL` | Postgres do Neon (pooled), usado pelo site e pelo painel |
| `DATABASE_URL_UNPOOLED` | Conexão direta, usada pelo `setup-db.ts` |
| `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `S3_BUCKET` | Storage das fotos |
| `AUTH_SECRET` | Assina o JWT da sessão do painel |

Arquivos locais que **nunca** vão para o git (já no `.gitignore`): `.env*`, `ADMIN-CREDENCIAIS.md` (login do painel),
`key-github.md` e `.vercel`. Antes de cada commit: `git diff --cached | grep -E "ghp_|gho_|npg_|postgres://"` não pode achar nada.

---

## Rodar localmente

Requisitos: Node 20+.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

Banco do zero (cria as tabelas, importa o cardápio 12/2025 só se o banco estiver vazio e cria/atualiza o admin):

```bash
ADMIN_EMAIL=... ADMIN_PASSWORD='...' node --env-file=.env.local scripts/setup-db.ts
```

---

## Publicar

```bash
npm run lint && npx tsc --noEmit && npm run build
git add <arquivos> && git commit -m "..." && git push
vercel --prod --yes
curl -s -o /dev/null -w "%{http_code}\n" https://cardapio.restpedacinhodoceu.com.br/            # 200
curl -s -o /dev/null -w "%{http_code}\n" https://cardapio.restpedacinhodoceu.com.br/admin       # 307 (vai para o login)
```

Disco FAT/exFAT (pendrive): o macOS cria arquivos `._*` ao lado de cada arquivo. Eles estão no `.gitignore` e no
`.vercelignore`; para limpar: `find . -name '._*' -type f -delete`. Rode também `git config core.fileMode false`, senão o git
mostra todos os arquivos como modificados só pela permissão.

---

## Testes e checklist de entrega

1. `npx tsc --noEmit` e `npm run lint` sem erro.
2. `npm run build` sem erro.
3. Site público em **320, 375 e 1440 px**: sem rolagem lateral, menu do celular abre, leva à seção e fecha.
4. Painel: login, editar um preço, conferir que o site mudou e que o Histórico registrou.
5. Publicar e conferir `/` 200 e `/admin` redirecionando para o login sem sessão.

---

## Problemas comuns

| Sintoma | Causa e solução |
|---|---|
| Mudei no painel e o site não mudou | A ação não chamou `revalidatePath("/")`; toda Server Action nova precisa revalidar |
| Site mostrando o cardápio antigo de 12/2025 | O banco não respondeu e entrou a reserva de `src/data/cardapio.ts`: confira `DATABASE_URL` na Vercel |
| Foto enviada não aparece | Caminho fora do padrão `itens/` ou `secoes/` + uuid dá 404 de propósito; confira as variáveis `AWS_*` e `S3_BUCKET` |
| Login bloqueado | 5 senhas erradas bloqueiam a conta por 15 min; espere ou rode o `setup-db.ts` com a senha nova |
| Texto saindo da tela no celular | Medida em `--u` grande demais para o celular: ajuste dentro do `@media (max-width: 700px)` e confira em 375 px |
| `git status` com tudo modificado | Permissões do disco FAT: `git config core.fileMode false` |
| Arquivos `._*` em todo lugar | Lixo do macOS em disco FAT: `find . -name '._*' -type f -delete` |

---

## Perguntas frequentes

**Por que não usar o próprio Canva?**
O Canva não deixa o restaurante trocar um preço sem abrir o design, não marca item esgotado e não guarda histórico. Aqui o
visual é o mesmo e a edição é por formulário.

**As fontes são as mesmas do Canva?**
Não. O original usa fontes licenciadas do Canva (Playlist Script e Now). Aqui elas foram trocadas por equivalentes livres do
Google Fonts: Water Brush (no lugar da Playlist Script), Didact Gothic, Playfair Display e Montserrat.

**De onde vieram os itens e preços?**
Do cardápio impresso de dezembro de 2025, importado pelo `setup-db.ts`. Depois disso, a fonte da verdade é o banco.

**Mais de uma pessoa pode usar o painel?**
Sim, cada uma com o seu usuário em `admin_users` (crie com o `setup-db.ts`). O Histórico mostra quem fez cada mudança.

---

## Histórico de versões

| Data | Mudança |
|---|---|
| 12/12/2026 | Títulos com a fonte Water Brush, mais parecida com a Playlist Script do Canva |
| 12/12/2026 | Site responsivo no celular: botão Menu com as seções, contatos sem estourar a tela, escala limitada em telas médias; README novo |
| 05/12/2026 | Painel admin no design system Corbel |
| 05/12/2026 | Enquadramento das fotos das capas igual ao Canva |
| 05/12/2026 | Site público igual ao layout do Canva |
| 05/12/2026 | Painel administrativo com banco Neon |
| 05/12/2026 | Primeira versão do cardápio digital em Next.js |

---

## Licença

Software proprietário. Todos os direitos reservados. Uso restrito ao titular do repositório e a quem ele autorizar.
Marca, logo, fotos e textos pertencem ao Bar e Restaurante Pedacinho do Céu.

## Testes e cópia

O trabalho é feito em `estevam5s/cardapio-pedacinho`. A cada push, um serviço próprio copia o repositório para [sistemas-saas-restaurante](https://github.com/sistemas-saas-restaurante) em segundos, e lá o fluxo [`CI`](.github/workflows/ci.yml) roda testes, compilação e procura por segredos. A cópia é de mão única: não edite na organização. Push não publica o sistema.
