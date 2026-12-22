import { MOD, FLAG, emblemSrc } from "./core/const.mjs";
import { t, read, normalize, isQuest, allQuests, canSee, createQuest, migrateAll, restore, dropNotes, listNotes } from "./core/store.mjs";
import { patchNotes, bindPinHooks, refreshPins, flyPin, focusPin, placePins } from "./core/pins.mjs";
import { QuestDoc } from "./ui/doc.mjs";
import { QuestEditor } from "./ui/editor.mjs";
import { QuestPanel, newQuest } from "./ui/panel.mjs";
import { renderTracker } from "./ui/tracker.mjs";
import { playFx } from "./ui/fx.mjs";
import { toast, icon, esc } from "./ui/dom.mjs";

const redraw = (id) => { QuestDoc.refresh(id); QuestEditor.refresh(id); QuestPanel.refresh(); renderTracker(); refreshPins(id); };

Hooks.once("init", init);
export function init() {
  const reg = (key, data) => game.settings.register(MOD, key, data);
  const shown = (key, scope, type, def, extra = {}) => reg(key, { name: `RQ.Config.${key}.nome`, hint: `RQ.Config.${key}.dica`, scope, config: true, type, default: def, ...extra });
  shown("tracker", "client", Boolean, true, { onChange: () => renderTracker() });
  shown("sound", "client", Boolean, true);
  shown("textSize", "client", Number, 1, { range: { min: 0.8, max: 1.4, step: 0.05 }, onChange: () => QuestDoc.refresh() });
  reg("trackerOpen", { scope: "client", config: false, type: Boolean, default: true });
  reg("trackerPos", { scope: "client", config: false, type: Object, default: {} });
  reg("docZoom", { scope: "client", config: false, type: Number, default: 1 });
  reg("pinsOn", { scope: "client", config: false, type: Boolean, default: false });
  reg("defaults", { scope: "world", config: false, type: Object, default: {} });
  reg("ownPins", { scope: "world", config: false, type: Object, default: {}, onChange: async () => {
    if (game.user.isActiveGM ?? game.user === game.users.activeGM) for (const j of allQuests()) if (read(j).look.pinSet === "proprio") await restore(j, read(j));
    allQuests().forEach(j => redraw(j.id));
  } });
  game.keybindings.register(MOD, "panel", { name: "RQ.Config.atalho", editable: [{ key: "KeyQ", modifiers: ["Shift"] }], onDown: () => { QuestPanel.toggle(); return true; } });

  // Abrir o diário da quest por qualquer caminho (barra lateral, link @UUID…) abre o documento.
  const proto = CONFIG.JournalEntry.documentClass.prototype;
  let owner = proto, desc = null;
  while (owner && !(desc = Object.getOwnPropertyDescriptor(owner, "sheet"))) owner = Object.getPrototypeOf(owner);
  if (desc?.get) Object.defineProperty(proto, "sheet", { configurable: true, get() { return isQuest(this) ? questSheet(this) : desc.get.call(this); } });
  patchNotes();
  bindPinHooks((entry) => QuestDoc.show(entry));
  game.modules.get(MOD).api = { panel: () => QuestPanel.toggle(), newQuest, open: (e) => QuestDoc.show(e), edit: (e, tab) => QuestEditor.show(e, tab), focus: focusPin, place: placePins, createQuest };
}
/** O mínimo que o Foundry espera de uma ficha. */
const questSheet = (entry) => ({
  get rendered() { return !!QuestDoc.open.get(entry.id)?.rendered; },
  render: async () => QuestDoc.show(entry), close: async (o) => QuestDoc.open.get(entry.id)?.close(o),
  bringToFront: () => QuestDoc.open.get(entry.id)?.bringToFront(), bringToTop: () => QuestDoc.open.get(entry.id)?.bringToFront(),
  maximize: async () => {}, setPosition: () => {}, get element() { return QuestDoc.open.get(entry.id)?.element ?? null; }
});

const played = new Set();
/** Toca a animação uma única vez, só para quem vê a quest. */
function animate(j, q) {
  if (!q?.play?.id || played.has(q.play.id) || !canSee(q.vis)) return;
  played.add(q.play.id);
  const run = () => {
    playFx(q, q.play.kind).catch(e => console.error(`${MOD} | animação`, e));
    if (q.play.kind === "etapa" && q.play.to) flyPin(j, q.play.from, q.play.to);
  };
  if (!document.hidden) return run();
  // Aba em segundo plano: espera a pessoa voltar, em vez de tocar para ninguém.
  document.addEventListener("visibilitychange", function back() { if (!document.hidden) { document.removeEventListener("visibilitychange", back); run(); } });
}

const known = new Map();          // o que este usuário já conhecia de cada quest
function snapshot(entry) {
  const q = read(entry), see = canSee(q.vis);
  return { see, dicas: see ? q.hints.filter(h => canSee(h.vis)).length : 0, npcs: see ? q.npcs.filter(n => canSee(n.vis)).length : 0, paginas: see ? q.pages.filter(p => canSee(p.vis)).length : 0 };
}

