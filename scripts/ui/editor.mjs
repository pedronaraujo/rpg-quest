// Editor do mestre: tudo o que monta a quest, separado do documento que os
// jogadores leem. Grava sozinho; o documento aberto ao lado é a prévia ao vivo.
import { MOD, STATUS, EMBLEMS, SYSTEMS, SUPPORTS, PIN_SETS, FONTS, FX, ROLES, LOOKS, thumbSrc, emblemSrc, PATH } from "../core/const.mjs";
import { t, read, mutate, findObjective, newObjective, newStage, uid, vis, visState, format } from "../core/store.mjs";
import * as ops from "../core/ops.mjs";
import { pinSrc, pinsOf, placePins, focusPin } from "../core/pins.mjs";
import { QuestDoc, openActor } from "./doc.mjs";
import { playFx, playSound, defaultSound } from "./fx.mjs";
import { esc, icon, button, eyeIcon, dressFrame, swapHTML, revealPopover, pickFile, dragData, clockSvg, toast, closePopover, keepOnScreen } from "./dom.mjs";

const TABS = [["resumo", "scroll"], ["etapas", "flag"], ["npcs", "person"], ["dicas", "hint"], ["paginas", "page"], ["visual", "look"], ["fx", "film"]];
const SECTION_ICON = { resumo: "scroll", npcs: "person", dicas: "hint", notas: "quill" };

export class QuestEditor extends foundry.applications.api.ApplicationV2 {
  static open = new Map();
  static show(entry, section = null, { fresh = false } = {}) {
    if (!game.user.isGM || !read(entry)) return null;
    let app = this.open.get(entry.id);
    if (!app) { app = new this(entry); this.open.set(entry.id, app); }
    if (section) app.tab = TABS.some(([k]) => k === section) ? section : section === "notas" ? "resumo" : "paginas";
    app.render({ force: true }).then(() => { app.bringToFront(); if (fresh) app.element.querySelector("[data-k=title]")?.select(); });
    return app;
  }
  static refresh(id) { this.open.get(id)?.rendered && this.open.get(id).render(); }

  constructor(entry) { super({ id: `rpg-quest-editor-${entry.id}` }); this.entry = entry; this.tab = "resumo"; this.pending = new Map(); }
  static DEFAULT_OPTIONS = { classes: ["rq", "rq-window", "rq-editor"], window: { title: "RQ.Editor.titulo", resizable: true, minimizable: false }, position: { width: 780, height: 660 } };
  async _renderFrame(o) { const f = await super._renderFrame(o); dressFrame(f); return f; }
  async _onFirstRender(c, o) {
    await super._onFirstRender?.(c, o);
    const h = Math.min(680, innerHeight - 60), w = Math.min(780, innerWidth - 20);
    this.setPosition({ width: w, height: h, left: Math.max(10, Math.min(130, innerWidth - w - 10)), top: Math.max(10, (innerHeight - h) / 2) });
    this.bind(this.element.querySelector(".window-content"));
    this.unfit = keepOnScreen(this);
  }

  /** Objetivos da etapa atual em diante que ainda não têm pin. */
  unplaced(q, pins) { return q.stages.slice(q.stage).flatMap(s => s.objectives).filter(o => !o.done && !pins.some(p => p.oid === o.id)); }

