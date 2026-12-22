// Catálogo do módulo: status, emblemas, conjuntos de pins, suportes, fontes e
// animações. Os textos visíveis ficam em lang/*.json (chave = RQ.<grupo>.<id>).
export const MOD = "rpg-quest";
export const PATH = `modules/${MOD}`;
export const FLAG = "data";       // JournalEntry.flags["rpg-quest"].data
export const SCHEMA = 2;

export const STATUS = ["disponivel", "andamento", "concluida", "falhou"];
export const EMBLEMS = ["espada", "chave", "lua", "coroa", "olho", "estrela", "caveira", "torre"];
export const ROLES = ["contratante", "informante", "aliado", "suspeito", "alvo", "adversario"];
export const SYSTEMS = ["daggerheart", "cityofmist", "litm", "eem"];
export const PIN_SIZES = { p: 0.8, m: 1.1, g: 1.6 };

export const PIN_SETS = {
  "daggerheart-brasao": "daggerheart", "daggerheart-pergaminho": "daggerheart",
  "daggerheart-lanterna": "daggerheart", "daggerheart-moeda": "daggerheart",
  "cityofmist-alfinete": "cityofmist", "cityofmist-neon": "cityofmist",
  "cityofmist-distintivo": "cityofmist", "cityofmist-celular": "cityofmist",
  "litm-pedra": "litm", "litm-lanterna": "litm", "litm-placa": "litm", "litm-amuleto": "litm",
  "eem-bolota": "eem", "eem-cogumelo": "eem", "eem-folha": "eem", "eem-pena": "eem"
};

// Geometria medida em % da arte. Cada página é [esquerda, topo, largura, altura].
// fs: corpo do texto em % da largura da arte. turn: como a página troca.
// closed: arte fechada, com título [x, y, largura, rotação, corpo, altura máxima] e
// emblema [x, y, largura, rotação], ambos medidos pelo centro.
export const SUPPORTS = {
  "daggerheart-livro": { sys: "daggerheart", ratio: 1600 / 1076, turn: "leaf", tone: "paper", fs: 1.72,
    pages: [[8, 7, 38, 74], [54, 7, 35, 74]],
    closed: { ratio: 1000 / 1421, title: [51.2, 28.4, 40, 0, 6, 15.5], emblem: [51, 58, 22, 0], tone: "gold" } },
  "daggerheart-pergaminho": { sys: "daggerheart", ratio: 1000 / 1332, turn: "sheet", tone: "paper", fs: 2.75,
    pages: [[15, 13, 67, 71]],
    closed: { ratio: 1400 / 450, title: [68.4, 74, 18.5, 8, 2.1, 28], emblem: [50.7, 30, 4.6, 0], tone: "wax" } },
  "daggerheart-cartaz": { sys: "daggerheart", ratio: 1000 / 1375, turn: "sheet", tone: "paper", fs: 2.75,
    pages: [[15, 12, 68, 75]] },
  "daggerheart-carta": { sys: "daggerheart", ratio: 1000 / 1315, turn: "sheet", tone: "paper", fs: 2.75,
    pages: [[14, 10, 68, 70]],
    closed: { ratio: 1400 / 995, title: [50, 21.5, 54, 0, 4, 20], emblem: [50, 52.9, 9, 0], tone: "wax" } },

  "cityofmist-pasta": { sys: "cityofmist", ratio: 1600 / 1149, turn: "leaf", tone: "paper", fs: 1.62,
    pages: [[6, 11, 38, 78], [56, 34, 36, 57]],
    closed: { ratio: 1000 / 1353, title: [48, 36, 64, 0, 7, 24], emblem: [48, 60, 20, 0], tone: "ink" } },
  "cityofmist-caderno": { sys: "cityofmist", ratio: 1600 / 1009, turn: "leaf", tone: "paper", fs: 1.62,
    pages: [[11.5, 8, 33.5, 80], [58, 8, 31, 80]],
    closed: { ratio: 1000 / 1055, title: [47, 35, 52, 0, 6.4, 26], emblem: [47, 60, 18, 0], tone: "cream" } },
  "cityofmist-quadro": { sys: "cityofmist", ratio: 1600 / 1201, turn: "fade", tone: "paper", fs: 1.72,
    pages: [[32.5, 19, 33.5, 62]] },
  "cityofmist-celular": { sys: "cityofmist", ratio: 1000 / 1694, turn: "slide", tone: "screen", fs: 3.7,
    pages: [[19, 11.8, 62.5, 79]],
    closed: { screen: true, ratio: 1000 / 1694, title: [50, 40, 58, 0, 6.2, 17], emblem: [50, 57, 22, 0], lock: [50, 23, 11], hint: [50, 84], tone: "screen" } },
  "cityofmist-computador": { sys: "cityofmist", ratio: 1000 / 739, turn: "slide", tone: "terminal", fs: 1.95,
    pages: [[24, 19.5, 52.5, 53]],
    closed: { screen: true, ratio: 1000 / 739, title: [50.3, 39, 46, 0, 3.6, 14], emblem: [50.3, 53, 9.5, 0], lock: [50.3, 26, 5], hint: [50.3, 68], tone: "terminal" } },

  "litm-caderno": { sys: "litm", ratio: 1600 / 1070, turn: "leaf", tone: "paper", fs: 1.72,
    pages: [[9, 8, 30, 80], [54, 8, 35.5, 80]],
    closed: { ratio: 1000 / 1211, title: [46, 24, 56, 0, 6.4, 24], emblem: [46, 72, 18, 0], tone: "gold" } },
  "litm-pergaminho": { sys: "litm", ratio: 1000 / 1406, turn: "sheet", tone: "paper", fs: 2.75,
    pages: [[20, 21, 60, 70]],
    closed: { ratio: 1000 / 604, title: [46.7, 88, 11, 9, 1.75, 11], emblem: [47.6, 77, 5, 9], tone: "ink" } },
  "litm-tabua": { sys: "litm", ratio: 1000 / 1305, turn: "fade", tone: "paper", fs: 2.75,
    pages: [[21.5, 46, 57, 38]] },
  "litm-carta": { sys: "litm", ratio: 1000 / 1400, turn: "sheet", tone: "paper", fs: 2.8,
    pages: [[11, 8, 77, 73]],
    closed: { ratio: 1000 / 655, title: [46, 29, 62, 0, 5, 30], emblem: [84.4, 67.5, 8, 0], tone: "seal" } },

  "eem-livro": { sys: "eem", ratio: 1600 / 1188, turn: "leaf", tone: "paper", fs: 1.65,
    pages: [[12, 13.5, 30.5, 66], [57.5, 13.5, 30.5, 66]],
    closed: { ratio: 1000 / 1547, title: [52, 37, 42, 0, 5.6, 20], emblem: [52, 56, 16, 0], tone: "leaf" } },
  "eem-diario": { sys: "eem", ratio: 1600 / 1141, turn: "leaf", tone: "paper", fs: 1.65,
    pages: [[7, 7, 36, 80], [58, 7, 32.5, 48]],
    closed: { ratio: 1000 / 1382, title: [55, 23, 60, 0, 6.4, 22], emblem: [55, 72, 16, 0], tone: "cream" } },
  "eem-carta": { sys: "eem", ratio: 1600 / 969, turn: "fade", tone: "paper", fs: 1.62,
    pages: [[27, 19, 50, 62]],
    closed: { ratio: 1000 / 757, title: [36.5, 22, 31, 14, 4.6, 19], emblem: [67, 73, 8, 14], tone: "leaf" } }
};

