// Painel lateral: lista as quests, filtra por status e leva a câmera ao pin.
import { MOD, STATUS, allQuests, getQuest, canSee, stageProgress, defaultQuest, saveQuest } from "./data.mjs";
import { QuestBook, panToObjective } from "./book.mjs";
import { svgHeader } from "./ui.mjs";

const { ApplicationV2 } = foundry.applications.api;
const e = (s) => foundry.utils.escapeHTML(String(s ?? ""));

export class QuestPanel extends ApplicationV2 {
  static instance;
  static toggle() {
    this.instance ??= new this();
    return this.instance.rendered ? this.instance.close() : this.instance.render({ force: true });
  }
  static refresh() { if (this.instance?.rendered) this.instance.render(); }

  filter = "todas";

  static DEFAULT_OPTIONS = {
    id: "rpg-quest-panel",
    classes: ["rpg-quest", "rq-panel"],
    window: { title: "Quests", resizable: true },
    position: { width: 320, height: 560, top: 80, left: 120 }
  };

  async _renderFrame(o) { const f = await super._renderFrame(o); svgHeader(f); return f; }

  async _renderHTML() {
    const list = allQuests()
      .filter(j => game.user.isGM || canSee(getQuest(j).vis))
      .filter(j => this.filter === "todas" || getQuest(j).status === this.filter)
      .map(j => {
        const q = getQuest(j), p = stageProgress(q);
        return `<li class="rq-row rq-status-${q.status}" data-id="${j.id}">
          <img src="modules/${MOD}/assets/emblems/${q.emblem}.svg" alt="">
          <div><strong>${e(q.title)}</strong><small>${STATUS[q.status]}${p.total > 1 ? ` · ${p.done}/${p.total}` : ""}${q.clock.enabled ? ` · ⏱ ${q.clock.value}/${q.clock.size}` : ""}</small></div>
          <button type="button" class="rq-mini" data-open="${j.id}" title="Abrir">📖</button>
        </li>`;
      }).join("");
    return `<div class="rq-filters">${["todas", ...Object.keys(STATUS)].map(k =>
      `<button type="button" data-f="${k}" class="${this.filter === k ? "on" : ""}">${k === "todas" ? "Todas" : STATUS[k]}</button>`).join("")}</div>
      <ul class="rq-list">${list || `<li class="rq-empty">Nenhuma quest.</li>`}</ul>
      ${game.user.isGM ? `<button type="button" class="rq-new" data-new>+ Nova quest</button>` : ""}`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    content.querySelectorAll("[data-f]").forEach(b => b.addEventListener("click", () => { this.filter = b.dataset.f; this.render(); }));
    content.querySelectorAll("[data-open]").forEach(b => b.addEventListener("click", ev => { ev.stopPropagation(); QuestBook.open(game.journal.get(b.dataset.open)); }));
    content.querySelectorAll(".rq-row").forEach(r => r.addEventListener("click", () => {
      const j = game.journal.get(r.dataset.id), q = getQuest(j);
      const o = q.stages[q.stage]?.objectives.find(x => game.user.isGM || canSee(x.vis)) ?? q.stages.flatMap(s => s.objectives)[0];
      if (o) panToObjective(j, o.id); else QuestBook.open(j);
    }));
    content.querySelector("[data-new]")?.addEventListener("click", () => createQuest());
  }
}

export async function createQuest() {
  const q = defaultQuest();
  let folder = game.folders.find(f => f.type === "JournalEntry" && f.getFlag(MOD, "root"));
  folder ??= await Folder.create({ name: "Quests", type: "JournalEntry", flags: { [MOD]: { root: true } } });
  const entry = await JournalEntry.create({ name: q.title, folder: folder.id, ownership: { default: 0 }, flags: { [MOD]: { quest: q } } });
  await saveQuest(entry, q);
  const app = await QuestBook.open(entry);
  app.edit = true; app.render();
  return entry;
}
