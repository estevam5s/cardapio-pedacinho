/**
 * Cardápio do Restaurante Pedacinho do Céu.
 * Fonte dos itens e preços: cardápio impresso, fotos de 25/12/2026.
 * Preços em reais. Para atualizar o cardápio, edite só este arquivo.
 */

export type Item = {
  nome: string;
  preco: number;
  /** Linha(s) de acompanhamento ou observação abaixo do nome. */
  descricao?: string;
  /** Observação curta ao lado do nome, ex.: "(Consulte opções)". */
  obs?: string;
  /** Mostra "Salada opcional, solicite ao garçom." */
  saladaOpcional?: boolean;
};

export type Grupo = {
  titulo?: string;
  itens: Item[];
  /** Linha sem preço no fim do grupo. */
  nota?: string;
};

export type Secao = {
  id: string;
  titulo: string;
  subtitulo?: string;
  grupos: Grupo[];
};

export const petiscos: Secao = {
  id: "petiscos",
  titulo: "Petiscos",
  grupos: [
    {
      itens: [
        { nome: "Caldinho de Feijão ou de Peixe", preco: 22 },
        { nome: "Espetinho de Camarão c/ Queijo", preco: 53 },
        { nome: "Posta de Peixe 4 UN", preco: 70 },
        { nome: "Pastel de Camarão UN", preco: 24 },
        { nome: "Pastel de Queijo UN", preco: 18 },
        { nome: "Pastel de Camarão c/ Queijo UN", preco: 26 },
        { nome: "Pastel de Cação UN", preco: 19 },
        { nome: "Pastel de Palmito UN", preco: 19 },
        { nome: "Pastel de Siri UN", preco: 24 },
        { nome: "Casquinha de Siri UN", preco: 28 },
        { nome: "Bolinho de Siri 4 UN", preco: 60 },
        { nome: "Bolinho de Bacalhau 6 UN", preco: 65 },
        { nome: "Fritas Porção", preco: 48 },
        { nome: "Isca de Peixe Porção", preco: 86 },
        { nome: "Filé de Espada Porção", preco: 98 },
        { nome: "Frango à Passarinho Porção", preco: 63 },
        { nome: "Mandioca Porção", preco: 45 },
        { nome: "Ostra in Natura 12 UN", preco: 58 },
        { nome: "Ostra Gratinada 12 UN", preco: 105 },
        { nome: "Lula à Dorê Porção", preco: 78 },
        { nome: "Camarão Alho e Óleo Porção", preco: 119 },
        { nome: "Camarão ao Bafo Porção", preco: 119 },
        { nome: "Camarão à Milanesa", preco: 139 },
        { nome: "Camarão Grelhado", preco: 184 },
        {
          nome: "Petiscos da Capitã*",
          preco: 254,
          descricao:
            "(Camarão à Milanesa, Lula à Dorê, Bolinho de Bacalhau, Isca de Peixe, Casquinha de Siri e Fritas) Para 2 pessoas",
        },
      ],
    },
  ],
};

export const bebidas: Secao = {
  id: "bebidas",
  titulo: "Bebidas",
  grupos: [
    {
      itens: [
        { nome: "Água Mineral com ou sem gás", preco: 7 },
        { nome: "Refrigerante", preco: 10 },
        { nome: "Suco Natural ou Polpa", preco: 14 },
        { nome: "Suco mix 2 frutas", preco: 16 },
      ],
    },
    {
      titulo: "Cervejas",
      itens: [
        { nome: "Brahma", preco: 17 },
        { nome: "Amstel, Original", preco: 24 },
        { nome: "Heineken", preco: 27 },
        { nome: "Cerveja Lata", preco: 10 },
        { nome: "Long Neck ou S/ Álcool", preco: 16 },
      ],
    },
    {
      titulo: "Caipiras",
      itens: [
        { nome: "Cachaça com Limão", preco: 30 },
        { nome: "Cachaça com Fruta", preco: 34, obs: "(Consulte opções)" },
        { nome: "Vodka/Bacardi, Steinhager com limão", preco: 34 },
        {
          nome: "Vodka/Bacardi/Steinhager com Fruta",
          preco: 36,
          obs: "(Consulte opções)",
        },
        { nome: "Caipirinha de Vinho", preco: 32 },
      ],
    },
    {
      titulo: "Doses",
      itens: [
        { nome: "Cachaça", preco: 5 },
        { nome: "Conhaque", preco: 14 },
        { nome: "Smirnoff, Martini", preco: 16 },
        { nome: "Steinhager, Campari", preco: 14 },
        { nome: "Tequila", preco: 23 },
        { nome: "Bacardi, Undenberg", preco: 14 },
        { nome: "Taça de Vinho Tinto/Branco", preco: 23 },
        { nome: "Passport", preco: 19 },
        { nome: "Johnnie Walker", preco: 24 },
      ],
      nota: "Vinhos e Espumantes (Consulte o garçom)",
    },
  ],
};

