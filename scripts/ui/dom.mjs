// Peças de interface próprias: ícones em SVG, avisos, balões e confirmações.
// Nada aqui depende da fonte de ícones do Foundry.
import { MOD } from "../core/const.mjs";
import { t, players, visState, clone } from "../core/store.mjs";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const P = {
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  menu: '<path d="M5 7h14M5 12h14M5 17h14"/>',
  more: '<circle cx="5.5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  grip: '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
  sort: '<path d="M8 8l4-4 4 4M8 16l4 4 4-4"/>',
  resize: '<path d="M20 9v11H9M20 20L10 10M4 15V4h11"/>',
  edit: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19zM14 7l3 3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  prev: '<path d="M14.5 5l-7 7 7 7"/>',
  next: '<path d="M9.5 5l7 7-7 7"/>',
  down: '<path d="M5 9l7 7 7-7"/>',
  pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="10" r="2.4"/>',
  pinAdd: '<path d="M11 20.5S4.5 14.8 4.5 10a6.5 6.5 0 0 1 12.6-2.2"/><circle cx="11" cy="10" r="2.2"/><path d="M18 12v7M14.5 15.5h7"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5V20"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeOff: '<path d="M4 9.5c2 2.7 4.7 4.5 8 4.5s6-1.8 8-4.5M5.5 15l1.7-2.2M10 17.2l.5-2.9M14 17.2l-.5-2.9M18.5 15l-1.7-2.2"/>',
  eyeSome: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12"/><path d="M12 9.2a2.8 2.8 0 1 0 2.8 2.8"/><path d="M5 17h0M9 18.5h0M15 18.5h0M19 17h0" stroke-width="2.6"/>',
  lock: '<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  unlock: '<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.6-1.7"/>',
  check: '<path d="M4.5 12.5l5 5L19.5 7"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  share: '<path d="M4 9v6h4l6 4.5v-15L8 9zM17.5 8.5a5 5 0 0 1 0 7"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  sound: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M4 17l5-5 4 4 2.5-2.5L20 18"/><circle cx="15.5" cy="9" r="1.4"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20c1-4 4-6 7.5-6s6.5 2 7.5 6"/>',
  hint: '<path d="M9 17.5h6M10 20.5h4M8.5 14.5a6 6 0 1 1 7 0c-.6.5-.8 1.2-.8 2h-5.4c0-.8-.2-1.5-.8-2z"/>',
  flag: '<path d="M6 21V4M6 5c4-2.5 7 2 12 0v8.5c-5 2-8-2.5-12 0"/>',
  quill: '<path d="M4 20c2-7 6-13 16-16-1 7-5 11-11 11.5M4 20l5-5"/>',
  page: '<path d="M6 3.5h8l4.5 4.5v12.5H6zM14 3.5V8h4.5M9 12.5h6M9 16h6"/>',
  look: '<path d="M4 20c0-3 1.5-4.5 3.5-4.5S11 17 11 18.5 9.5 21 7.5 21 4 20 4 20zM10 15.5L18.5 4 21 6.5 12.5 15"/>',
  film: '<path d="M12 3l2 6.5L20.5 12 14 14l-2 7-2-7-6.5-2L10 9.5z"/>',
  scroll: '<path d="M7 4h11a2 2 0 0 1 2 2v2h-4M7 4a2 2 0 0 0-2 2v12M16 8V6M16 8v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2h9a2 2 0 0 0 2 2M8 9h5M8 12.5h5"/>',
  undo: '<path d="M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11H8"/>',
  mask: '<path d="M4 6c5 2 11 2 16 0 0 8-3 13-8 14-5-1-8-6-8-14zM8 11c1-.8 2.2-.8 3 0M13 11c1-.8 2.2-.8 3 0M9.5 15.5c1.5 1 3.5 1 5 0"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.5h0" stroke-width="2.2"/>',
  star: '<path d="M12 3.5l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.9 6.7 19.9l1.2-6L3.4 9.8l6-.7z"/>',
  // Status: cada um tem uma forma própria, para não depender de cor.
  disponivel: '<path d="M12 3.5v11" stroke-width="3.6"/><path d="M12 20h0" stroke-width="4.2"/>',
  andamento: '<path d="M6.5 3.5h11M6.5 20.5h11M8 3.5c0 5 8 5.5 8 8.5s-8 3.5-8 8.5M16 3.5c0 5-8 5.5-8 8.5s8 3.5 8 8.5"/>',
  concluida: '<path d="M4 12.5l5.5 5.5L20 6.5" stroke-width="3"/>',
  falhou: '<path d="M5.5 5.5l4.5 4M13.5 13l5 5.5M18.5 5.5l-13 13" stroke-width="2.8"/>'
};
export const icon = (name, cls = "") =>
  `<svg class="rq-i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] ?? P.more}</svg>`;
