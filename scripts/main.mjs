import { MOD, THEMES, STATUS, getQuest, isQuest, canSee, stageProgress, syncPins } from "./data.mjs";
import { initSocket } from "./socket.mjs";
import { QuestBook } from "./book.mjs";
import { QuestPanel, createQuest } from "./panel.mjs";

const e = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const questOf = (note) => {
  const entry = note?.document?.entry;
  return entry && isQuest(entry) ? entry : null;
};

Hooks.once("init", () => {
  game.settings.register(MOD, "theme", {
    name: "Tema padrão das quests", scope: "world", config: true, type: String, default: "generico",
    choices: Object.fromEntries(Object.entries(THEMES).map(([k, v]) => [k, v.label]))
  });
  game.settings.register(MOD, "customIcons", {
    name: "Ícones personalizados por status", scope: "world", config: false, type: Object, default: {}
  });
  game.modules.get(MOD).api = { createQuest, openPanel: () => QuestPanel.toggle(), QuestBook };
});

Hooks.once("ready", () => {
  initSocket();
  patchNoteClick();
});

// Botões nos controles da cena (camada de Notas).
Hooks.on("getSceneControlButtons", (controls) => {
  const notes = controls.notes;
  if (!notes?.tools) return;
  notes.tools.rqPanel = {
    name: "rqPanel", title: "Painel de Quests", icon: "rq-tool rq-tool-panel", button: true, order: 90,
    onChange: () => QuestPanel.toggle()
  };
  if (game.user.isGM) notes.tools.rqNew = {
    name: "rqNew", title: "Nova quest", icon: "rq-tool rq-tool-new", button: true, order: 91,
    onChange: () => createQuest()
  };
});

// Clique simples no pin abre o livro da quest.
function patchNoteClick() {
  const Note = foundry.canvas.placeables.Note;
  const left = Note.prototype._onClickLeft;
  Note.prototype._onClickLeft = function (event) {
    const entry = questOf(this);
    if (entry && !game.keyboard.isModifierActive("Shift")) { QuestBook.open(entry); return; }
    return left.call(this, event);
  };
  const left2 = Note.prototype._onClickLeft2;
  Note.prototype._onClickLeft2 = function (event) {
    if (questOf(this)) return;
    return left2.call(this, event);
  };
}

// Resumo ao passar o mouse + destaque dos pins da mesma quest.
let tip, lines;
Hooks.on("hoverNote", (note, hovered) => {
  const entry = questOf(note);
  tip?.remove(); tip = null;
  lines?.destroy(); lines = null;
  for (const n of canvas.notes.placeables) n.alpha = 1;
  if (!hovered || !entry) return;
  const q = getQuest(entry);
  const p = stageProgress(q);
  const lastNote = [...q.notes].reverse().find(n => !n.private || n.author === game.user.id || game.user.isGM);
  tip = document.createElement("div");
  tip.className = `rq-tip rq-theme-${q.theme} rq-status-${q.status}`;
  tip.innerHTML = `<img src="modules/${MOD}/assets/emblems/${q.emblem}.svg" alt=""><div>
    <strong>${e(q.title)}</strong>
    <small>${STATUS[q.status]}${p.total > 1 ? ` · ${p.done}/${p.total}` : ""}${q.clock.enabled ? ` · ⏱ ${q.clock.value}/${q.clock.size}` : ""}</small>
    ${lastNote?.text ? `<em>“${e(lastNote.text.slice(0, 120))}”</em>` : ""}</div>`;
  document.body.appendChild(tip);
  const pt = canvas.stage.worldTransform.apply({ x: note.x, y: note.y });
  const r = canvas.app.view.getBoundingClientRect();
  tip.style.left = `${r.left + pt.x + 30}px`;
  tip.style.top = `${r.top + pt.y - 20}px`;

  const siblings = canvas.notes.placeables.filter(n => n.visible && n.document.entryId === entry.id);
  if (siblings.length < 2) return;
  for (const n of canvas.notes.placeables) n.alpha = siblings.includes(n) ? 1 : 0.35;
  lines = new PIXI.Graphics();
  lines.lineStyle(4, 0xf4d27a, 0.8);
  siblings.forEach((n, i) => { if (i) { lines.moveTo(siblings[i - 1].x, siblings[i - 1].y); lines.lineTo(n.x, n.y); } });
  canvas.notes.addChildAt(lines, 0);
});

// Mantém livro, painel e pins em dia.
Hooks.on("updateJournalEntry", (entry, changes) => {
  if (!isQuest(entry)) return;
  QuestBook.refresh(entry.id);
  QuestPanel.refresh();
});
Hooks.on("deleteJournalEntry", () => QuestPanel.refresh());
Hooks.on("userConnected", () => QuestPanel.refresh());
// Quando um jogador entra no mundo, o mestre recalcula permissões (novos usuários).
Hooks.on("createUser", () => { if (game.user.isGM) for (const j of game.journal.filter(isQuest)) syncPins(j, getQuest(j)); });