export const pratos: Secao = {
  id: "pratos",
  titulo: "Pratos da Casa",
  subtitulo: "Para 2 pessoas",
  grupos: [
    {
      itens: [
        {
          nome: "Peixe Frito em Posta",
          preco: 121,
          descricao: "Arroz, feijão e pirão de peixe",
          saladaOpcional: true,
        },
        {
          nome: "Filé de Espada à Milanesa",
          preco: 149,
          descricao: "Arroz, feijão e pirão de peixe",
          saladaOpcional: true,
        },
        {
          nome: "Risoto de Camarão",
          preco: 199,
          descricao: "Fritas e pirão de peixe",
          saladaOpcional: true,
        },
        {
          nome: "Frango à Milanesa",
          preco: 115,
          descricao: "Arroz, feijão e fritas",
          saladaOpcional: true,
        },
        {
          nome: "Camarão Grelhado da Capitã*",
          preco: 229,
          descricao: "Arroz, feijão e pirão de peixe",
          saladaOpcional: true,
        },
        {
          nome: "Camarão com Abóbora*",
          preco: 229,
          descricao: "Arroz e pirão de peixe",
          saladaOpcional: true,
        },
        {
          nome: "Peixe na Brasa ou Chapa",
          preco: 159,
          descricao: "Arroz, feijão e pirão de peixe",
          saladaOpcional: true,
        },
        {
          nome: "Filé de Espada ao Molho de Camarão",
          preco: 179,
          descricao: "Arroz, feijão e pirão de peixe",
          saladaOpcional: true,
        },
        {
          nome: "Camarão à Grega*",
          preco: 209,
          descricao:
            "3 espetinhos de camarão com queijo, arroz à grega e fritas",
          saladaOpcional: true,
        },
        {
          nome: "Camarão à Milanesa",
          preco: 199,
          descricao: "Arroz, feijão e pirão de peixe",
          saladaOpcional: true,
        },
        {
          nome: "Camarão com Catupiry*",
          preco: 239,
          descricao: "Arroz e fritas",
          saladaOpcional: true,
        },
        {
          nome: "Salada da Casa",
          preco: 74,
          descricao:
            "Alface, rúcula, beterraba, tomate, palmito, uva passa, cenoura, milho e azeitona",
        },
        {
          nome: "Lula Recheada da Capitã*",
          preco: 229,
          descricao: "Arroz, feijão e pirão de peixe",
          saladaOpcional: true,
        },
        {
          nome: "Linguado ao Molho de Camarão",
          preco: 219,
          descricao: "Arroz, feijão e pirão de peixe",
          saladaOpcional: true,
        },
        {
          nome: "Linguado ou Espada na Chapa",
          preco: 199,
          descricao: "Arroz, feijão e pirão de peixe",
          saladaOpcional: true,
        },
        {
          nome: "Moqueca de Garoupa*",
          preco: 229,
          descricao: "Arroz, fritas e pirão de peixe",
          saladaOpcional: true,
        },
        {
          nome: "Sequência de Camarão*",
          preco: 309,
          descricao:
            "Isca de peixe, camarão ao bafo, frito e à milanesa, casquinha de siri, bolinho de siri, bolinho de peixe e 1/2 almoço de filé ao molho de camarão",
        },
        {
          nome: "Strogonoff de Camarão",
          preco: 229,
          descricao: "Arroz e batata palha",
          saladaOpcional: true,
        },
        {
          nome: "Strogonoff de Frango",
          preco: 149,
          descricao: "Arroz e batata palha",
          saladaOpcional: true,
        },
        {
          nome: "PF do Pescador",
          preco: 69,
          descricao: "Peixe ou frango, arroz, feijão, salada e pirão de peixe",
        },
        {
          nome: "Prato Kids",
          preco: 55,
          descricao: "Peito de frango, arroz, feijão, cenoura e tomate",
        },
        {
          nome: "Porções Extras",
          preco: 20,
          descricao: "Arroz ou salada ou pirão ou feijão",
        },
        { nome: "Molho de Camarão", preco: 40 },
      ],
    },
  ],
};

