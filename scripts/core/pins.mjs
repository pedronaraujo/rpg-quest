// Pins no mapa: criar, colocar com prévia, manter em dia, destacar e viajar.
import { MOD, FLAG, PIN_SIZES, LOOKS, emblemSrc, route, PATH } from "./const.mjs";
import { t, read, isQuest, canSee, visState, findObjective, progress, onWrite, systemLook, listNotes, players } from "./store.mjs";
import { esc, icon, iconFile, clockSvg, toast, reducedMotion } from "../ui/dom.mjs";

const OBJ = (note) => note?.flags?.[MOD]?.objective ?? null;
export const pinStatus = (q, o) => o?.done && q.status !== "falhou" ? "concluida" : q.status;
export function pinSrc(q, status = q.status, emblem = q.emblem) {
  let set = q.look.pinSet;
  if (set === "proprio") {
    const own = game.settings.get(MOD, "ownPins")?.[status];
    if (own) return own;
    set = LOOKS[systemLook()].pinSet;
  }
  return `${PATH}/assets/pins/${set}/${status}-${emblem}.webp`;
}
const pinPixels = (scene, q) => Math.round(Math.max(48, (scene.grid?.size ?? 100) * (PIN_SIZES[q.look.pinSize] ?? 1.1)));

/** Todos os pins de uma quest, em todas as cenas: [{ scene, note, oid }] */
export function pinsOf(entry) {
  const out = [];
  for (const scene of game.scenes) for (const note of scene.notes) if (note.entryId === entry.id && OBJ(note)) out.push({ scene, note, oid: OBJ(note) });
  return out;
}
export const pinOf = (entry, oid) => pinsOf(entry).find(p => p.oid === oid) ?? null;

// ---------- Manter em dia (só no cliente do mestre) ----------
onWrite(async (entry, q) => {
  const byScene = new Map();
  for (const { scene, note, oid } of pinsOf(entry)) {
    const hit = findObjective(q, oid);
    const job = byScene.get(scene) ?? byScene.set(scene, { upd: [], del: [] }).get(scene);
    if (!hit) { job.del.push(note.id); continue; }
    const src = pinSrc(q, pinStatus(q, hit.o)), upd = {};
    if (note.texture.src !== src) upd["texture.src"] = src;
    if (note.text !== q.title) upd.text = q.title;
    if (note.flags?.[MOD]?.size !== q.look.pinSize) { upd.iconSize = pinPixels(scene, q); upd[`flags.${MOD}.size`] = q.look.pinSize; }
    if (Object.keys(upd).length) job.upd.push({ _id: note.id, ...upd });
  }
  for (const [scene, { upd, del }] of byScene) {
    if (upd.length) await scene.updateEmbeddedDocuments("Note", upd);
    if (del.length) await scene.deleteEmbeddedDocuments("Note", del);
  }
});

export async function putPin(entry, oid, { x, y }) {
  const q = read(entry), hit = findObjective(q, oid), scene = canvas.scene;
  if (!hit || !scene) return;
  const old = pinOf(entry, oid);
  const size = pinPixels(scene, q);
  const at = { x: Math.round(x), y: Math.round(y - size / 2) };   // a ponta do pin fica no ponto clicado
  if (old?.scene.id === scene.id) return scene.updateEmbeddedDocuments("Note", [{ _id: old.note.id, ...at }]);
  if (old) await old.scene.deleteEmbeddedDocuments("Note", [old.note.id]);
  return scene.createEmbeddedDocuments("Note", [{
    entryId: entry.id, ...at, iconSize: size, text: q.title, global: true,
    texture: { src: pinSrc(q, pinStatus(q, hit.o)) }, flags: { [MOD]: { objective: oid, size: q.look.pinSize } }
  }]);
}

