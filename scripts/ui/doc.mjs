// O documento da quest: livro, pergaminho, pasta, celular… flutuando sobre a
// cena, sem moldura. O texto se diagrama sozinho nas páginas da arte.
import { MOD, SUPPORTS, FONTS, supportSrc, emblemSrc, route } from "../core/const.mjs";
import { t, read, canSee, visState, listNotes, saveNote, removeNote, progress, GROUP_VIEW } from "../core/store.mjs";
import * as ops from "../core/ops.mjs";
import { focusPin, hideTip } from "../core/pins.mjs";
import { paginate } from "./paginate.mjs";
import { esc, icon, button, clockSvg, eyeIcon, richText, revealPopover, toast, dragData, reducedMotion, closePopover } from "./dom.mjs";

const GUTTER = 58, BAR = 50;
const SECTION_ICON = { resumo: "scroll", npcs: "person", dicas: "hint", notas: "quill" };
const html = (s) => { const e = document.createElement("template"); e.innerHTML = s.trim(); return [...e.content.children]; };

export class QuestDoc extends foundry.applications.api.ApplicationV2 {
  static open = new Map();
  static show(entry, { section = null, front = true } = {}) {
    if (!entry || !read(entry) || !canSee(read(entry).vis)) return null;
    let app = this.open.get(entry.id);
    if (!app) { app = new this(entry); this.open.set(entry.id, app); }
    if (section) { app.opened = true; app.want = { section, offset: 0 }; }
    hideTip();
    app.render({ force: true }).then(() => { if (front) { app.bringToFront(); app.element?.querySelector(".rq-doc")?.focus({ preventScroll: true }); } });
    return app;
  }
  static refresh(id) {
    const list = id ? [this.open.get(id)] : [...this.open.values()];
    for (const a of list) if (a?.rendered) a.render();
  }

  constructor(entry) {
    super({ id: `rpg-quest-doc-${entry.id}` });
    this.entry = entry;
    this.at = 0;                         // primeira página à vista
    this.opened = false;                 // capa aberta?
    this.asPlayer = false;               // mestre conferindo a visão do grupo
    this.draft = { id: null, text: "", private: false };
    this.want = null;
  }
  static DEFAULT_OPTIONS = {
    classes: ["rq", "rq-doc-app"], window: { title: "Quest", resizable: false, minimizable: false }, position: { width: 900, height: 640 }
  };
  get title() { return read(this.entry)?.title ?? "Quest"; }
  get gm() { return game.user.isGM && !this.asPlayer; }
  get viewer() { return this.asPlayer ? GROUP_VIEW : game.user; }

  // ---------- Preparação (assíncrona) ----------
  async _renderHTML() {
    const q = read(this.entry), v = this.viewer;
    if (!q) return null;
    const f = q.look.fonts;
    await Promise.all(Object.values(f).flatMap(n => [document.fonts.load(`16px "${n}"`), document.fonts.load(`700 16px "${n}"`)])).catch(() => {});
    const hints = q.hints.filter(h => canSee(h.vis, v) && (h.text.trim() || this.gm));
    const pages = q.pages.filter(p => canSee(p.vis, v));
    const [desc, hintHtml, pageHtml, npcs] = await Promise.all([
      canSee(q.descVis, v) ? richText(q.description) : "",
      Promise.all(hints.map(h => richText(h.text))), Promise.all(pages.map(p => richText(p.text))),
      Promise.all(q.npcs.filter(n => canSee(n.vis, v)).map(async n => ({ ...n, actor: await fromUuid(n.uuid).catch(() => null) })))
    ]);
    return { q, desc, hints: hints.map((h, i) => ({ ...h, html: hintHtml[i] })), pages: pages.map((p, i) => ({ ...p, html: pageHtml[i] })), npcs };
  }