Hooks.once("ready", ready);
export async function ready() {
  if (game.user === game.users.activeGM) await migrateAll().catch(e => console.error(`${MOD} | migração`, e));
  allQuests().forEach(j => { known.set(j.id, snapshot(j)); const p = read(j).play; if (p?.id) played.add(p.id); });
  // Sem esta opção do Foundry os pins só aparecem na camada de notas; ligamos uma vez.
  if (!game.settings.get(MOD, "pinsOn")) {
    await game.settings.set(MOD, "pinsOn", true);
    if (!game.settings.get("core", "notesDisplayToggle")) await game.settings.set("core", "notesDisplayToggle", true);
  }
  game.socket.on(`module.${MOD}`, (m) => {
    if (!game.users.get(m?.from)?.isGM) return;
    const j = game.journal.get(m.entryId); if (!j) return;
    if (m.type === "open") QuestDoc.show(j);
    if (m.type === "fx") setTimeout(() => animate(j, normalize(m.quest)), 600);     // dá tempo de a gravação chegar primeiro
  });
  renderTracker(); refreshPins();
}

// ---------- Botões nos controles da cena e no diário ----------
Hooks.on("getSceneControlButtons", (controls) => {
  for (const layer of ["tokens", "notes"]) {
    const tools = controls[layer]?.tools; if (!tools) continue;
    tools.rqPanel = { name: "rqPanel", title: "RQ.Painel.titulo", icon: "rq-tool rq-tool-panel", button: true, order: 90, onChange: () => QuestPanel.toggle() };
    if (game.user.isGM && layer === "notes") tools.rqNew = { name: "rqNew", title: "RQ.Quest.nova", icon: "rq-tool rq-tool-new", button: true, order: 91, onChange: () => newQuest() };
  }
});
Hooks.on("renderJournalDirectory", (app, el) => {
  const root = el instanceof HTMLElement ? el : el?.[0], bar = root?.querySelector(".header-actions, .action-buttons");
  if (!bar || root.querySelector(".rq-side")) return;
  const b = document.createElement("button");
  b.type = "button"; b.className = "rq-side"; b.innerHTML = `${icon("disponivel")}<span>${esc(t("Painel.titulo"))}</span>`;
  b.addEventListener("click", () => QuestPanel.show()); bar.append(b);
});

// ---------- Tudo em dia, em todos os clientes ----------
Hooks.on("createJournalEntry", (j) => { if (isQuest(j)) { news(j); redraw(j.id); } });
Hooks.on("updateJournalEntry", (j, changes, options) => {
  if (!isQuest(j)) return;
  const mine = changes.flags?.[MOD] || changes.ownership || changes.name;
  if (!mine) return;
  const q = read(j);
  if (changes.flags?.[MOD]?.[FLAG]?.play?.id) animate(j, q);       // antes de tudo: nada adiante pode impedi-la
  if (!canSee(q.vis)) QuestDoc.open.get(j.id)?.close();
  if (!options?.rq?.silent) news(j); else known.set(j.id, snapshot(j));
  redraw(j.id);
  if (game.user.isGM && changes.name && changes.name !== q.title && game.user === game.users.activeGM && !changes.flags?.[MOD]?.[FLAG])
    restore(j, { ...q, title: changes.name });      // renomeou pela barra lateral
});
Hooks.on("deleteJournalEntry", (j) => {
  if (!isQuest(j)) return;
  known.delete(j.id); QuestDoc.open.get(j.id)?.close(); QuestEditor.open.get(j.id)?.close(); QuestPanel.refresh(); renderTracker();
  if (game.user === game.users.activeGM) dropNotes(j.id);
});
Hooks.on("updateUser", (u, changes) => {
  const notes = changes.flags?.[MOD]?.notes; if (!notes) return;
  for (const k of Object.keys(notes)) QuestDoc.refresh(k.replace(/^-=/, ""));
  if (u.id === game.user.id) return;
  for (const [id, list] of Object.entries(notes)) {
    const j = game.journal.get(id), fresh = list && Object.entries(list).find(([k, n]) => n?.text && Date.now() - (n.at ?? 0) < 10000 && !k.startsWith("-="));
    if (!fresh || !j || !canSee(read(j)?.vis) || !listNotes(id).some(n => n.id === fresh[0])) continue;
    toast({ title: t("Aviso.nota", { nome: u.name }), text: read(j).title, img: emblemSrc(read(j).emblem), ms: 4500, onClick: () => QuestDoc.show(j, { section: "notas" }) });
  }
});
Hooks.on("createUser", () => { if (game.user === game.users.activeGM) allQuests().forEach(j => restore(j, read(j))); });
Hooks.on("updateActor", (a, c) => { if (!("name" in c || "img" in c)) return; for (const j of allQuests()) if (read(j).npcs.some(n => n.uuid === a.uuid)) { QuestDoc.refresh(j.id); QuestEditor.refresh(j.id); } });
for (const h of ["createNote", "deleteNote", "updateNote"]) Hooks.on(h, (n) => { if (n.flags?.[MOD]?.objective) QuestEditor.refresh(n.entryId); });
Hooks.on("canvasReady", () => refreshPins());
Hooks.on("rpgQuestPanel", renderTracker);

/** Avisa o jogador quando o mestre revela algo novo para ele. */
function news(j) {
  const a = known.get(j.id) ?? { see: false, dicas: 0, npcs: 0, paginas: 0 }, b = snapshot(j), q = read(j);
  known.set(j.id, b);
  if (game.user.isGM || !b.see) return;
  const say = (k, section) => toast({ title: t(`Aviso.${k}`), text: q.title, img: emblemSrc(q.emblem), ms: 8000, onClick: () => QuestDoc.show(j, { section }) });
  if (!a.see) say("quest"); else if (b.dicas > a.dicas) say("dica", "dicas"); else if (b.npcs > a.npcs) say("npc", "npcs"); else if (b.paginas > a.paginas) say("pagina");
}