// ---------- Colocar no mapa ----------
let placing = null;
export const cancelPlacing = () => placing?.stop();
/** Mostra o pin preso ao cursor até o mestre clicar. Aceita vários objetivos em sequência. */
export function placePins(entry, oids) {
  if (!canvas.ready || !canvas.scene) { toast({ title: t("Pin.semCena"), text: t("Pin.semCenaDica"), ico: "info" }); return Promise.resolve(false); }
  cancelPlacing();
  return new Promise(resolve => {
    const list = [...oids];
    const ghost = document.createElement("div"), bar = document.createElement("div");
    ghost.className = "rq-ghost"; bar.className = "rq rq-placebar";
    document.body.append(ghost, bar);
    document.body.classList.add("rq-placing");
    const board = canvas.app.view ?? document.getElementById("board");
    let pos = { x: innerWidth / 2, y: innerHeight / 2 };
    const draw = () => {
      const q = read(entry), hit = findObjective(q, list[0]);
      const px = pinPixels(canvas.scene, q) * canvas.stage.scale.x;
      ghost.style.cssText = `left:${pos.x - px / 2}px;top:${pos.y - px}px;width:${px}px;height:${px}px;background-image:url("${route(pinSrc(q, pinStatus(q, hit?.o)))}")`;
      bar.innerHTML = `${icon("pinAdd")}<div><strong>${esc(t("Pin.colocar", { nome: hit?.o.label || q.title }))}</strong><span>${esc(list.length > 1 ? t("Pin.faltam", { n: list.length - 1 }) : t("Pin.dica"))}</span></div>
        <button type="button" class="rq-btn" data-x>${icon("close")}<span>${esc(t("Cancelar"))}</span></button>`;
    };
    const move = (ev) => { pos = { x: ev.clientX, y: ev.clientY }; draw(); };
    const wheel = () => requestAnimationFrame(draw);
    const swallow = (ev) => { if (ev.button === 0 && ev.target === board) { ev.preventDefault(); ev.stopImmediatePropagation(); } };
    const down = async (ev) => {
      if (bar.contains(ev.target)) { ev.stopPropagation(); if (ev.target.closest("[data-x]")) stop(false); return; }
      if (ev.button !== 0 || ev.target !== board) return;
      swallow(ev);
      const p = canvas.canvasCoordinatesFromClient({ x: ev.clientX, y: ev.clientY }), r = canvas.dimensions.rect;
      if (p.x < r.x || p.y < r.y || p.x > r.x + r.width || p.y > r.y + r.height) { toast({ title: t("Pin.fora"), ico: "info", ms: 2500 }); return; }
      const oid = list.shift();
      if (list.length) draw(); else stop(true);
      await putPin(entry, oid, p);
    };
    const key = (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); stop(false); } };
    const swallowed = ["pointerup", "mousedown", "mouseup", "click", "dblclick"];
    function stop(ok) {
      removeEventListener("pointermove", move, true); removeEventListener("wheel", wheel, true);
      removeEventListener("pointerdown", down, true); removeEventListener("keydown", key, true);
      // O fim deste mesmo clique ainda pertence à colocação.
      setTimeout(() => swallowed.forEach(e => removeEventListener(e, swallow, true)), 300);
      ghost.remove(); bar.remove(); document.body.classList.remove("rq-placing");
      placing = null; resolve(ok);
    }
    addEventListener("pointermove", move, true); addEventListener("wheel", wheel, true);
    addEventListener("pointerdown", down, true); addEventListener("keydown", key, true);
    swallowed.forEach(e => addEventListener(e, swallow, true));
    placing = { stop: () => stop(false) };
    draw();
  });
}