  // ---------- Montagem ----------
  _replaceHTML(d, content) {
    // Na primeira vez o Foundry chama isto antes de pôr a janela na tela, e
    // sem estar na tela não há como medir o texto: _onFirstRender termina.
    if (content.isConnected) this.build(d, content); else this.late = [d, content];
  }
  build(d, content) {
    if (!d) { content.innerHTML = ""; return; }
    this.data = d;
    const sup = this.sup = SUPPORTS[d.q.look.support];
    if (!sup.closed) this.opened = true;
    this.measure();
    const f = d.q.look.fonts, k = (n) => FONTS[n]?.k ?? 1;
    const compose = content.querySelector(".rq-compose textarea");
    const typing = compose && document.activeElement === compose ? [compose.selectionStart, compose.selectionEnd] : null;
    content.innerHTML = `<div class="rq-doc turn-${sup.turn} tone-${sup.tone} sup-${d.q.look.support} ${this.gm ? "is-gm" : ""} ${this.opened ? "is-open" : "is-closed"}" tabindex="-1"
      style="--w:${this.w}px;--h:${this.h}px;--fs:${this.fs}px;--ft:'${f.title}';--fb:'${f.body}';--fn:'${f.notes}';--kt:${k(f.title)};--kb:${k(f.body)};--kn:${k(f.notes)};--art:url('${route(supportSrc(d.q.look.support))}');--spine:${this.spine}%">
      <div class="rq-stage"><div class="rq-art"></div><div class="rq-pages"></div></div>
      ${this.toolsHTML(d.q)}
    </div>`;
    const doc = this.doc = content.firstElementChild;
    if (this.opened) { this.compose(doc); this.showView(); } else this.showCover(doc, d.q);
    this.bind(doc);
    if (typing) { const a = doc.querySelector(".rq-compose textarea"); a?.focus({ preventScroll: true }); a?.setSelectionRange(...typing); }
    // Se a arte mudou de tamanho, o documento cresce a partir do centro.
    const next = { width: this.w + GUTTER * 2, height: this.h + BAR * 2 }, p = this.position;
    if (this.sized) Object.assign(next, { left: p.left + (p.width - next.width) / 2, top: p.top + (p.height - next.height) / 2 });
    this.sized = true;
    this.setPosition(next);
  }

  /** Tamanho da arte: cabe na tela, respeita a proporção e o zoom escolhido. */
  measure() {
    const sup = this.sup, side = document.getElementById("sidebar")?.getBoundingClientRect();
    const freeW = (side?.left > innerWidth / 2 ? side.left : innerWidth) - GUTTER * 2 - 16, freeH = innerHeight - BAR * 2 - 8;
    const zoom = game.settings.get(MOD, "docZoom") || 1, wide = sup.ratio > 1;
    const base = Math.min(wide ? 1160 : 900, freeW, Math.min(wide ? 760 : 900, freeH) * sup.ratio);
    // O teto inclui as bolinhas em volta: a de mudar o tamanho nunca pode sair da tela.
    const most = Math.max(160, Math.min(innerWidth - GUTTER * 2, (innerHeight - BAR * 2) * sup.ratio));
    this.maxZoom = most / base;
    const w = Math.min(most, Math.max(Math.min(300, most), base * zoom));
    this.w = Math.round(w); this.h = Math.round(w / sup.ratio);
    this.fs = Math.max(11, this.w * sup.fs / 100) * (game.settings.get(MOD, "textSize") || 1);
    const p = sup.pages;
    this.per = p.length;
    this.spine = this.per > 1 ? (p[0][0] + p[0][2] + p[1][0]) / 2 : 50;
  }

  toolsHTML(q) {
    const g = game.user.isGM;
    return `<div class="rq-tools">
        <span class="rq-ib rq-grip" data-drag data-tooltip="${esc(t("Doc.arrastar"))}">${icon("grip")}</span>
        ${button("map", "pin", t("Doc.mapa"))}
        ${g ? button("edit", "edit", t("Doc.editar")) + button("share", "share", t("Doc.mostrar"))
            + button("asPlayer", this.asPlayer ? "eyeOff" : "mask", t(this.asPlayer ? "Doc.voltarMestre" : "Doc.comoJogador"), { cls: this.asPlayer ? "is-on" : "" }) : ""}
        ${button("shut", "close", t("Fechar"))}
      </div>
      ${this.opened ? `<button type="button" class="rq-ib rq-turn is-prev" data-act="prev" aria-label="${esc(t("Doc.anterior"))}">${icon("prev")}</button>
      <button type="button" class="rq-ib rq-turn is-next" data-act="next" aria-label="${esc(t("Doc.proxima"))}">${icon("next")}</button>
      <nav class="rq-tabs" aria-label="${esc(t("Doc.secoes"))}"></nav>
      <span class="rq-ib rq-zoom" data-zoom data-tooltip="${esc(t("Doc.tamanho"))}">${icon("resize")}</span>` : ""}`;
  }

