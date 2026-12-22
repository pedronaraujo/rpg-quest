// Painel de quests: a porta de entrada do módulo. Lista, busca, filtra, leva a
// câmera ao pin, abre o documento e dá ao mestre os controles rápidos da mesa.
import { MOD, STATUS } from "../core/const.mjs";
import { t, read, visibleQuests, progress, canSee, visState } from "../core/store.mjs";
import * as ops from "../core/ops.mjs";
import { pinSrc, focusPin, highlight, pinsOf, placePins } from "../core/pins.mjs";
import { QuestDoc } from "./doc.mjs";
import { esc, icon, button, clockSvg, eyeIcon, dressFrame, swapHTML, menuPopover, revealPopover, closePopover, keepOnScreen } from "./dom.mjs";

const ORDER = ["andamento", "disponivel", "concluida", "falhou"];

export async function newQuest() {
  const { createQuest } = await import("../core/store.mjs");
  const entry = await createQuest();
  const { QuestEditor } = await import("./editor.mjs");
  QuestEditor.show(entry, "resumo", { fresh: true });
  return entry;
}
export async function editQuest(entry, section) { const { QuestEditor } = await import("./editor.mjs"); return QuestEditor.show(entry, section); }

/** Menu "mais" do mestre, igual no painel e no rastreador. */
export function questMenu(anchor, entry) {
  const q = read(entry), missing = q.stages[q.stage].objectives.filter(o => !o.done && !pinsOf(entry).some(p => p.oid === o.id));
  menuPopover(anchor, [
    { icon: "edit", label: t("Acao.editar"), run: () => editQuest(entry) },
    { icon: q.status, label: t("Acao.status"), run: () => ops.statusMenu(anchor, entry) },
    missing.length && { icon: "pinAdd", label: t("Acao.colocarPins", { n: missing.length }), run: () => placePins(entry, missing.map(o => o.id)) },
    { icon: "share", label: t("Doc.mostrar"), run: () => ops.showToPlayers(entry) },
    { icon: "copy", label: t("Acao.duplicar"), run: () => ops.duplicateQuest(entry) },
    { icon: "trash", label: t("Acao.apagar"), danger: true, run: () => ops.deleteQuest(entry) }
  ], { title: q.title });
}