export const sobremesas: Secao = {
  id: "sobremesas",
  titulo: "Sobremesas",
  grupos: [
    {
      itens: [
        { nome: "Picolé LosLos", preco: 18, descricao: "R$ 18,00, R$ 22,00 ou R$ 25,00, conforme o picolé" },
        { nome: "Petit Gateau", preco: 28 },
        { nome: "Café Espresso", preco: 9 },
      ],
    },
  ],
};

export const avisos = [
  "*Não servimos meia porção",
  "Pratos individuais 60% do valor.",
  "Taxa de serviço 10%",
  "Procon: 151",
  "Nossos pratos servem duas pessoas.",
  "Em caso de alergia ou intolerância a algum alimento, favor informar nossos atendentes.",
];

export const historia = [
  "Há mais de 30 anos, Dona Zenaide, mãe solo com oito filhos pequenos para educar, armou um quiosque de frente para o mar, no canto mais belo da praia, e começou a vender seus quitutes como fonte de renda familiar.",
  "Aprendeu, com a sua mãe, a tradicional culinária ilhéu e, do seu pai, herdou a arte de pescar - tornando-se a única mulher pescadora de tainha do Pântano do Sul.",
  "Em uma manhã, sentada à beira da praia, Dona Zenaide admirava o mar verde turquesa e o céu de um azul profundo, um lindo cenário! Meditando sobre essa beleza, surgiu o nome do que seria - não mais a sua barraca de quitutes e sim o seu “Pedacinho do Céu” - um pequeno restaurante que somaria a fartura de peixes e frutos do mar, pescados ali mesmo, logo em frente, com a habilidade única de dar cor e sabor a esses alimentos, através do amor praticado em tudo o que ela se propunha a fazer.",
  "O Pedacinho do Céu tornou-se o grande navio dessa Capitã, como é conhecida carinhosamente a Dona Zenaide. Navio onde ela comanda seus pratos saborosos com o mesmo afeto que atende, pessoalmente, aos seus clientes - contando velhas histórias e recitando poemas com muita simpatia e um bom humor incomparável.",
  "Graças a toda essa energia e disposição de vida, Dona Zenaide e seu Pedacinho do Céu, juntos enfrentaram muitas adversidades ao longo desses anos. A maior delas, um incêndio em 2017, levou ao chão toda a estrutura do restaurante, sobrando apenas parte do seu quepe de Capitã e muita história pra contar. Dona Zenaide não se abalou e não se deixou derrotar em momento algum.",
  "Graças à comunidade, amigos, clientes, familiares, desconhecidos e ao apoio da mídia, o Pedacinho do Céu foi totalmente reconstruído e segue como uma referência gastronômica no sul da ilha.",
  "Essa é um pouquinho da nossa história e agora você fará parte dela!",
];

export const contatos = {
  telefone: "(48)3237-7280",
  telefoneLink: "tel:+554832377280",
  whatsappLink: "https://wa.me/554832377280",
  instagram: "@pedacinhodoceurestaurante",
  instagramLink: "https://www.instagram.com/pedacinhodoceurestaurante/",
  facebook: "@restaurantepedacinho",
  facebookLink: "https://www.facebook.com/restaurantepedacinho",
  email: "restpedacinhodoceu@gmail.com",
  endereco: "Praia do Pântano do Sul, 430 - Pântano do Sul, Florianópolis",
  mapaLink:
    "https://www.google.com/maps/search/?api=1&query=Restaurante+Pedacinho+do+C%C3%A9u+P%C3%A2ntano+do+Sul+Florian%C3%B3polis",
};

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatarPreco(valor: number) {
  // Intl usa espaço não separável entre "R$" e o número; mantém assim.
  return brl.format(valor);
}