  eye(path, v) {
    if (!this.gm) return "";
    const s = visState(v);
    return `<button type="button" class="rq-eye is-${s}" data-act="reveal" data-path="${path}" data-tooltip="${esc(t(`Olho.${s}`))}" aria-label="${esc(t(`Olho.${s}`))}">${icon(eyeIcon(v))}</button>`;
  }
  secret(v) { return this.gm && visState(v) === "oculto" ? "is-secret" : ""; }

  /** Texto do mestre em blocos que podem ser cortados entre páginas. */
  prose(str, cls = "") {
    return html(str).map(el => { el.classList.add("rq-prose"); if (cls) el.classList.add(...cls.split(" ").filter(Boolean)); if (el.tagName === "H3") el.dataset.keep = ""; else el.dataset.split = ""; return el; });
  }

  blocks() {
    const { q, desc, hints, pages, npcs } = this.data, out = [];
    const add = (section, els, start = false) => els.forEach((el, i) => out.push({ el, section, start: i === 0 && start }));
    const head = (section, title, start) => add(section, html(`<h2 class="rq-h" data-keep>${esc(title)}</h2>`), start);
    const make = {
      resumo: () => {
        const p = progress(q, this.viewer), many = q.stages.length > 1;
        add("resumo", html(`<header class="rq-title" data-keep><span class="rq-mark" style="--m:url('${route(emblemSrc(q.emblem))}')"></span><h1>${esc(q.title)}</h1></header>
          <div class="rq-state is-${q.status}">
            <${this.gm ? 'button type="button" data-act="status"' : "span"} class="rq-status">${icon(q.status)}<span>${esc(t(`Status.${q.status}`))}</span></${this.gm ? "button" : "span"}>
            ${p.total > 1 ? `<span class="rq-count">${p.done}/${p.total}</span>` : ""}
            ${q.clock.enabled ? clockSvg(q.clock, { act: this.gm ? "clock" : "" }) : ""}
            ${this.eye("vis", q.vis)}
          </div>`), true);
        if (desc) {
          const list = this.prose(desc, this.secret(q.descVis));
          if (this.gm && list[0]) list[0].insertAdjacentHTML("afterbegin", this.eye("descVis", q.descVis));
          add("resumo", list);
        }
        const rows = [];
        q.stages.forEach((s, i) => {
          if (i > q.stage) return;
          if (many) rows.push(...html(`<h3 class="rq-step ${i < q.stage ? "is-past" : ""}" ${i < q.stage ? "" : "data-keep"}>${i < q.stage ? icon("check") : ""}<span>${esc(s.title)}</span></h3>`));
          if (i < q.stage) return;
          for (const o of s.objectives) {
            if (!canSee(o.vis, this.viewer) || !(o.label || this.gm)) continue;
            rows.push(...html(`<div class="rq-obj ${o.done ? "is-done" : ""} ${this.secret(o.vis)}">
              <${this.gm ? `button type="button" data-act="tick" data-id="${o.id}" aria-pressed="${o.done}" aria-label="${esc(t("Objetivo.marcar"))}"` : "span"} class="rq-box">${o.done ? icon("check") : ""}</${this.gm ? "button" : "span"}>
              <button type="button" class="rq-obj-text" data-act="objective" data-id="${o.id}" data-tooltip="${esc(t("Doc.mapa"))}">${esc(o.label)}</button>${this.eye(`obj.${o.id}`, o.vis)}</div>`));
          }
        });
        if (rows.length) { if (!many) add("resumo", html(`<h2 class="rq-h is-sub" data-keep>${esc(t("Doc.objetivos"))}</h2>`)); add("resumo", rows); }
      },
      npcs: () => {
        if (!npcs.length) return;
        head("npcs", t("Secao.npcs"), "soft");
        add("npcs", npcs.flatMap(n => html(`<div class="rq-npc ${this.secret(n.vis)}">
          <button type="button" data-act="npc" data-uuid="${esc(n.uuid)}"><img src="${esc(n.actor?.img ?? "icons/svg/mystery-man.svg")}" alt=""><span><strong>${esc(n.actor?.name ?? t("Npc.sumiu"))}</strong>${n.role ? `<em>${esc(n.role)}</em>` : ""}</span></button>
          ${this.eye(`npc.${n.id}`, n.vis)}</div>`)));
      },
      dicas: () => {
        if (!hints.length) return;
        head("dicas", t("Secao.dicas"), "soft");
        for (const h of hints) {
          const list = this.prose(h.html || "<p>…</p>", `rq-hint ${this.secret(h.vis)}`);
          list.slice(1).forEach(e => e.classList.add("is-more"));
          list[0].insertAdjacentHTML("afterbegin", this.eye(`dica.${h.id}`, h.vis));
          add("dicas", list);
        }
      },
      notas: () => {
        head("notas", t("Secao.notas"), true);
        const notes = listNotes(this.entry.id, this.asPlayer ? GROUP_VIEW : game.user);
        for (const n of notes) {
          if (this.draft.id === n.id) { add("notas", [this.composer()]); continue; }
          const mine = n.author === game.user.id && !this.asPlayer, date = new Date(n.at).toLocaleDateString(game.i18n.lang, { day: "2-digit", month: "2-digit" });
          const body = this.prose(n.text.split("\n").filter(x => x.trim()).map(x => `<p>${esc(x)}</p>`).join(""), "rq-note");
          body.forEach(e => e.classList.remove("rq-prose"));
          add("notas", body);
          add("notas", html(`<footer class="rq-sign" data-author="${n.author}" data-id="${n.id}"><span>— ${esc(n.name)}, ${date}</span>
            ${n.private ? `<span class="rq-only" data-tooltip="${esc(t("Nota.particular"))}">${icon("lock")}</span>` : ""}
            ${mine ? `<button type="button" data-act="noteEdit" aria-label="${esc(t("Nota.editar"))}" data-tooltip="${esc(t("Nota.editar"))}">${icon("edit")}</button>` : ""}
            ${mine || this.gm ? `<button type="button" data-act="noteDel" aria-label="${esc(t("Nota.apagar"))}" data-tooltip="${esc(t("Nota.apagar"))}">${icon("trash")}</button>` : ""}</footer>`));
        }
        if (!this.draft.id && !this.asPlayer) add("notas", [this.composer()]);
      }
    };
    for (const s of q.sections) {
      if (make[s]) { make[s](); continue; }
      const p = pages.find(x => x.id === s);
      if (!p || !(p.title || p.html || p.img || this.gm)) continue;
      const size = p.html ? (p.size === "inteira" ? "inteira" : "meia") : "inteira";
      const img = p.img ? html(`<img class="rq-plate is-${size} ${p.title && size === "inteira" ? "has-head" : ""}" src="${esc(p.img)}" alt="" data-act="zoomImg">`) : [];
      let first = true;
      const put = (els) => { if (els.length) { add(p.id, els, first); first = false; } };
      if (p.title || this.gm) put(html(`<h2 class="rq-h ${this.secret(p.vis)}" ${img.length || p.html ? "data-keep" : ""}>${esc(p.title)}${this.eye(`pagina.${p.id}`, p.vis)}</h2>`));
      put(img); put(this.prose(p.html, this.secret(p.vis)));
    }
    return out;
  }
  composer() {
    const d = this.draft;
    return html(`<form class="rq-compose"><textarea rows="${d.id ? 4 : 2}" data-k="nota" placeholder="${esc(t("Nota.escreva"))}">${esc(d.text)}</textarea>
      <div><button type="button" class="rq-lockbtn" data-act="noteLock" aria-pressed="${d.private}">${icon(d.private ? "lock" : "unlock")}<span>${esc(t(d.private ? "Nota.soMestre" : "Nota.todosLeem"))}</span></button>
      ${d.id ? `<button type="button" data-act="noteCancel">${esc(t("Cancelar"))}</button>` : ""}
      <button type="button" class="is-go" data-act="noteSave">${icon("quill")}<span>${esc(t(d.id ? "Salvar" : "Nota.anotar"))}</span></button></div></form>`)[0];
  }

