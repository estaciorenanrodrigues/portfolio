// Roteiro da abertura cinematográfica: "Ideias ganham forma na interface."
// Cada capítulo ocupa uma faixa do progresso da rolagem (0 a 1).
// Os textos ficam em HTML sobre o canvas, nunca desenhados dentro da cena.

export interface FilmChapter {
  id: string;
  label: string;
  title: string;
  text: string;
  range: [number, number];
}

export const FILM_CHAPTERS: FilmChapter[] = [
  {
    id: "ideia",
    label: "A ideia",
    title: "Toda interface começa com uma ideia.",
    text: "Um cursor piscando, um problema real e uma pergunta: como isso deve funcionar para quem usa?",
    range: [0, 0.2],
  },
  {
    id: "codigo",
    label: "O código",
    title: "A ideia vira código.",
    text: "React, Next.js, Vue, Angular ou React Native: a linguagem muda; o cuidado com cada detalhe, não.",
    range: [0.2, 0.4],
  },
  {
    id: "estrutura",
    label: "A estrutura",
    title: "O código ganha estrutura.",
    text: "Arquitetura por domínio, componentes reutilizáveis, permissões e dados que se conectam.",
    range: [0.4, 0.6],
  },
  {
    id: "interface",
    label: "A interface",
    title: "E a estrutura ganha forma na tela.",
    text: "Produtos reais de gestão, agronegócio, inteligência artificial e monitoramento.",
    range: [0.6, 0.8],
  },
];

/** Início do último capítulo: apresentação, foto e chamadas para ação. */
export const FINAL_START = 0.8;

/** Quadro usado como fundo estático quando o movimento reduzido está ativo. */
export const STATIC_FRAME = 0.9;

/** Telas dos trabalhos que aparecem no capítulo "A interface" (versões leves). */
export const FILM_SCREENS = [
  "/media/film/gaspec.webp",
  "/media/film/supria.webp",
  "/media/film/3con.webp",
  "/media/film/orion-2.0.webp",
  "/media/film/manfing.webp",
];

/** Itens da régua de capítulos e o ponto da rolagem para onde cada um leva. */
export const FILM_RAIL = [
  { label: "A ideia", at: 0 },
  { label: "O código", at: 0.27 },
  { label: "A estrutura", at: 0.47 },
  { label: "A interface", at: 0.67 },
  { label: "Assinatura", at: 1 },
];
