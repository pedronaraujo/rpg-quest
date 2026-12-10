// Temas visuais são independentes do sistema de jogo: o menu só os agrupa
// por sistema (Sistema > Tema). Qualquer pin ou suporte pode ser usado em
// qualquer mundo.
// Modelo de dados: cada quest é um JournalEntry com flags["rpg-quest"].quest.
// Cada objetivo tem uma JournalEntryPage própria; a permissão da página
// controla quem vê o pin daquele objetivo (revelação por jogador).
export const MOD = "rpg-quest";
export const OWN = CONST.DOCUMENT_OWNERSHIP_LEVELS;

export const STATUS = {
  disponivel: "Disponível",
  andamento: "Em andamento",
  concluida: "Concluída",
  falhou: "Falhou"
};
export const EMBLEMS = ["espada", "chave", "lua", "coroa", "olho", "estrela", "caveira", "torre"];
export const PIN_SETS = {
  generico: { label: "Genérico (provisório)", ext: "svg", theme: null },
  "daggerheart-brasao": { label: "Brasão heroico", ext: "png", theme: "daggerheart" },
  "daggerheart-pergaminho": { label: "Selo de pergaminho", ext: "png", theme: "daggerheart" },
  "daggerheart-lanterna": { label: "Lanterna de viagem", ext: "png", theme: "daggerheart" },
  "daggerheart-moeda": { label: "Moeda gravada", ext: "png", theme: "daggerheart" },
  "cityofmist-alfinete": { label: "Alfinete de quadro", ext: "png", theme: "cityofmist" },
  "cityofmist-neon": { label: "Placa de rua neon", ext: "png", theme: "cityofmist" },
  "cityofmist-distintivo": { label: "Distintivo de detetive", ext: "png", theme: "cityofmist" },
  "cityofmist-celular": { label: "Pin de celular", ext: "png", theme: "cityofmist" },
  "litm-pedra": { label: "Pedra rúnica", ext: "png", theme: "litm" },
  "litm-lanterna": { label: "Lanterna de névoa", ext: "png", theme: "litm" },
  "litm-placa": { label: "Placa de madeira", ext: "png", theme: "litm" },
  "litm-amuleto": { label: "Amuleto de folclore", ext: "png", theme: "litm" },
  "eem-bolota": { label: "Bolota de carvalho", ext: "png", theme: "eem" },
  "eem-cogumelo": { label: "Cogumelo de casinha", ext: "png", theme: "eem" },
  "eem-folha": { label: "Folha de mapa", ext: "png", theme: "eem" },
  "eem-pena": { label: "Pena de passarinho", ext: "png", theme: "eem" }
};
export const ROLES = ["Contratante", "Informante", "Aliado", "Suspeito", "Alvo", "Adversário"];