  box(i) {
    const [x, y, w, h] = this.sup.pages[i % this.per], el = document.createElement("section");
    el.className = "rq-page"; el.style.cssText = `left:${x}%;top:${y}%;width:${w}%;height:${h}%`;
    return el;
  }
  compose(doc) {
    const layer = doc.querySelector(".rq-pages"), els = [], has = (p, id) => p.sections.includes(id);
    const old = this.pages?.[this.at]?.sections[0], off = old ? this.at - this.pages.findIndex(p => has(p, old)) : 0;
    const pages = paginate(this.blocks(), (i) => { els.at(-1)?.remove(); const b = this.box(i); els.push(b); layer.append(b); return b; });
    if (pages.length % this.per) { els.push(this.box(els.length)); pages.push({ sections: [], nodes: [] }); }
    layer.replaceChildren();
    this.pages = pages.map((p, i) => ({ ...p, el: els[i] }));
    const w = this.want ?? (old ? { section: old, offset: off } : null);
    this.want = null;
    if (w) {
      const mine = w.note ? this.pages.findIndex(p => p.nodes.some(n => n.dataset?.id === w.note)) : -1;
      const first = this.pages.findIndex(p => has(p, w.section)), last = this.pages.findLastIndex(p => has(p, w.section));
      this.at = mine >= 0 ? mine : first < 0 ? 0 : w.offset === "end" ? last : Math.min(first + w.offset, last);
    }
    this.at = Math.max(0, Math.min(this.at, this.pages.length - 1));
    this.at -= this.at % this.per;
  }
  view(at) { return this.pages.slice(at, at + this.per).map(p => p.el); }
  showView() {
    this.doc.querySelector(".rq-pages").replaceChildren(...this.view(this.at));
    this.updateNav();
  }
  updateNav() {
    const d = this.doc, here = new Set(this.pages.slice(this.at, this.at + this.per).flatMap(p => p.sections)), seen = [...new Set(this.pages.flatMap(p => p.sections))];
    const label = (s) => SECTION_ICON[s] ? t(`Secao.${s}`) : this.data.q.pages.find(p => p.id === s)?.title || t("Pagina.semTitulo");
    d.querySelector(".rq-tabs").innerHTML = seen.map(s => `<button type="button" data-act="section" data-id="${s}" class="${here.has(s) ? "is-on" : ""}" ${here.has(s) ? 'aria-current="true"' : ""} data-tooltip="${esc(label(s))}">${icon(SECTION_ICON[s] ?? "page")}<span>${esc(label(s))}</span></button>`).join("");
    d.querySelector(".is-prev").disabled = this.at === 0 && !this.sup.closed;
    d.querySelector(".is-next").disabled = this.at + this.per >= this.pages.length;
  }