// k corrige a altura aparente de cada letra para todas parecerem do mesmo corpo.
export const FONTS = {
  "Caveat": { k: 1.28, group: "manuscrita" }, "Kalam": { k: 0.96, group: "manuscrita" },
  "Homemade Apple": { k: 0.8, group: "manuscrita" },
  "IM Fell English": { k: 1.08, group: "livro" }, "Cinzel": { k: 0.9, group: "livro" },
  "MedievalSharp": { k: 1, group: "medieval" }, "Uncial Antiqua": { k: 0.88, group: "medieval" },
  "Special Elite": { k: 0.92, group: "maquina" }, "Courier Prime": { k: 0.96, group: "maquina" }
};
export const LOOKS = {
  daggerheart: { support: "daggerheart-livro", pinSet: "daggerheart-brasao", fonts: { title: "Cinzel", body: "IM Fell English", notes: "Caveat" } },
  cityofmist: { support: "cityofmist-pasta", pinSet: "cityofmist-alfinete", fonts: { title: "Special Elite", body: "Courier Prime", notes: "Kalam" } },
  litm: { support: "litm-caderno", pinSet: "litm-pedra", fonts: { title: "Uncial Antiqua", body: "IM Fell English", notes: "Homemade Apple" } },
  eem: { support: "eem-diario", pinSet: "eem-bolota", fonts: { title: "MedievalSharp", body: "IM Fell English", notes: "Kalam" } }
};

export const FX = {
  falha: ["fogo", "punhal", "rasgo"],
  sucesso: ["selo", "iluminada", "estandarte"],
  etapa: ["virar"]
};
export const FIXED_SECTIONS = ["resumo", "npcs", "dicas", "notas"];

export const emblemSrc = (name) => `${PATH}/assets/emblems/${name}.svg`;
export const supportSrc = (key, closed) => `${PATH}/assets/supports/${key}${closed ? "-fechado" : ""}.webp`;
export const thumbSrc = (key) => `${PATH}/assets/thumbs/${key}.webp`;
/** Caminho absoluto, seguro dentro de CSS (url() em CSS resolve a partir da folha de estilo). */
export const route = (p) => /^(https?:|data:|blob:)/.test(p) ? p : new URL(p.startsWith("/") ? p : foundry.utils.getRoute(p), location.origin).href;