  // ---------- Telas ----------
  async _renderHTML() {
    const q = read(this.entry);
    if (!q) return "";
    const pins = pinsOf(this.entry), missing = this.unplaced(q, pins).length;
    const alert = { etapas: missing };
    return `<header class="rq-ed-head">
        <img src="${esc(pinSrc(q))}" alt=""><h2>${esc(q.title)}</h2>
        <button type="button" class="rq-btn is-${visState(q.vis)}" data-act="vis" data-path="vis">${icon(eyeIcon(q.vis))}<span>${esc(t(`Olho.${visState(q.vis)}`))}</span></button>
        ${button("doc", "book", t("Editor.verDocumento"), { text: true })}
      </header>
      <div class="rq-ed-body"><nav class="rq-ed-nav" role="tablist">${TABS.map(([k, i]) => `<button type="button" role="tab" data-act="tab" data-id="${k}" aria-selected="${k === this.tab}" class="${k === this.tab ? "is-on" : ""}">${icon(i)}<span>${esc(t(`Editor.aba.${k}`))}</span>${alert[k] ? `<b data-tooltip="${esc(t(alert[k] === 1 ? "Pin.umSemPin" : "Pin.semPin", { n: alert[k] }))}">${alert[k]}</b>` : ""}</button>`).join("")}</nav>
      <div class="rq-ed-main rq-scroll" data-scroll="${this.tab}">${this[`tab_${this.tab}`](q, pins)}</div></div>`;
  }
  field(k, label, value, { area = 0, ph = "", hint = "", cls = "" } = {}) {
    return `<label class="rq-field ${cls}"><span>${esc(label)}</span>${area
      ? `<textarea rows="${area}" data-k="${k}" data-f="${k}" placeholder="${esc(ph)}">${esc(value)}</textarea>`
      : `<input type="text" data-k="${k}" data-f="${k}" value="${esc(value)}" placeholder="${esc(ph)}">`}${hint ? `<small>${esc(hint)}</small>` : ""}</label>`;
  }
  eye(path, v) { return button("vis", eyeIcon(v), t(`Olho.${visState(v)}`), { cls: `rq-vis is-${visState(v)}`, data: `data-path="${path}"` }); }
  handle() { return `<button type="button" class="rq-ib rq-sort" data-sort data-tooltip="${esc(t("Editor.reordenar"))}" aria-label="${esc(t("Editor.reordenar"))}">${icon("sort")}</button>`; }

  tab_resumo(q) {
    return `${this.field("title", t("Campo.titulo"), q.title, { cls: "is-big" })}
      <div class="rq-with-eye">${this.field("description", t("Campo.descricao"), q.description, { area: 7, ph: t("Campo.descricaoDica"), hint: t("Campo.formatacao") })}${this.eye("descVis", q.descVis)}</div>
      <h3>${esc(t("Status.titulo"))}</h3>
      <div class="rq-status-pick">${STATUS.map(s => `<button type="button" data-act="status" data-id="${s}" class="${s === q.status ? "is-on" : ""}" aria-pressed="${s === q.status}"><img src="${esc(pinSrc(q, s))}" alt=""><span>${esc(t(`Status.${s}`))}</span></button>`).join("")}</div>
      <h3>${esc(t("Relogio.titulo"))}</h3>
      <div class="rq-clock-edit">
        <button type="button" class="rq-switch" role="switch" aria-checked="${q.clock.enabled}" data-act="clockOn"><i></i><span>${esc(t("Relogio.usar"))}</span></button>
        ${q.clock.enabled ? `${clockSvg(q.clock, { act: "clock" })}<div class="rq-stepper">${button("clockSize", "minus", t("Relogio.menosFatias"), { data: 'data-v="-1"' })}<span>${esc(t("Relogio.fatias", { n: q.clock.size }))}</span>${button("clockSize", "plus", t("Relogio.maisFatias"), { data: 'data-v="1"' })}</div>` : `<p class="rq-muted">${esc(t("Relogio.explica"))}</p>`}
      </div>
      <div class="rq-ed-end">${button("dup", "copy", t("Acao.duplicar"), { text: true })}${button("del", "trash", t("Acao.apagar"), { text: true, cls: "is-danger" })}</div>`;
  }