// ---------- Câmera ----------
/** Leva a câmera ao pin do objetivo (ou ao próximo da quest). Devolve false se não houver pin. */
export async function focusPin(entry, oid = null) {
  const q = read(entry), pins = pinsOf(entry);
  const seen = pins.filter(p => { const h = findObjective(q, p.oid); return h && (game.user.isGM || (canSee(h.o.vis) && h.s === q.stage)); });
  const want = oid ?? progress(q).next?.id;
  const pin = seen.find(p => p.oid === want) ?? (oid ? null : seen.find(p => findObjective(q, p.oid).s === q.stage) ?? seen[0]);
  if (!pin) { toast({ title: t("Pin.nenhum"), text: game.user.isGM ? t("Pin.nenhumDica") : "", ico: "pin", ms: 3500 }); return false; }
  if (pin.scene.id !== canvas.scene?.id) {
    try { await pin.scene.view(); } catch { /* sem acesso à cena */ }
    if (pin.scene.id !== canvas.scene?.id) { toast({ title: t("Pin.outraCena", { cena: pin.scene.navName || pin.scene.name }), ico: "pin" }); return false; }
  }
  await canvas.animatePan({ x: pin.note.x, y: pin.note.y, scale: Math.max(canvas.stage.scale.x, 0.55), duration: reducedMotion() ? 0 : 650 });
  ripple(pin.note);
  return true;
}
function ripple(note) {
  if (reducedMotion()) return;
  const g = new PIXI.Graphics(), size = note.iconSize, t0 = performance.now();
  g.position.set(note.x, note.y); g.eventMode = "none";
  canvas.interface.addChild(g);
  const tick = () => {
    const p = (performance.now() - t0) / 1300;
    g.clear();
    if (p >= 1 || g.destroyed) { canvas.app.ticker.remove(tick); if (!g.destroyed) g.destroy(); return; }
    for (const d of [0, 0.25]) { const k = Math.max(0, p - d) / (1 - d); if (k) g.lineStyle(size / 14, 0xffcb4d, 1 - k).drawCircle(0, 0, size * (0.5 + k * 0.9)); }
  };
  canvas.app.ticker.add(tick);
}
/** Ao virar a etapa, o pin viaja do ponto antigo ao novo com rastro dourado. */
export async function flyPin(entry, fromOid, toOid) {
  const a = pinOf(entry, fromOid), b = pinOf(entry, toOid);
  if (!a || !b || a.scene.id !== canvas.scene?.id || b.scene.id !== canvas.scene.id || reducedMotion()) return;
  const h = findObjective(read(entry), toOid);
  if (!game.user.isGM && !canSee(h?.o.vis)) return;
  const tex = await foundry.canvas.loadTexture(b.note.texture.src).catch(() => null);
  if (!tex) return;
  const from = { x: a.note.x, y: a.note.y }, to = { x: b.note.x, y: b.note.y }, size = b.note.iconSize;
  const box = new PIXI.Container(), trail = new PIXI.Graphics(), s = new PIXI.Sprite(tex);
  box.eventMode = "none"; s.anchor.set(0.5); s.width = s.height = size; box.addChild(trail, s);
  canvas.interface.addChild(box);
  const mid = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - Math.hypot(to.x - from.x, to.y - from.y) * 0.22 };
  const at = (k) => ({ x: (1 - k) ** 2 * from.x + 2 * (1 - k) * k * mid.x + k * k * to.x, y: (1 - k) ** 2 * from.y + 2 * (1 - k) * k * mid.y + k * k * to.y });
  const t0 = performance.now(), D = 1500;
  const tick = () => {
    const p = (performance.now() - t0) / D;
    if (p > 1.4 || box.destroyed) { canvas.app.ticker.remove(tick); if (!box.destroyed) box.destroy({ children: true }); return; }
    const k = Math.min(1, p), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    s.position.copyFrom(at(e)); s.visible = p < 1;
    trail.clear();
    for (let i = 0; i < 26; i++) { const q = e - i * 0.018; if (q < 0) break; const c = at(q); trail.beginFill(0xffd36b, (1 - i / 26) * 0.7 * Math.min(1, (1.4 - p) / 0.4)).drawCircle(c.x, c.y, size * 0.12 * (1 - i / 30)).endFill(); }
  };
  canvas.app.ticker.add(tick);
}

// ---------- O que cada um vê ----------
function noteInfo(note) {
  const doc = note?.document, entry = doc?.entry ?? game.journal.get(doc?.entryId), oid = OBJ(doc);
  return entry && oid && isQuest(entry) ? { entry, oid } : null;
}
function pinAllowed({ entry, oid }) {
  if (game.user.isGM) return true;
  const raw = entry.flags[MOD][FLAG], s = raw.stages?.[raw.stage ?? 0];
  const o = s?.objectives?.find(x => x.id === oid);     // jogadores só veem a etapa atual
  return !!o && canSee(raw.vis) && canSee(o.vis);
}
export function patchNotes() {
  const proto = foundry.canvas.placeables.Note.prototype;
  const d = Object.getOwnPropertyDescriptor(proto, "isVisible");
  if (d?.get) Object.defineProperty(proto, "isVisible", { ...d, get() {
    const info = noteInfo(this);
    return info && !pinAllowed(info) ? false : d.get.call(this);
  } });
  // O clique simples já abre a quest; o duplo não pode abrir o diário por cima.
  const two = proto._onClickLeft2;
  proto._onClickLeft2 = function (event) { return noteInfo(this) ? undefined : two.call(this, event); };
}

let lit = null;               // id da quest em destaque
const tex = {};
const badgeTex = (k, make) => (tex[k] ??= PIXI.Texture.from(make(), { resourceOptions: { width: 96, height: 96 } }));