export const iconFile = (name, color = "#f3ead2") =>
  `data:image/svg+xml,${encodeURIComponent(icon(name).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ').replaceAll("currentColor", color))}`;

export const eyeIcon = (v) => ({ todos: "eye", alguns: "eyeSome", oculto: "eyeOff" }[visState(v)]);
export const button = (act, ico, label, { cls = "", data = "", text = false } = {}) =>
  `<button type="button" class="${text ? "rq-btn" : "rq-ib"} ${cls}" data-act="${act}" ${data} ${text ? "" : `data-tooltip="${esc(label)}" aria-label="${esc(label)}"`}>${ico ? icon(ico) : ""}${text ? `<span>${esc(label)}</span>` : ""}</button>`;

/** Relógio em fatias. Com act, cada fatia vira um botão para o mestre. */
export function clockSvg({ size, value }, { act = "", cls = "" } = {}) {
  const n = Math.max(2, size), c = 50, r = 44, seg = [];
  const pt = (i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`; };
  for (let i = 0; i < n; i++) seg.push(`<path class="${i < value ? "on" : ""}" ${act ? `data-act="${act}" data-v="${i + 1}" tabindex="0" role="button"` : ""} d="M50 50L${pt(i)}A${r} ${r} 0 ${n < 3 ? 1 : 0} 1 ${pt(i + 1)}Z"/>`);
  return `<svg class="rq-clock ${act ? "is-live" : ""} ${cls}" viewBox="0 0 100 100" role="img" aria-label="${esc(t("Relogio.valor", { v: value, n: size }))}">${seg.join("")}</svg>`;
}

/** Troca o cabeçalho padrão pelos nossos ícones. */
export function dressFrame(frame) {
  const map = { close: "close", toggleControls: "menu", minimize: "minus" };
  frame.querySelectorAll(".window-header button").forEach(b => {
    b.className = "header-control rq-ib";
    b.innerHTML = icon(map[b.dataset.action] ?? "more");
    if (b.dataset.action === "toggleControls") b.remove();
  });
  frame.querySelector(".window-header .window-icon")?.remove();
}

/** Redesenha sem perder rolagem, foco nem o que está sendo digitado. */
export function swapHTML(root, html) {
  const scroll = [...root.querySelectorAll("[data-scroll]")].map(e => [e.dataset.scroll, e.scrollTop]);
  const f = root.contains(document.activeElement) ? document.activeElement : null;
  const key = f?.dataset?.k, live = key && "value" in f && f.type !== "checkbox" ? f.value : null;
  let sel = null;
  try { sel = key ? [f.selectionStart, f.selectionEnd] : null; } catch { /* tipos sem seleção */ }
  root.innerHTML = html;
  for (const [k, top] of scroll) { const e = root.querySelector(`[data-scroll="${k}"]`); if (e) e.scrollTop = top; }
  if (key) {
    const n = root.querySelector(`[data-k="${CSS.escape(key)}"]`);
    if (n) { if (live !== null) n.value = live; n.focus({ preventScroll: true }); try { if (sel?.[0] != null) n.setSelectionRange(...sel); } catch { /* idem */ } }
  }
}

// ---------- Balão ancorado ----------
let openPop = null;
export function closePopover() { openPop?.(); openPop = null; }
export function popover(anchor, html, bind, { cls = "" } = {}) {
  closePopover();
  const el = document.createElement("div");
  el.className = `rq rq-pop ${cls}`;
  el.innerHTML = html;
  document.body.append(el);
  const place = () => {
    const a = anchor.getBoundingClientRect(), b = el.getBoundingClientRect(), m = 8;
    let x = a.left + a.width / 2 - b.width / 2, y = a.bottom + m;
    if (y + b.height > innerHeight - m) y = a.top - b.height - m;
    el.style.left = `${Math.max(m, Math.min(innerWidth - b.width - m, x))}px`;
    el.style.top = `${Math.max(m, Math.min(innerHeight - b.height - m, y))}px`;
  };
  place();
  const out = (ev) => { if (!el.contains(ev.target) && !anchor.contains?.(ev.target)) closePopover(); };
  const esckey = (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); closePopover(); } };
  addEventListener("pointerdown", out, true); addEventListener("keydown", esckey, true);
  openPop = () => { removeEventListener("pointerdown", out, true); removeEventListener("keydown", esckey, true); el.remove(); };
  bind?.(el, { close: closePopover, place });
  el.querySelector("button, input")?.focus({ preventScroll: true });
  return el;
}

/** Quem pode ver: todos, ninguém ou jogador a jogador. Salva a cada toque. */
export function revealPopover(anchor, value, onChange, { title } = {}) {
  const v = clone(value ?? { all: false, users: [] });
  const body = () => `<p class="rq-pop-title">${esc(title ?? t("Olho.titulo"))}</p>
    <div class="rq-reveal">
      <button type="button" data-all="1" class="rq-btn ${v.all ? "is-on" : ""}">${icon("eye")}<span>${esc(t("Olho.paraTodos"))}</span></button>
      <button type="button" data-all="0" class="rq-btn ${!v.all && !v.users.length ? "is-on" : ""}">${icon("eyeOff")}<span>${esc(t("Olho.ninguem"))}</span></button>
      <div class="rq-who">${players().map(u => { const on = v.all || v.users.includes(u.id);
        return `<button type="button" data-user="${u.id}" class="${on ? "is-on" : ""}" aria-pressed="${on}">
          <img src="${esc(u.character?.img ?? u.avatar ?? "icons/svg/mystery-man.svg")}" alt=""><span>${esc(u.name)}${u.character ? `<small>${esc(u.character.name)}</small>` : ""}</span>${icon(on ? "check" : "eyeOff")}</button>`; }).join("")
        || `<p class="rq-muted">${esc(t("Olho.semJogadores"))}</p>`}</div></div>`;
  popover(anchor, body(), (el) => el.addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    if (b.dataset.all) { v.all = b.dataset.all === "1"; v.users = []; }
    else {
      const all = players().map(u => u.id);
      if (v.all) { v.all = false; v.users = all; }
      const id = b.dataset.user;
      v.users = v.users.includes(id) ? v.users.filter(x => x !== id) : [...v.users, id];
      if (all.length > 1 && all.every(x => v.users.includes(x))) { v.all = true; v.users = []; }
    }
    el.innerHTML = body(); onChange(clone(v));
  }));
}

/** Menu simples: [{ icon, label, run, danger }] */
export function menuPopover(anchor, items, { title } = {}) {
  const list = items.filter(Boolean);
  popover(anchor, `${title ? `<p class="rq-pop-title">${esc(title)}</p>` : ""}<div class="rq-menu">${list.map((it, i) =>
    `<button type="button" data-i="${i}" class="${it.danger ? "is-danger" : ""} ${it.on ? "is-on" : ""}">${it.img ? `<img src="${esc(it.img)}" alt="">` : icon(it.icon)}<span>${esc(it.label)}</span></button>`).join("")}</div>`,
  (el, { close }) => el.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-i]"); if (!b) return;
    close(); list[b.dataset.i].run();
  }));
}

// ---------- Avisos e confirmações ----------
export function toast({ title, text = "", img = "", ico = "", action = null, onClick = null, ms = 6000 }) {
  let box = document.getElementById("rq-toasts");
  if (!box) { box = document.createElement("div"); box.id = "rq-toasts"; box.className = "rq"; box.setAttribute("role", "status"); document.body.append(box); }
  const el = document.createElement("div");
  el.className = "rq-toast";
  el.innerHTML = `${img ? `<img src="${esc(img)}" alt="">` : ico ? icon(ico) : ""}<div><strong>${esc(title)}</strong>${text ? `<span>${esc(text)}</span>` : ""}</div>
    ${action ? `<button type="button" class="rq-btn" data-go>${icon(action.icon ?? "undo")}<span>${esc(action.label)}</span></button>` : ""}`;
  const gone = () => { el.classList.add("is-out"); setTimeout(() => el.remove(), 250); };
  el.addEventListener("click", (ev) => { if (ev.target.closest("[data-go]")) action.run(); else onClick?.(); gone(); });
  box.append(el);
  while (box.children.length > 4) box.firstChild.remove();
  let timer = setTimeout(gone, ms);             // com o cursor em cima, o aviso espera
  el.addEventListener("pointerenter", () => clearTimeout(timer));
  el.addEventListener("pointerleave", () => { timer = setTimeout(gone, 2500); });
  return el;
}
/** Confirmação no topo de tudo. Devolve o id do botão, ou null se fechar. */
export function ask({ title, text = "", img = "", buttons }) {
  return new Promise(resolve => {
    const d = document.createElement("dialog");
    d.className = "rq rq-ask";
    d.innerHTML = `${img ? `<img src="${esc(img)}" alt="">` : ""}<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ""}
      <div class="rq-ask-row">${buttons.map(b => `<button type="button" class="rq-btn ${b.cls ?? ""}" data-id="${b.id}">${b.icon ? icon(b.icon) : ""}<span>${esc(b.label)}</span></button>`).join("")}</div>`;
    let answer = null;
    d.addEventListener("click", (ev) => { const b = ev.target.closest("[data-id]"); if (b) { answer = b.dataset.id; d.close(); } else if (ev.target === d) d.close(); });
    d.addEventListener("keydown", ev => ev.stopPropagation());
    d.addEventListener("close", () => { d.remove(); resolve(answer); });
    document.body.append(d);
    d.showModal();
  });
}
export const pickFile = (type, current, callback) =>
  new foundry.applications.apps.FilePicker.implementation({ type, current, callback }).render({ force: true });
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Texto simples do mestre: **negrito**, *itálico*, # subtítulo, - lista, > citação e links do Foundry. */
export async function richText(src) {
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  const out = [];
  for (const line of String(src ?? "").replace(/\r/g, "").split("\n")) {
    if (!line.trim()) continue;
    if (/^#+\s/.test(line)) out.push(`<h3>${inline(line.replace(/^#+\s/, ""))}</h3>`);
    else if (/^[-•]\s/.test(line)) out.push(`<p class="rq-li">${inline(line.replace(/^[-•]\s/, ""))}</p>`);
    else if (/^>\s?/.test(line)) out.push(`<p class="rq-quote">${inline(line.replace(/^>\s?/, ""))}</p>`);
    else out.push(`<p>${inline(line)}</p>`);
  }
  const html = out.join("");
  if (!/[@[]/.test(html)) return html;
  const TE = foundry.applications.ux.TextEditor.implementation;
  return TE.enrichHTML(html, { secrets: false }).catch(() => html);
}
export const dragData = (ev) => {
  try { return foundry.applications.ux.TextEditor.implementation.getDragEventData(ev) ?? {}; } catch { return {}; }
};
export const userSetting = (k) => game.settings.get(MOD, k);

/** Mantém uma janela inteira dentro da tela quando o navegador muda de tamanho. */
export function keepOnScreen(app) {
  const fit = foundry.utils.debounce(() => {
    if (!app.rendered) return;
    const p = app.position, width = Math.min(p.width, innerWidth - 8), height = Math.min(p.height, innerHeight - 8);
    app.setPosition({ width, height, left: Math.max(0, Math.min(p.left, innerWidth - width)), top: Math.max(0, Math.min(p.top, innerHeight - height)) });
  }, 150);
  addEventListener("resize", fit);
  return () => removeEventListener("resize", fit);
}