  tab_etapas(q, pins) {
    const has = (o) => pins.find(p => p.oid === o.id), miss = this.unplaced(q, pins);
    return `<p class="rq-lead">${esc(t("Etapa.explica"))} <strong>${esc(format(q))}</strong></p>
      ${miss.length ? `<div class="rq-call">${icon("pinAdd")}<p>${esc(t(miss.length === 1 ? "Pin.umSemPin" : "Pin.semPin", { n: miss.length }))}</p>${button("placeAll", "", t("Pin.colocarTodos"), { text: true, cls: "is-main" })}</div>` : ""}
      <ol class="rq-stages" data-list="etapa">${q.stages.map((s, i) => `<li data-sid="${s.id}" class="${i === q.stage ? "is-current" : i < q.stage ? "is-past" : ""}">
        <div class="rq-stage-head">${q.stages.length > 1 ? this.handle() : ""}<input type="text" data-k="etapa.${s.id}" data-f="etapa.${s.id}" value="${esc(s.title)}" aria-label="${esc(t("Etapa.titulo"))}">
          ${i === q.stage ? `<em>${esc(t("Etapa.atual"))}</em>` : button("goStage", i < q.stage ? "undo" : "play", t(i < q.stage ? "Etapa.voltar" : "Etapa.irPara"), { data: `data-i="${i}"` })}
          ${q.stages.length > 1 ? button("rm", "trash", t("Etapa.apagar"), { data: `data-kind="etapa" data-id="${s.id}"` }) : ""}</div>
        <ul>${s.objectives.map(o => { const p = has(o); return `<li class="${o.done ? "is-done" : ""}">
          <button type="button" class="rq-box" data-act="tick" data-id="${o.id}" aria-pressed="${o.done}" aria-label="${esc(t("Objetivo.marcar"))}">${o.done ? icon("check") : ""}</button>
          <input type="text" data-k="obj.${o.id}" data-f="obj.${o.id}" value="${esc(o.label)}" placeholder="${esc(t("Objetivo.dica"))}" aria-label="${esc(t("Objetivo.titulo"))}">
          ${p ? button("goPin", "pin", t("Pin.ver", { cena: p.scene.name }), { data: `data-id="${o.id}"`, cls: "is-placed" }) : ""}
          <button type="button" class="${p ? "rq-ib" : "rq-btn is-main"}" draggable="true" data-pin="${o.id}" data-act="place" data-id="${o.id}" data-tooltip="${esc(t(p ? "Pin.mover" : "Pin.arraste"))}" ${p ? `aria-label="${esc(t("Pin.mover"))}"` : ""}>${icon(p ? "grip" : "pinAdd")}${p ? "" : `<span>${esc(t("Pin.por"))}</span>`}</button>
          ${this.eye(`obj.${o.id}`, o.vis)}${button("rm", "close", t("Objetivo.apagar"), { data: `data-kind="objetivo" data-id="${o.id}"` })}</li>`; }).join("")}</ul>
        ${button("addObj", "plus", t("Objetivo.adicionar"), { text: true, data: `data-id="${s.id}"`, cls: "is-quiet" })}</li>`).join("")}</ol>
      ${button("addStage", "plus", t("Etapa.adicionar"), { text: true })}`;
  }