export const THEMES = {
  generico:  { label: "Genérico", supports: ["generico-livro"] },
  daggerheart: { label: "Daggerheart", supports: ["daggerheart-livro", "daggerheart-pergaminho", "daggerheart-cartaz", "daggerheart-carta"] },
  cityofmist: { label: "City of Mist", supports: ["cityofmist-pasta", "cityofmist-caderno", "cityofmist-quadro", "cityofmist-celular", "cityofmist-computador"] },
  litm: { label: "Legend in the Mist", supports: ["litm-caderno", "litm-pergaminho", "litm-tabua", "litm-carta"] },
  eem: { label: "Land of Eem", supports: ["eem-livro", "eem-diario", "eem-carta"] }
};
// Suportes com arte aprovada têm "img"; os demais usam o visual provisório em CSS.
// "closed: true" quando existe a arte da versão fechada (assets/supports/<chave>-fechado.webp).
export const SUPPORTS = {
  "generico-livro": { label: "Livro simples", spread: true },
  "daggerheart-livro": { label: "Livro aberto", spread: true, img: true, closed: true },
  "daggerheart-pergaminho": { label: "Pergaminho enrolado", spread: false, img: true, closed: true },
  "daggerheart-cartaz": { label: "Cartaz de missões", spread: false, img: true },
  "daggerheart-carta": { label: "Carta", spread: false, img: true, closed: true },
  "cityofmist-pasta": { label: "Pasta de arquivo", spread: true, img: true, closed: true },
  "cityofmist-caderno": { label: "Caderno de detetive", spread: true, img: true, closed: true },
  "cityofmist-quadro": { label: "Quadro de pistas", spread: false, img: true },
  "cityofmist-celular": { label: "Celular", spread: false, img: true, screen: true, closed: true },
  "cityofmist-computador": { label: "Computador", spread: false, img: true, screen: true, closed: true },
  "litm-caderno": { label: "Caderno de couro", spread: true, img: true, closed: true },
  "litm-pergaminho": { label: "Pergaminho de folclore", spread: false, img: true, closed: true },
  "litm-tabua": { label: "Tábua entalhada", spread: false, img: true },
  "litm-carta": { label: "Carta", spread: false, img: true, closed: true },
  "eem-livro": { label: "Livro ilustrado", spread: true, img: true, closed: true },
  "eem-diario": { label: "Diário de explorador", spread: true, img: true, closed: true },
  "eem-carta": { label: "Carta de folha", spread: false, img: true, closed: true }
};
export const FONTS = {
  "Signika": "Padrão do Foundry",
  "Caveat": "Caveat (manuscrita)", "Kalam": "Kalam (manuscrita)", "Homemade Apple": "Homemade Apple (manuscrita)",
  "IM Fell English": "IM Fell English (livro antigo)", "Cinzel": "Cinzel (livro antigo)",
  "MedievalSharp": "MedievalSharp (medieval)", "Uncial Antiqua": "Uncial Antiqua (medieval)",
  "Special Elite": "Special Elite (máquina de escrever)", "Courier Prime": "Courier Prime (máquina de escrever)"
};
const FONT_DEFAULTS = {
  generico: { title: "Cinzel", body: "IM Fell English", notes: "Caveat" },
  daggerheart: { title: "Cinzel", body: "IM Fell English", notes: "Caveat" },
  cityofmist: { title: "Special Elite", body: "Courier Prime", notes: "Kalam" },
  litm: { title: "Uncial Antiqua", body: "IM Fell English", notes: "Homemade Apple" },
  eem: { title: "MedievalSharp", body: "IM Fell English", notes: "Kalam" }
};
export const defaultFonts = (theme) => ({ ...(FONT_DEFAULTS[theme] ?? FONT_DEFAULTS.generico) });
export const FX = {
  falha: { fogo: "Fogo", punhal: "Punhal", rasgo: "Rasgo" },
  sucesso: { selo: "Selo de cera", iluminada: "Página iluminada", estandarte: "Estandarte" },
  etapa: { virar: "Página virando" }
};

export const id = () => foundry.utils.randomID();
export const vis = (all = false) => ({ all, users: [] });

export function canSee(v, user = game.user) {
  if (user.isGM) return true;
  if (!v) return true;
  return v.all || v.users.includes(user.id);
}

export function defaultQuest(title = "Nova quest") {
  const theme = game.settings.get(MOD, "theme");
  return {
    title, description: "", descVis: vis(), vis: vis(),
    status: "disponivel", emblem: EMBLEMS[Math.floor(Math.random() * EMBLEMS.length)],
    theme, support: THEMES[theme].supports[0],
    pinSet: Object.keys(PIN_SETS).find(k => PIN_SETS[k].theme === theme) ?? "generico",
    fonts: defaultFonts(theme),
    stage: 0,
    stages: [{ id: id(), title: "Etapa 1", objectives: [] }],
    clock: { enabled: false, size: 6, value: 0 },
    npcs: [], hints: [], notes: [],
    pages: ["capa", "npcs", "dicas", "anotacoes"],
    customPages: [],
    fx: { falha: "fogo", sucesso: "selo", etapa: "virar",
      frases: { falha: "A missão fracassou.", sucesso: "Missão cumprida!", etapa: "A jornada continua..." },
      sons: { falha: "sounds/lock.wav", sucesso: "sounds/notify.wav", etapa: "sounds/drums.wav" } }
  };
}