function decorate(note) {
  const info = noteInfo(note);
  if (!info) return;
  try {
    if (note.tooltip) note.tooltip.visible = false;
    if (note.controlIcon?.bg) note.controlIcon.bg.visible = false;
    if (note.controlIcon?.border) note.controlIcon.border.visible = false;
  } catch { /* o núcleo ainda está desenhando */ }
  const q = read(info.entry), hit = findObjective(q, info.oid);
  if (!hit) return;
  const gm = game.user.isGM, size = note.document.iconSize;
  const v = visState(q.vis) === "oculto" ? "oculto" : visState(hit.o.vis) === "oculto" ? "oculto"
    : visState(q.vis) === "todos" && visState(hit.o.vis) === "todos" ? "todos" : "alguns";
  const past = hit.s !== q.stage;
  note.alpha = (gm && past ? 0.4 : gm && v === "oculto" ? 0.7 : 1) * (lit && lit !== info.entry.id ? 0.3 : 1);
  const p = progress(q);
  const key = JSON.stringify([size, gm && v, q.clock, p.total > 1 && !past ? [p.done, p.total] : 0, q.look.pinSet === "proprio" && q.emblem]);
  if (note._rq && !note._rq.destroyed && note._rqKey === key) return;
  if (note._rq && !note._rq.destroyed) note._rq.destroy({ children: true });
  const box = note._rq = new PIXI.Container();
  note._rqKey = key;
  box.eventMode = "none"; box.interactiveChildren = false;
  const r = size * 0.15;
  const disc = (x, y, fill = 0x16343a, rad = r) => { const g = new PIXI.Graphics(); g.lineStyle(size * 0.022, 0xf3ead2, 0.95).beginFill(fill, 0.96).drawCircle(0, 0, rad).endFill(); g.position.set(x, y); box.addChild(g); return g; };
  const sprite = (texture, x, y, w) => { const s = new PIXI.Sprite(texture); s.anchor.set(0.5); s.width = s.height = w; s.position.set(x, y); box.addChild(s); };
  if (gm && !past) {          // só o mestre sabe quem está vendo
    disc(-size * 0.38, -size * 0.36, v === "oculto" ? 0x5b1f1a : 0x16343a);
    sprite(badgeTex(v, () => iconFile({ todos: "eye", alguns: "eyeSome", oculto: "eyeOff" }[v])), -size * 0.38, -size * 0.36, r * 1.5);
  }
  if (q.clock.enabled && !past) {
    const g = disc(-size * 0.38, size * 0.28, 0x16343a, r * 1.15), n = q.clock.size, R = r * 1.0;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2, b = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
      g.lineStyle(size * 0.012, 0xf3ead2, 0.9).beginFill(i < q.clock.value ? 0xffcb4d : 0x000000, i < q.clock.value ? 1 : 0.25).moveTo(0, 0).arc(0, 0, R, a, b).lineTo(0, 0).endFill();
    }
  }
  if (p.total > 1 && !past) {
    const label = new PIXI.Text(`${p.done}/${p.total}`, { fontFamily: "RQ Alegreya Sans, Signika, sans-serif", fontWeight: "800", fontSize: 44, fill: 0xf3ead2 });
    label.anchor.set(0.5); label.scale.set(size * 0.2 / 44);
    const w = Math.max(label.width + size * 0.12, r * 2), g = new PIXI.Graphics();
    g.lineStyle(size * 0.022, 0xf3ead2, 0.95).beginFill(0x16343a, 0.96).drawRoundedRect(-w / 2, -r * 0.9, w, r * 1.8, r * 0.9).endFill();
    g.position.set(size * 0.36, -size * 0.36); label.position.copyFrom(g.position);
    box.addChild(g, label);
  }
  if (q.look.pinSet === "proprio" && game.settings.get(MOD, "ownPins")?.[pinStatus(q, hit.o)]) {
    disc(size * 0.34, size * 0.26, { concluida: 0x2c8f45, falhou: 0xb3261e }[pinStatus(q, hit.o)] ?? 0x2a1c10, r * 1.2);
    sprite(badgeTex(q.emblem, () => emblemSrc(q.emblem)), size * 0.34, size * 0.26, r * 1.5);
  }
  note.addChild(box);
}

/** Recalcula visibilidade e selos dos pins da cena. */
export function refreshPins(entryId = null) {
  if (!canvas.ready || !canvas.notes) return;
  for (const n of canvas.notes.placeables) {
    if (entryId && n.document.entryId !== entryId) continue;
    const info = noteInfo(n); if (!info) continue;
    n.visible = n.isVisible; decorate(n);
  }
}

