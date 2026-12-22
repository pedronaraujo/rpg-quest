// Rastreador: um botão sempre à vista na tela (abre o painel) que se desdobra
// na lista de quests em andamento, como o de um videogame.
import { MOD } from "../core/const.mjs";
import { t, read, visibleQuests, progress } from "../core/store.mjs";
import { pinSrc, focusPin, highlight } from "../core/pins.mjs";
import { QuestDoc } from "./doc.mjs";
import { QuestPanel } from "./panel.mjs";
import { esc, icon, clockSvg } from "./dom.mjs";

let el = null, lit = null;
const get = (k) => game.settings.get(MOD, k), set = (k, v) => game.settings.set(MOD, k, v);

export function renderTracker() {
  if (!get("tracker")) { el?.remove(); el = null; return; }
  if (!el) { el = document.createElement("aside"); el.id = "rpg-quest-tracker"; el.className = "rq"; el.setAttribute("aria-label", t("Painel.titulo")); document.body.append(el); bind(); }
  const list = visibleQuests().map(entry => ({ entry, q: read(entry) }));
  const on = list.filter(x => x.q.status === "andamento").sort((a, b) => a.q.title.localeCompare(b.q.title)), open = get("trackerOpen") && on.length;
  const free = list.filter(x => x.q.status === "disponivel").length;
  el.classList.toggle("is-open", !!open);
  el.classList.toggle("is-quiet", QuestPanel.isOpen);         // com o painel aberto, a lista seria repetida
  el.innerHTML = `<div class="rq-track-bar">
      <button type="button" class="rq-track-main" data-act="panel" data-tooltip="${esc(t("Rastreador.dica"))}">${icon("disponivel")}<span>${esc(t("Painel.titulo"))}</span>${free ? `<b data-tooltip="${esc(t("Rastreador.novas", { n: free }))}">${free}</b>` : ""}</button>
      ${on.length ? `<button type="button" class="rq-track-fold" data-act="fold" aria-expanded="${!!open}" aria-label="${esc(t("Rastreador.desdobrar"))}">${icon("down")}</button>` : ""}
    </div>
    ${open ? `<ul>${on.slice(0, 5).map(({ entry, q }) => { const p = progress(q);
      return `<li data-id="${entry.id}"><button type="button" class="rq-track-go" data-act="go" data-tooltip="${esc(t("Painel.irAoPin"))}"><img src="${esc(pinSrc(q))}" alt=""><span><strong>${esc(q.title)}</strong>
        ${p.list.filter(o => !o.done && o.label).slice(0, 1).map(o => `<span>${esc(o.label)}</span>`).join("")}</span></button>
        ${p.total > 1 ? `<b>${p.done}/${p.total}</b>` : ""}${q.clock.enabled ? clockSvg(q.clock) : ""}
        <button type="button" class="rq-track-open" data-act="open" data-tooltip="${esc(t("Painel.abrir"))}" aria-label="${esc(t("Painel.abrir"))}">${icon("book")}</button></li>`; }).join("")}</ul>` : ""}`;
  place();
}
/** Lugar inicial: logo abaixo da navegação de cenas, onde nenhum sistema costuma pôr nada. */
function home() {
  const nav = [...document.querySelectorAll("#scene-navigation :is(li, button), #monks-scene-navigation li")].filter(e => e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true).map(e => e.getBoundingClientRect()).filter(r => r.height > 0 && r.height < 80 && r.left < innerWidth / 2);
  const tools = document.getElementById("scene-controls")?.getBoundingClientRect();
  return { x: Math.max(70, (tools?.right ?? 88) + 16), y: Math.min(innerHeight / 2, Math.max(16, ...nav.map(r => r.bottom)) + 14) };
}
function place() {
  if (!el) return;
  const p = get("trackerPos"), w = el.offsetWidth || 300, { x, y } = p?.x === undefined ? home() : p;
  el.classList.toggle("is-left", x + w / 2 < innerWidth / 2);
  el.style.left = `${Math.max(4, Math.min(innerWidth - w - 4, x))}px`;
  el.style.top = `${Math.max(4, Math.min(innerHeight - 40, y))}px`;
}
function bind() {
  let moved = false;
  el.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0 || !ev.target.closest(".rq-track-bar")) return;
    const r = el.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top, sx = ev.clientX, sy = ev.clientY;
    moved = false; let last = null;
    const move = (m) => { if (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) < 6) return; moved = true; last = { x: m.clientX - dx, y: m.clientY - dy }; el.style.left = `${last.x}px`; el.style.top = `${last.y}px`; };
    const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); if (last) set("trackerPos", last).then(place); setTimeout(() => { moved = false; }, 0); };
    addEventListener("pointermove", move); addEventListener("pointerup", up);
  });
  el.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-act]"); if (!b || moved) return;
    const entry = game.journal.get(b.closest("li")?.dataset.id);
    switch (b.dataset.act) {
      case "panel": return QuestPanel.toggle();
      case "fold": return set("trackerOpen", !get("trackerOpen")).then(renderTracker);
      case "go": return focusPin(entry).then(ok => { if (!ok) QuestDoc.show(entry); });
      case "open": return QuestDoc.show(entry);
    }
  });
  el.addEventListener("pointerover", (ev) => { const id = ev.target.closest("li")?.dataset.id ?? null; if (id !== lit) { lit = id; highlight(id); } });
  el.addEventListener("pointerleave", () => { if (lit) { lit = null; highlight(null); } });
  addEventListener("resize", place);
  for (const h of ["renderSceneNavigation", "collapseSceneNavigation", "renderSceneControls"]) Hooks.on(h, () => setTimeout(place, 300));
}