export class QuestPanel extends foundry.applications.api.ApplicationV2 {
  static #one = null;
  static toggle() { return this.#one?.rendered ? this.#one.close() : this.show(); }
  static show() { this.#one ??= new this(); return this.#one.render({ force: true }).then(a => { a.bringToFront(); return a; }); }
  static get isOpen() { return !!this.#one?.rendered; }
  static refresh() { if (this.#one?.rendered) this.#one.render(); }

  filter = "todas"; term = "";

  static DEFAULT_OPTIONS = {
    id: "rpg-quest-panel", classes: ["rq", "rq-window", "rq-panel"],
    window: { title: "RQ.Painel.titulo", resizable: true, minimizable: false }, position: { width: 410, height: 620 }
  };
  async _renderFrame(o) { const f = await super._renderFrame(o); dressFrame(f); return f; }
  async _onFirstRender(c, o) {
    await super._onFirstRender?.(c, o);
    const side = document.getElementById("sidebar")?.getBoundingClientRect(), right = side?.left > innerWidth / 2 ? side.left : innerWidth;
    this.setPosition({ left: Math.max(8, right - 410 - 20), top: 62, height: Math.min(640, innerHeight - 84) });
    this.bind(this.element.querySelector(".window-content"));
    this.unfit = keepOnScreen(this);
    setTimeout(() => Hooks.callAll("rpgQuestPanel"), 0);
  }

  async _renderHTML() {
    const gm = game.user.isGM, all = visibleQuests().map(entry => ({ entry, q: read(entry) }));
    const n = Object.fromEntries(STATUS.map(s => [s, all.filter(x => x.q.status === s).length]));
    const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(), term = fold(this.term.trim());
    const list = all.filter(x => (this.filter === "todas" || x.q.status === this.filter) && (!term || fold(`${x.q.title} ${x.q.stages[x.q.stage].title} ${progress(x.q).list.map(o => o.label).join(" ")}`).includes(term)));
    const groups = ORDER.map(s => [s, list.filter(x => x.q.status === s).sort((a, b) => a.q.title.localeCompare(b.q.title))]).filter(([, l]) => l.length);
    const tab = (k, label, ico, count) => `<button type="button" role="tab" aria-selected="${this.filter === k}" data-act="filter" data-id="${k}" class="${this.filter === k ? "is-on" : ""} is-${k}" ${ico ? `data-tooltip="${esc(label)}" aria-label="${esc(label)}"` : ""}>${ico ? icon(ico) : `<span>${esc(label)}</span>`}<b>${count}</b></button>`;
    return `<div class="rq-panel-top">
        <label class="rq-search">${icon("search")}<input type="search" data-k="busca" value="${esc(this.term)}" placeholder="${esc(t("Painel.buscar"))}" aria-label="${esc(t("Painel.buscar"))}"></label>
        ${gm ? button("new", "plus", t("Quest.nova"), { text: true, cls: "is-main" }) : ""}
      </div>
      <div class="rq-filters" role="tablist">${tab("todas", t("Painel.todas"), "", all.length)}${ORDER.map(s => tab(s, t(`Status.${s}`), s, n[s])).join("")}</div>
      <div class="rq-scroll" data-scroll="lista">${groups.map(([s, l]) => `${this.filter === "todas" ? `<h3 class="rq-group">${esc(t(`Grupo.${s}`))}</h3>` : ""}<ul>${l.map(x => this.row(x, gm)).join("")}</ul>`).join("") || this.empty(all.length, gm)}</div>`;
  }
  empty(total, gm) {
    if (total) return `<div class="rq-empty"><p>${esc(t(this.term ? "Painel.nadaBusca" : "Painel.nadaFiltro"))}</p>${button("clear", "undo", t("Painel.limpar"), { text: true })}</div>`;
    return `<div class="rq-empty">${["daggerheart-moeda", "litm-lanterna", "eem-cogumelo"].map(s => `<img src="modules/${MOD}/assets/pins/${s}/disponivel-estrela.webp" alt="">`).join("")}
      <p>${esc(t(gm ? "Painel.vazioMestre" : "Painel.vazioJogador"))}</p>${gm ? button("new", "plus", t("Painel.criarPrimeira"), { text: true, cls: "is-main" }) : ""}</div>`;
  }
  row({ entry, q }, gm) {
    const p = progress(q), over = q.status === "concluida" || q.status === "falhou", line = !over && p.next?.label;
    const seen = q.vis;
    return `<li class="rq-row is-${q.status} ${gm && visState(seen) === "oculto" ? "is-secret" : ""}" data-id="${entry.id}">
      <button type="button" class="rq-row-main" data-act="go" data-tooltip="${esc(t("Painel.irAoPin"))}">
        <img src="${esc(pinSrc(q))}" alt="${esc(t(`Status.${q.status}`))}">
        <span class="rq-row-text"><strong>${esc(q.title)}</strong>${line ? `<span>${esc(line)}</span>` : ""}
          ${q.stages.length > 1 || p.total > 1 ? `<small>${q.stages.length > 1 && !over ? `<span>${esc(gm ? t("Etapa.de", { n: q.stage + 1, total: q.stages.length }) : t("Etapa.num", { n: q.stage + 1 }))}</span>` : ""}
            ${p.total > 1 ? `<span class="rq-pips" aria-label="${p.done}/${p.total}">${p.list.map(o => `<i class="${o.done ? "on" : ""}"></i>`).join("")}<b>${p.done}/${p.total}</b></span>` : ""}</small>` : ""}</span>
      </button>
      ${q.clock.enabled ? clockSvg(q.clock, { act: gm ? "clock" : "" }) : ""}
      <div class="rq-row-tools">${button("open", "book", t("Painel.abrir"))}
        ${gm ? button("vis", eyeIcon(seen), t(`Olho.${visState(seen)}`), { cls: `is-${visState(seen)}` }) + button("more", "more", t("Painel.mais")) : ""}</div>
    </li>`;
  }
  _replaceHTML(result, content) { swapHTML(content, result); }

  bind(root) {
    root.addEventListener("input", (ev) => { if (ev.target.dataset.k === "busca") { this.term = ev.target.value; this.render(); } });
    root.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-act]"); if (!b) return;
      const entry = game.journal.get(b.closest("[data-id].rq-row")?.dataset.id);
      switch (b.dataset.act) {
        case "new": return newQuest();
        case "filter": this.filter = b.dataset.id; return this.render();
        case "clear": this.filter = "todas"; this.term = ""; return this.render().then(() => { root.querySelector("[data-k=busca]").value = ""; });
        case "go": return focusPin(entry).then(ok => { if (!ok && !pinsOf(entry).length) QuestDoc.show(entry); });
        case "open": return QuestDoc.show(entry);
        case "clock": return ops.clickClock(entry, Number(b.dataset.v));
        case "vis": return revealPopover(b, read(entry).vis, (v) => ops.setVis(entry, "vis", v), { title: t("Olho.quest") });
        case "more": return questMenu(b, entry);
      }
    });
    root.addEventListener("pointerover", (ev) => { const id = ev.target.closest(".rq-row")?.dataset.id ?? null; if (id !== this.lit) { this.lit = id; highlight(id); } });
    root.addEventListener("pointerleave", () => { this.lit = null; highlight(null); });
  }
  _onClose(o) { super._onClose(o); this.unfit?.(); highlight(null); closePopover(); QuestPanel.#one = null; Hooks.callAll("rpgQuestPanel"); }
}