// ---------- Passar o mouse e clicar ----------
let tip = null, wire = null;
/** Acende os pins de uma quest, liga uns aos outros e apaga os demais. */
export function highlight(entryId) {
  if (!canvas.ready || !canvas.notes) return;
  if (wire && !wire.destroyed) wire.destroy();
  wire = null; lit = entryId;
  refreshPins();
  if (!entryId) return;
  const kin = canvas.notes.placeables.filter(n => n.visible && n.document.entryId === entryId && noteInfo(n));
  if (kin.length < 2) return;
  wire = new PIXI.Graphics(); wire.eventMode = "none";
  for (const [w, c, a] of [[9, 0x10262b, 0.5], [4, 0xffcb4d, 0.95]]) {
    wire.lineStyle({ width: w, color: c, alpha: a, cap: "round" });
    kin.slice(1).forEach((n, i) => {
      const p = kin[i].document, q = n.document;
      wire.moveTo(p.x, p.y).quadraticCurveTo((p.x + q.x) / 2, (p.y + q.y) / 2 - Math.hypot(q.x - p.x, q.y - p.y) * 0.1, q.x, q.y);
    });
  }
  canvas.notes.addChildAt(wire, 0);
}
function showTip(note, info) {
  const q = read(info.entry), p = progress(q), hit = findObjective(q, info.oid), last = listNotes(info.entry.id).at(-1);
  tip = document.createElement("div");
  tip.className = "rq rq-tip";
  tip.innerHTML = `<header><img src="${emblemSrc(q.emblem)}" alt=""><strong>${esc(q.title)}</strong></header>
    <p class="rq-tip-state is-${q.status}">${icon(q.status)}<span>${esc(t(`Status.${q.status}`))}</span>${p.total > 1 ? `<b>${p.done}/${p.total}</b>` : ""}${q.clock.enabled ? clockSvg(q.clock) : ""}</p>
    ${hit?.o.label ? `<p>${esc(hit.o.label)}</p>` : ""}
    ${last ? `<blockquote>${esc(last.text.length > 140 ? `${last.text.slice(0, 140)}…` : last.text)}<cite>${esc(last.name)}</cite></blockquote>` : ""}`;
  document.body.append(tip);
  const c = canvas.stage.worldTransform.apply({ x: note.document.x, y: note.document.y });
  const v = (canvas.app.view ?? document.getElementById("board")).getBoundingClientRect();
  const half = note.document.iconSize * canvas.stage.scale.x / 2 + 12, b = tip.getBoundingClientRect();
  let x = v.left + c.x + half; if (x + b.width > innerWidth - 12) x = v.left + c.x - half - b.width;
  tip.style.left = `${Math.max(8, x)}px`;
  tip.style.top = `${Math.max(8, Math.min(innerHeight - b.height - 8, v.top + c.y - b.height / 2))}px`;
}
export const hideTip = () => { tip?.remove(); tip = null; };

export function bindPinHooks(openQuest) {
  Hooks.on("hoverNote", (note, on) => {
    hideTip();
    const info = noteInfo(note);
    if (!info) return;
    if (on && !placing) { highlight(info.entry.id); showTip(note, info); } else highlight(null);
  });
  Hooks.on("refreshNote", decorate);
  Hooks.on("drawNote", (note) => {
    if (!noteInfo(note)) return;
    decorate(note);
    if (note._rqClick) return;
    note._rqClick = true;
    // Funciona em qualquer camada (o clique do núcleo só vale na camada de notas)
    // e não atrapalha arrastar: só abre se o ponteiro não andou.
    note.on("pointerdown", (ev) => {
      const o = ev.nativeEvent ?? ev.data?.originalEvent ?? ev;
      if ((o.button ?? 0) !== 0 || o.shiftKey || placing) return;
      const x = o.clientX, y = o.clientY, at = performance.now();
      addEventListener("pointerup", (up) => {
        if (Math.hypot(up.clientX - x, up.clientY - y) > 6 || performance.now() - at > 700) return;
        const info = noteInfo(note); if (!info) return;
        hideTip(); openQuest(info.entry);
      }, { once: true, capture: true });
    });
  });
  Hooks.on("canvasPan", hideTip);
  Hooks.on("canvasTearDown", () => { hideTip(); cancelPlacing(); lit = null; wire = null; });
  Hooks.on("dropCanvasData", (cv, data) => {
    if (data?.type !== `${MOD}.pin` || !game.user.isGM) return;
    const entry = game.journal.get(data.entryId);
    if (entry) putPin(entry, data.objective, { x: data.x, y: data.y });
    return false;
  });
}
export const sharedWith = (v) => v.all ? players().length : (v.users ?? []).length;