  // ---------- Capa ----------
  showCover(doc, q) {
    const c = this.sup.closed, [x, y, w, rot, size] = c.title, [ex, ey, ew, er] = c.emblem;
    const cw = Math.min(this.h * 0.94 * c.ratio, Math.max(this.w, 720), innerWidth - 40);
    const el = html(`<button type="button" class="rq-cover tone-${c.tone} ${c.screen ? "is-screen" : ""}" data-act="unfold" aria-label="${esc(t("Doc.abrir", { titulo: q.title }))}"
      style="width:${cw}px;height:${cw / c.ratio}px;background-image:url('${route(supportSrc(q.look.support, !c.screen))}')">
      <span class="rq-cover-title" style="left:${x}%;top:${y}%;width:${w}%;font-size:${cw * size / 100}px;--rot:${rot}deg">${esc(q.title)}</span>
      <span class="rq-mark" style="left:${ex}%;top:${ey}%;width:${ew}%;--rot:${er}deg;--m:url('${route(emblemSrc(q.emblem))}')"></span>
      ${c.lock ? `<span class="rq-cover-lock" style="left:${c.lock[0]}%;top:${c.lock[1]}%;width:${c.lock[2]}%">${icon("lock")}</span><span class="rq-cover-hint" style="left:${c.hint[0]}%;top:${c.hint[1]}%;font-size:${cw * size / 220}px">${esc(t("Doc.desbloquear"))}</span>` : ""}
    </button>`)[0];
    doc.querySelector(".rq-stage").append(el);
    // Título comprido encolhe até caber na etiqueta.
    const title = el.querySelector(".rq-cover-title"), max = (cw / c.ratio) * c.title[5] / 100;
    for (let s = cw * size / 100; s > 5 && (title.scrollHeight > max || title.scrollWidth > title.clientWidth + 1); s *= 0.93) title.style.fontSize = `${s}px`;
  }
  async unfold() {
    if (this.busy) return;
    this.busy = true;
    const cover = this.doc.querySelector(".rq-cover");
    this.opened = true;
    if (!cover || reducedMotion()) { await this.render(); this.busy = false; return; }
    await this.render();
    const stage = this.doc.querySelector(".rq-stage");
    stage.append(cover); cover.style.pointerEvents = "none";
    const leaf = this.sup.turn === "leaf", o = { duration: leaf ? 620 : 420, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards" };
    const inner = [stage.querySelector(".rq-art"), stage.querySelector(".rq-pages")];
    for (const e of inner) e.animate([{ opacity: 0, transform: leaf ? "scaleX(.55)" : this.sup.turn === "sheet" ? "scaleY(.3)" : "none" }, { opacity: 1, transform: "none" }], { ...o, fill: "backwards" });
    cover.style.transformOrigin = leaf ? "0 50%" : "50% 50%";
    await cover.animate(leaf ? [{ transform: "translate(-50%,-50%) perspective(1800px) rotateY(0)", opacity: 1 }, { opacity: 1, offset: 0.6 }, { transform: "translate(-50%,-50%) perspective(1800px) rotateY(-115deg)", opacity: 0 }]
      : [{ transform: "translate(-50%,-50%)", opacity: 1 }, { transform: `translate(-50%,-50%) scale(${this.sup.turn === "sheet" ? "1.04,.5" : "1.03"})`, opacity: 0 }], o).finished.catch(() => {});
    cover.remove(); this.busy = false;
    this.doc?.focus({ preventScroll: true });
  }

  // ---------- Virar página ----------
  async turn(dir, to = null) {
    if (this.busy || !this.opened) return;
    const next = to ?? this.at + dir * this.per;
    if (next < 0) { if (this.sup.closed) { this.opened = false; this.at = 0; this.pages = null; await this.render(); } return; }
    if (next >= this.pages.length || next === this.at) return;
    const from = this.at, layer = this.doc.querySelector(".rq-pages"), stage = this.doc.querySelector(".rq-stage"), kind = reducedMotion() ? "none" : this.sup.turn;
    this.busy = true; this.at = next; this.updateNav();
    const cur = this.view(from), nxt = this.view(next);
    const done = (a) => a.finished.catch(() => {});
    if (kind === "leaf") {
      const p = this.sup.pages, top = Math.min(p[0][1], p[1][1]) - 4, bot = 100 - Math.max(p[0][1] + p[0][3], p[1][1] + p[1][3]) - 4;
      const clip = { l: `inset(${top}% ${100 - this.spine}% ${bot}% ${p[0][0] - 4}%)`, r: `inset(${top}% ${100 - p[1][0] - p[1][2] - 4}% ${bot}% ${this.spine}%)` };
      const leaf = html(`<div class="rq-leaf"><div class="rq-face is-front" style="clip-path:${clip.r}"><div class="rq-art"></div></div><div class="rq-face is-back" style="clip-path:${clip.l}"><div class="rq-art"></div></div></div>`)[0];
      const [front, back] = leaf.children;
      if (dir > 0) { front.append(cur[1]); back.append(nxt[0]); layer.replaceChildren(cur[0], nxt[1]); }
      else { front.append(nxt[1]); back.append(cur[0]); layer.replaceChildren(nxt[0], cur[1]); }
      stage.append(leaf);
      const k = [{ transform: "rotateY(0deg)" }, { transform: "rotateY(-180deg)" }];
      await done(leaf.animate(dir > 0 ? k : k.reverse(), { duration: 640, easing: "cubic-bezier(.45,.05,.3,1)", fill: "forwards" }));
      leaf.remove();
    } else if (kind === "sheet") {
      const sheet = html('<div class="rq-sheet"><div class="rq-art"></div></div>')[0];
      sheet.append(...(dir > 0 ? cur : nxt)); if (dir > 0) layer.replaceChildren(...nxt);
      stage.append(sheet);
      const k = [{ transform: "none", opacity: 1 }, { transform: "translate(-14%,-7%) rotate(-7deg)", opacity: 0 }];
      await done(sheet.animate(dir > 0 ? k : k.reverse(), { duration: 420, easing: "cubic-bezier(.4,0,.3,1)", fill: "forwards" }));
      sheet.remove();
    } else if (kind === "slide" || kind === "fade") {
      const x = kind === "slide" ? 100 * dir : 0, o = { duration: kind === "slide" ? 300 : 220, easing: "cubic-bezier(.3,0,.2,1)" };
      layer.append(...nxt);
      const frames = (el, k) => el.animate(k, { ...o, fill: "both" });
      const all = [...cur.map(e => frames(e, [{ transform: "none", opacity: 1 }, { transform: `translateX(${-x}%)`, opacity: 0 }])), ...nxt.map(e => frames(e, [{ transform: `translateX(${x}%)`, opacity: 0 }, { transform: "none", opacity: 1 }]))];
      await Promise.all(all.map(done)); all.forEach(a => a.cancel());
    }
    this.busy = false;
    if (this.rendered) this.showView();
  }
  goSection(id) {
    const i = this.pages.findIndex(p => p.sections.includes(id)); if (i < 0) return;
    const to = i - i % this.per; this.turn(to > this.at ? 1 : -1, to);
  }

  // ---------- Interação ----------
  bind(doc) {
    doc.addEventListener("click", (ev) => { const b = ev.target.closest("[data-act]"); if (b && doc.contains(b) && !this.moved) this.act(b, ev); });
    doc.addEventListener("input", (ev) => { if (ev.target.matches(".rq-compose textarea")) this.draft.text = ev.target.value; });
    doc.addEventListener("keydown", (ev) => {
      if (ev.target.matches("textarea")) { ev.stopPropagation(); if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) this.saveDraft(); return; }
      if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches("path[data-act]")) { ev.preventDefault(); this.act(ev.target, ev); }
      const dir = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[ev.key];
      if (dir) { ev.preventDefault(); ev.stopPropagation(); if (this.opened) this.turn(dir); else if (dir > 0) this.unfold(); }
    });
    doc.addEventListener("pointerdown", (ev) => this.press(ev, doc));
    if (game.user.isGM) {
      doc.addEventListener("dragover", ev => ev.preventDefault());
      doc.addEventListener("drop", (ev) => { ev.preventDefault(); ev.stopPropagation(); ops.addNpc(this.entry, dragData(ev)); });
    }
  }
  /** Arrastar pela arte ou pela alça, virar pela borda, deslizar no toque, mudar o tamanho. */
  press(ev, doc) {
    this.moved = false;
    if (ev.button !== 0) return;
    const grip = ev.target.closest("[data-drag]"), zoom = ev.target.closest("[data-zoom]");
    const page = ev.target.closest(".rq-page"), cover = ev.target.closest(".rq-cover"), stage = ev.target.closest(".rq-stage");
    const busy = ev.target.closest("a, input, textarea, .rq-page button, path[data-act]");
    if (!grip && !zoom && (!stage || busy)) return;
    const touch = ev.pointerType === "touch", select = page && !touch;
    if (select) return;
    if (!page) ev.preventDefault();
    const sx = ev.clientX, sy = ev.clientY, { left, top } = this.position, z0 = Math.min(game.settings.get(MOD, "docZoom") || 1, this.maxZoom), w0 = this.w;
    let z = z0;
    const move = (m) => {
      const dx = m.clientX - sx, dy = m.clientY - sy;
      if (!this.moved && Math.hypot(dx, dy) < 6) return;
      this.moved = true;
      if (zoom) { z = Math.max(0.45, Math.min(1.6, this.maxZoom, z0 * (w0 + dx * 2) / w0)); doc.querySelector(".rq-stage").style.scale = z / z0; return; }
      if (page) return;
      this.setPosition({ left: left + dx, top: top + dy });
    };
    const up = (u) => {
      removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
      const dx = u.clientX - sx;
      if (zoom && this.moved) { game.settings.set(MOD, "docZoom", Number(z.toFixed(2))).then(() => this.render()); }
      else if (page && Math.abs(dx) > 45) this.turn(dx < 0 ? 1 : -1);
      else if (!this.moved && stage && !page && !cover && this.opened) {
        const r = stage.getBoundingClientRect(), x = (u.clientX - r.left) / r.width;
        if (x > 0.86) this.turn(1); else if (x < 0.14) this.turn(-1);
      }
      setTimeout(() => { this.moved = false; }, 0);
    };
    addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  }
  async act(b) {
    const { act, id } = b.dataset, e = this.entry, gm = game.user.isGM;
    switch (act) {
      case "unfold": return this.unfold();
      case "prev": return this.turn(-1);
      case "next": return this.turn(1);
      case "section": return this.goSection(id);
      case "shut": return this.close();
      case "map": return this.peek(null);
      case "objective": return this.peek(id);
      case "npc": return openActor(b.dataset.uuid);
      case "zoomImg": return showImage(b.getAttribute("src"), this.title);
      case "noteLock": this.draft.private = !this.draft.private; b.setAttribute("aria-pressed", this.draft.private);
        b.innerHTML = `${icon(this.draft.private ? "lock" : "unlock")}<span>${esc(t(this.draft.private ? "Nota.soMestre" : "Nota.todosLeem"))}</span>`; return;
      case "noteSave": return this.saveDraft();
      case "noteCancel": this.draft = { id: null, text: "", private: false }; return this.render();
      case "noteEdit": {
        const n = listNotes(e.id).find(x => x.id === b.closest("footer").dataset.id); if (!n) return;
        this.draft = { id: n.id, text: n.text, private: n.private, at: n.at }; await this.render(); return this.element.querySelector(".rq-compose textarea")?.focus();
      }
      case "noteDel": {
        const f = b.closest("footer"), n = listNotes(e.id).find(x => x.id === f.dataset.id); if (!n) return;
        await removeNote(e.id, n.author, n.id);
        return toast({ title: t("Aviso.apagou.nota"), ico: "trash", action: { label: t("Desfazer"), run: () => game.users.get(n.author)?.update({ [`flags.${MOD}.notes.${e.id}.${n.id}`]: { text: n.text, private: n.private, at: n.at } }) } });
      }
    }
    if (!gm) return;
    switch (act) {
      case "edit": { const { QuestEditor } = await import("./editor.mjs"); return QuestEditor.show(e, this.opened ? this.pages?.[this.at]?.sections[0] : null); }
      case "share": return ops.showToPlayers(e);
      case "asPlayer": this.asPlayer = !this.asPlayer; return this.render();
      case "status": return ops.statusMenu(b, e);
      case "tick": return ops.tickObjective(e, id, b.getAttribute("aria-pressed") !== "true");
      case "clock": return ops.clickClock(e, Number(b.dataset.v));
      case "reveal": return revealPopover(b, ops.visAt(read(e), b.dataset.path).get(), (v) => ops.setVis(e, b.dataset.path, v));
    }
  }
  /** Mostra o pin no mapa; o documento fica quase transparente por um instante para não tapá-lo. */
  async peek(oid) {
    if (!await focusPin(this.entry, oid)) return;
    const el = this.element; el?.classList.add("is-peek");
    clearTimeout(this.peekTimer); this.peekTimer = setTimeout(() => el?.classList.remove("is-peek"), 2600);
  }
  async saveDraft() {
    const d = this.draft, text = d.text.trim();
    if (!text) return;
    const q = { ...d, text, id: d.id ?? undefined };
    this.draft = { id: null, text: "", private: d.private };
    q.id ??= foundry.utils.randomID();
    this.want = { section: "notas", offset: "end", note: q.id };
    document.activeElement?.blur?.();
    await saveNote(this.entry.id, q);
  }

  // ---------- Ciclo de vida ----------
  async _renderFrame(o) { const f = await super._renderFrame(o); f.querySelector(".window-header")?.setAttribute("hidden", ""); return f; }
  async _onFirstRender(c, o) {
    await super._onFirstRender?.(c, o);
    if (this.late) { this.build(...this.late); this.late = null; }
    const side = document.getElementById("sidebar")?.getBoundingClientRect(), right = side?.left > innerWidth / 2 ? side.left : innerWidth;
    const n = (QuestDoc.open.size - 1) * 26;
    this.setPosition({ left: Math.max(0, (right - this.w) / 2 - GUTTER + n), top: Math.max(-BAR + 8, (innerHeight - this.h) / 2 - BAR + n) });
    this._onResize = foundry.utils.debounce(() => this.rendered && this.render(), 200);
    addEventListener("resize", this._onResize);
  }
  async close(o = {}) { closePopover(); return super.close({ ...o, animate: false }); }
  _onClose(o) { super._onClose(o); removeEventListener("resize", this._onResize); QuestDoc.open.delete(this.entry.id); }
}

export async function openActor(uuid) {
  const a = await fromUuid(uuid).catch(() => null);
  if (!a) return toast({ title: t("Npc.sumiu"), ico: "info", ms: 3000 });
  if (a.testUserPermission(game.user, "LIMITED")) return a.sheet.render({ force: true });
  return showImage(a.img, a.name);
}
export const showImage = (src, title) => new foundry.applications.apps.ImagePopout({ src, window: { title } }).render({ force: true });