  tab_npcs(q) {
    return `<div class="rq-drop" data-drop="npc">${icon("person")}<p>${esc(t("Npc.arraste"))}</p></div>
      <datalist id="rq-roles">${ROLES.map(r => `<option value="${esc(t(`Papel.${r}`))}">`).join("")}</datalist>
      <ul class="rq-items" data-list="npc">${q.npcs.map(n => { const a = fromUuidSync(n.uuid); return `<li data-sid="${n.id}">${this.handle()}
        <button type="button" class="rq-face-btn" data-act="actor" data-uuid="${esc(n.uuid)}" aria-label="${esc(a?.name ?? "")}"><img src="${esc(a?.img ?? "icons/svg/mystery-man.svg")}" alt=""></button>
        <strong>${esc(a?.name ?? t("Npc.sumiu"))}</strong>
        <input type="text" list="rq-roles" data-k="npc.${n.id}" data-f="npc.${n.id}" value="${esc(n.role)}" placeholder="${esc(t("Npc.papel"))}" aria-label="${esc(t("Npc.papel"))}">
        ${this.eye(`npc.${n.id}`, n.vis)}${button("rm", "close", t("Npc.tirar"), { data: `data-kind="npc" data-id="${n.id}"` })}</li>`; }).join("")}</ul>`;
  }
  tab_dicas(q) {
    return `<p class="rq-lead">${esc(t("Dica.explica"))}</p>
      <ul class="rq-items" data-list="dica">${q.hints.map(h => `<li data-sid="${h.id}">${this.handle()}<textarea rows="2" data-k="dica.${h.id}" data-f="dica.${h.id}" placeholder="${esc(t("Dica.dica"))}" aria-label="${esc(t("Dica.titulo"))}">${esc(h.text)}</textarea>
        ${this.eye(`dica.${h.id}`, h.vis)}${button("rm", "close", t("Dica.apagar"), { data: `data-kind="dica" data-id="${h.id}"` })}</li>`).join("")}</ul>
      ${button("addHint", "plus", t("Dica.adicionar"), { text: true, cls: q.hints.length ? "" : "is-main" })}`;
  }
  tab_paginas(q) {
    return `<p class="rq-lead">${esc(t("Pagina.explica"))}</p>
      <ul class="rq-items rq-sections" data-list="secao">${q.sections.map(s => {
        const p = q.pages.find(x => x.id === s);
        if (!p) return `<li data-sid="${s}" class="is-fixed">${this.handle()}${icon(SECTION_ICON[s])}<strong>${esc(t(`Secao.${s}`))}</strong></li>`;
        return `<li data-sid="${s}" class="is-page">${this.handle()}<div class="rq-page-edit">
          <input type="text" data-k="pt.${p.id}" data-f="pt.${p.id}" value="${esc(p.title)}" placeholder="${esc(t("Pagina.titulo"))}" aria-label="${esc(t("Pagina.titulo"))}">
          <textarea rows="4" data-k="px.${p.id}" data-f="px.${p.id}" placeholder="${esc(t("Pagina.texto"))}" aria-label="${esc(t("Pagina.texto"))}">${esc(p.text)}</textarea>
          <div class="rq-row-line">${p.img ? `<img src="${esc(p.img)}" alt="">` : ""}${button("img", "image", t(p.img ? "Pagina.trocarImagem" : "Pagina.imagem"), { text: true, data: `data-id="${p.id}"` })}
            ${p.img ? `<div class="rq-seg-ctl">${["meia", "inteira"].map(z => `<button type="button" data-act="imgSize" data-id="${p.id}" data-v="${z}" class="${(p.size ?? "meia") === z ? "is-on" : ""}">${esc(t(`Pagina.${z}`))}</button>`).join("")}</div>${button("imgOff", "trash", t("Pagina.semImagem"), { data: `data-id="${p.id}"` })}` : ""}</div></div>
          ${this.eye(`pagina.${p.id}`, p.vis)}${button("rm", "close", t("Pagina.apagar"), { data: `data-kind="pagina" data-id="${p.id}"` })}</li>`;
      }).join("")}</ul>
      ${button("addPage", "plus", t("Pagina.adicionar"), { text: true })}`;
  }
  tab_visual(q) {
    const own = game.settings.get(MOD, "ownPins") ?? {}, L = q.look;
    const sys = (fn) => SYSTEMS.map(s => `<h4>${esc(t(`Sistema.${s}`))}</h4><div class="rq-gallery">${fn(s)}</div>`).join("");
    return `<div class="rq-ed-tools">${button("saveLook", "star", t("Visual.padrao"), { text: true })}</div>
      <h3>${esc(t("Visual.suporte"))}</h3>${sys(s => Object.entries(SUPPORTS).filter(([, v]) => v.sys === s).map(([k]) => `<button type="button" data-act="look" data-id="support" data-v="${k}" class="${L.support === k ? "is-on" : ""}" aria-pressed="${L.support === k}"><img src="${thumbSrc(k)}" alt="" loading="lazy"><span>${esc(t(`Suporte.${k}`))}</span></button>`).join(""))}
      <h3>${esc(t("Visual.emblema"))}</h3><p class="rq-muted">${esc(t("Visual.emblemaDica"))}</p>
      <div class="rq-emblems">${EMBLEMS.map(m => `<button type="button" data-act="emblem" data-v="${m}" class="${q.emblem === m ? "is-on" : ""}" aria-pressed="${q.emblem === m}" aria-label="${esc(t(`Emblema.${m}`))}" data-tooltip="${esc(t(`Emblema.${m}`))}"><img src="${emblemSrc(m)}" alt=""></button>`).join("")}</div>
      <h3>${esc(t("Visual.pins"))}</h3>${sys(s => Object.entries(PIN_SETS).filter(([, v]) => v === s).map(([k]) => `<button type="button" class="is-pin ${L.pinSet === k ? "is-on" : ""}" data-act="look" data-id="pinSet" data-v="${k}" aria-pressed="${L.pinSet === k}"><span class="rq-four">${STATUS.map(st => `<img src="${PATH}/assets/pins/${k}/${st}-${q.emblem}.webp" alt="" loading="lazy">`).join("")}</span><span>${esc(t(`Pins.${k}`))}</span></button>`).join(""))}
      <h4>${esc(t("Visual.meus"))}</h4>
      <div class="rq-own">${STATUS.map(s => `<div>${own[s] ? `<img src="${esc(own[s])}" alt="">` : icon(s)}<span>${esc(t(`Status.${s}`))}</span>${button("ownPin", "image", t("Visual.escolher"), { data: `data-id="${s}"` })}${own[s] ? button("ownOff", "close", t("Visual.tirar"), { data: `data-id="${s}"` }) : ""}</div>`).join("")}</div>
      ${button("look", "check", t(L.pinSet === "proprio" ? "Visual.usandoMeus" : "Visual.usarMeus"), { text: true, cls: L.pinSet === "proprio" ? "is-on" : "", data: 'data-id="pinSet" data-v="proprio"' })}
      <h4>${esc(t("Visual.tamanhoPin"))}</h4><div class="rq-seg-ctl">${["p", "m", "g"].map(z => `<button type="button" data-act="look" data-id="pinSize" data-v="${z}" class="${L.pinSize === z ? "is-on" : ""}">${esc(t(`Visual.tam.${z}`))}</button>`).join("")}</div>
      <h3>${esc(t("Visual.letras"))}</h3>${["title", "body", "notes"].map(r => `<h4>${esc(t(`Visual.letra.${r}`))}</h4><div class="rq-fonts">${Object.keys(FONTS).map(f => `<button type="button" data-act="font" data-id="${r}" data-v="${f}" style="font-family:'${f}'" class="${L.fonts[r] === f ? "is-on" : ""}" aria-pressed="${L.fonts[r] === f}">${f}</button>`).join("")}</div>`).join("")}`;
  }
  tab_fx(q) {
    return `<p class="rq-lead">${esc(t("Fx.explica"))}</p>${["etapa", "sucesso", "falha"].map(k => `<section class="rq-fx-edit"><h3>${icon({ etapa: "flag", sucesso: "concluida", falha: "falhou" }[k])}${esc(t(`Fx.${k}`))}${button("fxPlay", "play", t("Fx.previa"), { text: true, cls: "is-main", data: `data-id="${k}"` })}</h3>
      ${FX[k].length > 1 ? `<div class="rq-seg-ctl">${FX[k].map(s => `<button type="button" data-act="fxStyle" data-id="${k}" data-v="${s}" class="${q.fx[k].style === s ? "is-on" : ""}">${esc(t(`Fx.estilo.${s}`))}</button>`).join("")}</div>` : ""}
      ${this.field(`fxp.${k}`, t("Fx.frase"), q.fx[k].phrase, { ph: t("Fx.fraseDica") })}
      <div class="rq-row-line">${icon("sound")}<span class="rq-file">${esc(q.fx[k].sound ? decodeURIComponent(q.fx[k].sound.split("/").pop()) : t("Fx.somPadrao"))}</span>
        ${button("fxHear", "play", t("Fx.ouvir"), { data: `data-id="${k}"` })}${button("fxSound", "sound", t("Fx.escolherSom"), { text: true, data: `data-id="${k}"` })}${q.fx[k].sound ? button("fxSoundOff", "close", t("Fx.somPadrao"), { data: `data-id="${k}"` }) : ""}</div></section>`).join("")}`;
  }
  _replaceHTML(result, content) { swapHTML(content, result); }