export const getQuest = (entry) => entry?.getFlag(MOD, "quest");
export const isQuest = (entry) => !!getQuest(entry);
export const allQuests = () => game.journal.filter(isQuest);

/** Formato inferido da estrutura (parte 3 da especificação). */
export function questFormat(q) {
  const multi = q.stages.length > 1;
  const counter = q.stages.some(s => s.objectives.length > 1);
  if (multi && counter) return "Etapas com contador";
  if (multi) return "Em etapas";
  if (counter) return "Com contador";
  return "Simples";
}
export function stageProgress(q) {
  const s = q.stages[q.stage];
  if (!s) return { done: 0, total: 0 };
  return { done: s.objectives.filter(o => o.done).length, total: s.objectives.length };
}

export function pinIcon(q, obj) {
  let st = q.status;
  if (obj?.done && st !== "falhou") st = "concluida";
  const custom = game.settings.get(MOD, "customIcons")?.[st];
  if (custom) return custom;
  const set = PIN_SETS[q.pinSet] ? q.pinSet : "generico";
  return `modules/${MOD}/assets/pins/${set}/${st}-${q.emblem}.${PIN_SETS[set].ext}`;
}

/** Grava a quest (somente o mestre grava; jogadores pedem via socket). */
export async function saveQuest(entry, quest) {
  await entry.setFlag(MOD, "quest", quest);
  await syncPins(entry, quest);
}

/** Sincroniza permissões das páginas (revelação) e ícones dos pins. */
export async function syncPins(entry, q) {
  const qVis = q.vis ?? vis();
  const users = game.users.filter(u => !u.isGM);
  // Quest inteira
  const ownership = { default: qVis.all ? OWN.OBSERVER : OWN.NONE };
  for (const u of users) if (qVis.users.includes(u.id)) ownership[u.id] = OWN.OBSERVER;
  if (!foundry.utils.objectsEqual(ownership, entry.ownership)) await entry.update({ ownership }, { diff: false, recursive: false });

  const pageUpdates = [];
  q.stages.forEach((s, si) => s.objectives.forEach(o => {
    const page = entry.pages.get(o.pageId);
    if (!page) return;
    const reachable = si <= q.stage;
    const own = { default: OWN.NONE };
    if (reachable) {
      // O pin só aparece para quem vê a quest E o objetivo.
      if (o.vis?.all && qVis.all) own.default = OWN.OBSERVER;
      else for (const u of users) if (canSee(qVis, u) && canSee(o.vis, u)) own[u.id] = OWN.OBSERVER;
    }
    pageUpdates.push({ _id: page.id, ownership: own });
  }));
  if (pageUpdates.length) await entry.updateEmbeddedDocuments("JournalEntryPage", pageUpdates, { diff: false, recursive: false });

  for (const scene of game.scenes) {
    const upd = [];
    for (const n of scene.notes) {
      if (n.entryId !== entry.id) continue;
      const obj = q.stages.flatMap(s => s.objectives).find(o => o.pageId === n.pageId);
      const src = pinIcon(q, obj);
      if (n.texture.src !== src || n.text !== q.title) upd.push({ _id: n.id, "texture.src": src, text: q.title });
    }
    if (upd.length) await scene.updateEmbeddedDocuments("Note", upd);
  }
}

/** <option>s agrupadas por sistema (optgroup), para os menus Sistema > Tema. */
export function groupedOptions(items, current, groupOf) {
  const groups = {};
  for (const [k, v] of Object.entries(items)) (groups[groupOf(k, v) ?? "generico"] ??= []).push([k, v]);
  return Object.entries(groups).map(([g, list]) => `<optgroup label="${THEMES[g]?.label ?? g}">${
    list.map(([k, v]) => `<option value="${k}" ${k === current ? "selected" : ""}>${v.label}</option>`).join("")}</optgroup>`).join("");
}
export function supportTheme(key) {
  return Object.keys(THEMES).find(t => THEMES[t].supports.includes(key));
}