  // ---------- Gravação automática ----------
  store(k, v) {
    const [a, b] = k.split(".");
    return mutate(this.entry, (q) => {
      const by = (l) => l.find(x => x.id === b);
      const put = { title: () => { q.title = v; }, description: () => { q.description = v; }, etapa: () => { by(q.stages).title = v; }, obj: () => { findObjective(q, b).o.label = v; },
        npc: () => { by(q.npcs).role = v; }, dica: () => { by(q.hints).text = v; }, pt: () => { by(q.pages).title = v; }, px: () => { by(q.pages).text = v; }, fxp: () => { q.fx[b].phrase = v; } }[a];
      try { put(); } catch { return false; }        // o item foi apagado enquanto se digitava
    });
  }
  queue(k, v) {
    clearTimeout(this.pending.get(k)?.t);
    this.pending.set(k, { v, t: setTimeout(() => this.flush(k), 450) });
  }
  flush(k = null) {
    const list = k ? [k] : [...this.pending.keys()];
    return Promise.all(list.map(x => { const p = this.pending.get(x); if (!p) return null; clearTimeout(p.t); this.pending.delete(x); return this.store(x, p.v); }));
  }

  bind(root) {
    root.addEventListener("input", ev => { if (ev.target.dataset.f) this.queue(ev.target.dataset.f, ev.target.value); });
    root.addEventListener("change", ev => { if (ev.target.dataset.f) this.flush(ev.target.dataset.f); });
    root.addEventListener("keydown", ev => {
      if (ev.target.matches("input,textarea")) ev.stopPropagation();
      if (ev.key === "Enter" && ev.target.matches("input[data-f]")) { ev.preventDefault(); ev.target.blur(); }
      const s = ev.target.closest("[data-sort]"), d = { ArrowUp: -1, ArrowDown: 1 }[ev.key];
      if (s && d) { ev.preventDefault(); const li = s.closest("[data-sid]"), sib = d < 0 ? li.previousElementSibling : li.nextElementSibling; if (sib) { d < 0 ? sib.before(li) : sib.after(li); s.focus(); this.reorder(li.parentElement); } }
    });
    root.addEventListener("pointerdown", ev => this.sort(ev));
    root.addEventListener("dragstart", ev => {
      const b = ev.target.closest?.("[data-pin]"); if (!b) return;
      ev.dataTransfer.setData("text/plain", JSON.stringify({ type: `${MOD}.pin`, entryId: this.entry.id, objective: b.dataset.pin }));
      const im = new Image(); im.src = pinSrc(read(this.entry)); im.width = im.height = 64; ev.dataTransfer.setDragImage(b, 20, 40);
    });
    root.addEventListener("dragover", ev => { ev.preventDefault(); root.querySelector("[data-drop]")?.classList.add("is-over"); });
    root.addEventListener("dragleave", ev => { if (!root.contains(ev.relatedTarget)) root.querySelector("[data-drop]")?.classList.remove("is-over"); });
    root.addEventListener("drop", ev => this.drop(ev));
    root.addEventListener("click", ev => { const b = ev.target.closest("[data-act]"); if (b) this.act(b); });
  }
  async drop(ev) {
    ev.preventDefault();
    const data = dragData(ev), area = ev.target.closest("textarea[data-f]");
    if (area && data.uuid) {               // soltar qualquer documento num texto cria um link para ele
      const doc = await fromUuid(data.uuid), link = `@UUID[${data.uuid}]{${doc?.name ?? "?"}}`, i = area.selectionStart ?? area.value.length;
      area.value = `${area.value.slice(0, i)}${link}${area.value.slice(i)}`; return this.store(area.dataset.f, area.value);
    }
    if (data.type === "Actor") { this.tab = "npcs"; await ops.addNpc(this.entry, data); this.render(); } else if (this.tab === "npcs") ops.addNpc(this.entry, data);
  }
  sort(ev) {
    const h = ev.target.closest("[data-sort]"); if (!h || ev.button !== 0) return;
    ev.preventDefault();
    const li = h.closest("[data-sid]"), list = li.parentElement;
    li.classList.add("is-moving");
    const move = (m) => { const over = [...list.children].find(x => x !== li && m.clientY < x.getBoundingClientRect().top + x.offsetHeight / 2); over ? (over.previousElementSibling !== li && over.before(li)) : list.lastElementChild !== li && list.append(li); };
    const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); li.classList.remove("is-moving"); this.reorder(list); };
    addEventListener("pointermove", move); addEventListener("pointerup", up);
  }
  reorder(list) {
    const ids = [...list.children].map(x => x.dataset.sid), kind = list.dataset.list;
    return mutate(this.entry, (q) => {
      if (kind === "secao") { if (q.sections.join() === ids.join()) return false; q.sections = ids; return; }
      const key = { etapa: "stages", npc: "npcs", dica: "hints" }[kind], cur = q.stages[q.stage].id;
      if (q[key].map(x => x.id).join() === ids.join()) return false;
      q[key].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
      if (kind === "etapa") q.stage = q.stages.findIndex(s => s.id === cur);
    });
  }

  async act(b) {
    const { act, id, v } = b.dataset, e = this.entry;
    if (act !== "vis") await this.flush();
    const add = async (fn, key) => { const n = uid(); await mutate(e, (q) => fn(q, n)); this.element.querySelector(`[data-k="${key}${n}"]`)?.select?.(); this.element.querySelector(`[data-k="${key}${n}"]`)?.focus(); };
    switch (act) {
      case "tab": this.tab = id; return this.render();
      case "doc": return QuestDoc.show(e);
      case "vis": return revealPopover(b, ops.visAt(read(e), b.dataset.path).get(), (x) => ops.setVis(e, b.dataset.path, x), { title: b.dataset.path === "vis" ? t("Olho.quest") : undefined });
      case "status": return ops.changeStatus(e, id);
      case "clock": return ops.clickClock(e, Number(v));
      case "clockOn": return mutate(e, (q) => { q.clock.enabled = !q.clock.enabled; });
      case "clockSize": return mutate(e, (q) => { q.clock.size = Math.max(2, Math.min(12, q.clock.size + Number(v))); q.clock.value = Math.min(q.clock.value, q.clock.size); });
      case "dup": { const n = await ops.duplicateQuest(e); return QuestEditor.show(n, "resumo", { fresh: true }); }
      case "del": return ops.deleteQuest(e);
      case "rm": return ops.removePart(e, b.dataset.kind, id);
      case "tick": return ops.tickObjective(e, id, b.getAttribute("aria-pressed") !== "true");
      case "goStage": return ops.goStage(e, Number(b.dataset.i));
      case "addStage": return add((q, n) => { const s = newStage(q.stages.length + 1); s.id = n; q.stages.push(s); }, "etapa.");
      case "addObj": return add((q, n) => { const o = newObjective(""); o.id = n; q.stages.find(s => s.id === id).objectives.push(o); }, "obj.");
      case "addHint": return add((q, n) => { q.hints.push({ id: n, text: "", vis: vis() }); }, "dica.");
      case "addPage": return add((q, n) => { q.pages.push({ id: n, title: "", text: "", img: "", size: "meia", vis: vis() }); q.sections.push(n); }, "pt.");
      case "place": return placePins(e, [id]);
      case "placeAll": { return placePins(e, this.unplaced(read(e), pinsOf(e)).map(o => o.id)); }
      case "goPin": return focusPin(e, id);
      case "actor": return openActor(b.dataset.uuid);
      case "img": return pickFile("image", "", (src) => mutate(e, (q) => { q.pages.find(p => p.id === id).img = src; }));
      case "imgOff": return mutate(e, (q) => { q.pages.find(p => p.id === id).img = ""; });
      case "imgSize": return mutate(e, (q) => { q.pages.find(p => p.id === id).size = v; });
      case "emblem": return mutate(e, (q) => { q.emblem = v; });
      case "font": return mutate(e, (q) => { q.look.fonts[id] = v; });
      case "look": return mutate(e, (q) => { if (q.look[id] === v) return false; const same = id === "support" && JSON.stringify(q.look.fonts) === JSON.stringify(LOOKS[SUPPORTS[q.look.support].sys].fonts);
        q.look[id] = v; if (same) q.look.fonts = { ...LOOKS[SUPPORTS[v].sys].fonts }; });
      case "saveLook": { const q = read(e); await game.settings.set(MOD, "defaults", { look: q.look, fx: q.fx }); return toast({ title: t("Visual.padraoFeito"), ico: "star", ms: 3500 }); }
      case "ownPin": return pickFile("image", "", async (src) => { await game.settings.set(MOD, "ownPins", { ...game.settings.get(MOD, "ownPins"), [id]: src }); });
      case "ownOff": { const o = { ...game.settings.get(MOD, "ownPins") }; delete o[id]; return game.settings.set(MOD, "ownPins", o); }
      case "fxStyle": return mutate(e, (q) => { q.fx[id].style = v; });
      case "fxPlay": return playFx(read(e), id, { preview: true });
      case "fxHear": return playSound(read(e).fx[id].sound || defaultSound(read(e), id));
      case "fxSound": return pickFile("audio", read(e).fx[id].sound, (src) => mutate(e, (q) => { q.fx[id].sound = src; }));
      case "fxSoundOff": return mutate(e, (q) => { q.fx[id].sound = ""; });
    }
  }
  async close(o) { await this.flush(); closePopover(); return super.close(o); }
  _onClose(o) { super._onClose(o); this.unfit?.(); QuestEditor.open.delete(this.entry.id); }
}
