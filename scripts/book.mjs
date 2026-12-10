// O livro da quest (ApplicationV2): capa, NPCs, dicas, anotações e páginas
// personalizadas; modo de edição e modo de visualização.
import {
  MOD, STATUS, EMBLEMS, PIN_SETS, FONTS, defaultFonts, ROLES, THEMES, SUPPORTS, FX, OWN,
  getQuest, saveQuest, canSee, groupedOptions, supportTheme, id, vis, questFormat, stageProgress, pinIcon
} from "./data.mjs";
import { requestNote, broadcastFx, broadcastFly } from "./socket.mjs";
import { playFx } from "./fx.mjs";
import { svgHeader } from "./ui.mjs";

const { ApplicationV2 } = foundry.applications.api;
const e = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const PAGE_LABEL = { capa: "Resumo", npcs: "NPCs-chave", dicas: "Dicas e informações", anotacoes: "Anotações dos jogadores" };

export class QuestBook extends ApplicationV2 {
  static instances = new Map();
  static open(entry) {
    let app = this.instances.get(entry.id);
    if (!app) { app = new this({ entry }); this.instances.set(entry.id, app); }
    return app.render({ force: true });
  }
  static refresh(entryId) { this.instances.get(entryId)?.render(); }

  constructor({ entry, ...opts }) {
    super({ id: `rpg-quest-${entry.id}`, ...opts });
    this.entry = entry;
    this.edit = false;
    this.page = 0;
    this.opened = false;
  }

  static DEFAULT_OPTIONS = {
    classes: ["rpg-quest", "rq-book-app"],
    window: { title: "Quest", resizable: true },
    position: { width: 900, height: 640 },
    actions: {}
  };

  get title() { return getQuest(this.entry)?.title ?? "Quest"; }
  get q() { return getQuest(this.entry); }
  get gm() { return game.user.isGM; }

  async _renderFrame(options) {
    const frame = await super._renderFrame(options);
    svgHeader(frame);
    return frame;
  }

  async _renderHTML() {
    const q = this.q;
    if (!q) return "<p>Quest não encontrada.</p>";
    const sup = SUPPORTS[q.support] ?? SUPPORTS["generico-livro"];
    const pages = this.visiblePages(q);
    const per = sup.spread ? 2 : 1;
    this.page = Math.min(this.page, Math.max(0, pages.length - per));
    this.page -= this.page % per;
    const shown = pages.slice(this.page, this.page + per);
    const editable = this.edit;
    const f = q.fonts ?? defaultFonts(q.theme);
    const fontVars = `--rq-font-title:'${f.title}',serif;--rq-font-body:'${f.body}',serif;--rq-font-notes:'${f.notes}',cursive;`;
    if (sup.closed && !this.opened) return `
    <div class="rq-book rq-closed rq-theme-${q.theme} rq-support-${q.support}" style="${fontVars}">
      ${this.floatControls(false)}
      <button type="button" class="rq-cover-closed" data-rq="open-book" title="Abrir">
        <img class="rq-closed-emblem" src="modules/${MOD}/assets/emblems/${q.emblem}.svg" alt="">
        <span class="rq-closed-title">${e(q.title)}</span>
        ${sup.screen ? `<span class="rq-lock"></span><span class="rq-lock-hint">toque para desbloquear</span>` : ""}
      </button>
    </div>`;
    return `
    <div class="rq-book rq-theme-${q.theme} rq-support-${q.support} ${sup.spread ? "rq-spread" : "rq-single"} ${editable ? "rq-editing" : "rq-viewing"} ${sup.closed ? "rq-opening" : ""}" style="${fontVars}">
      ${this.floatControls(true)}
      <div class="rq-pages ${sup.img ? "rq-art" : ""}"><div class="rq-area">${shown.map(p => `<section class="rq-page" data-page="${p}">${this.renderPage(p, q)}</section>`).join("")}</div></div>
      ${this.page > 0 ? `<button type="button" class="rq-arrow rq-arrow-prev" data-rq="prev" title="Página anterior">‹</button>` : ""}
      ${this.page + per < pages.length ? `<button type="button" class="rq-arrow rq-arrow-next" data-rq="next" title="Próxima página">›</button>` : ""}
      <div class="rq-edge rq-edge-prev" data-rq="${this.page > 0 ? "prev" : "noop"}"></div>
      <div class="rq-edge rq-edge-next" data-rq="${this.page + per < pages.length ? "next" : "noop"}"></div>
    </div>`;
  }

  floatControls(open) {
    const edit = this.edit;
    return `<div class="rq-float">
      <button type="button" class="rq-bubble rq-drag" data-drag title="Arrastar"><span class="rq-ico rq-ico-menu"></span></button>
      ${open ? `<button type="button" class="rq-bubble" data-rq="toggle-edit" title="${edit ? "Modo de visualização" : "Modo de edição"}"><span class="rq-ico rq-ico-${edit ? "ver" : "editar"}"></span></button>` : ""}
      ${open && this.gm && edit ? `<button type="button" class="rq-bubble" data-rq="settings" title="Configurar quest"><span class="rq-ico rq-ico-config"></span></button>` : ""}
      <button type="button" class="rq-bubble" data-rq="close" title="Fechar"><span class="rq-ico rq-ico-fechar"></span></button>
    </div>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    this.bind(content);
  }

  pageLabel(p, q) {
    if (PAGE_LABEL[p]) return PAGE_LABEL[p];
    return q.customPages.find(c => c.id === p)?.title ?? "Página";
  }
  visiblePages(q) {
    return q.pages.filter(p => {
      const c = q.customPages.find(x => x.id === p);
      return !c || canSee(c.vis);
    });
  }

  eye(path, v) {
    if (!this.gm || !this.edit) return "";
    const state = v?.all ? "todos" : v?.users?.length ? "alguns" : "oculto";
    const lbl = { todos: "Revelado para todos", alguns: "Revelado para alguns", oculto: "Oculto" }[state];
    return `<button type="button" class="rq-eye rq-eye-${state}" data-rq="vis" data-path="${path}" title="${lbl}"><span class="rq-ico rq-ico-ver"></span></button>`;
  }

  renderPage(p, q) {
    const head = (t) => `<header class="rq-page-head"><h2>${e(t)}</h2>${this.gm && this.edit ? `
      <span class="rq-page-tools"><button type="button" data-rq="page-move" data-p="${p}" data-d="-1" title="Mover para trás">◀</button><button type="button" data-rq="page-move" data-p="${p}" data-d="1" title="Mover para frente">▶</button></span>` : ""}</header>`;
    switch (p) {
      case "capa": return this.renderCover(q, head);
      case "npcs": return head("NPCs-chave") + this.renderNpcs(q);
      case "dicas": return head("Dicas e informações") + this.renderHints(q);
      case "anotacoes": return head("Anotações dos jogadores") + this.renderNotes(q);
      default: {
        const c = q.customPages.find(x => x.id === p);
        if (!c) return "";
        return `${head(c.title)}${this.eye(`customPages.${c.id}`, c.vis)}
          ${c.img ? `<img class="rq-page-img" src="${e(c.img)}" alt="">` : ""}
          ${this.gm && this.edit
            ? `<input class="rq-input" data-field="custom-title" data-id="${c.id}" value="${e(c.title)}">
               <textarea class="rq-input" data-field="custom-text" data-id="${c.id}" rows="8">${e(c.text)}</textarea>
               <button type="button" data-rq="custom-img" data-id="${c.id}">Escolher imagem</button>
               <button type="button" data-rq="custom-del" data-id="${c.id}">Remover página</button>`
            : `<div class="rq-text">${e(c.text).replace(/\n/g, "<br>")}</div>`}`;
      }
    }
  }

  renderCover(q, head) {
    const prog = stageProgress(q);
    const gmEdit = this.gm && this.edit;
    const stage = q.stages[q.stage];
    const clock = q.clock.enabled ? `<div class="rq-clock" title="Relógio ${q.clock.value}/${q.clock.size}">
        ${Array.from({ length: q.clock.size }, (_, i) => `<span class="rq-seg ${i < q.clock.value ? "on" : ""}"></span>`).join("")}
        ${gmEdit ? `<button type="button" data-rq="clock" data-d="-1">−</button><button type="button" data-rq="clock" data-d="1">+</button>` : ""}
      </div>` : "";
    return `${head("")}
      <div class="rq-cover">
        <img class="rq-cover-emblem" src="modules/${MOD}/assets/emblems/${q.emblem}.svg" alt="Emblema: ${q.emblem}">
        ${gmEdit ? `<input class="rq-input rq-title-input" data-field="title" value="${e(q.title)}">` : `<h1 class="rq-title">${e(q.title)}</h1>`}
        <div class="rq-status rq-status-${q.status}">
          ${gmEdit ? `<select data-field="status">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === q.status ? "selected" : ""}>${v}</option>`).join("")}</select>` : STATUS[q.status]}
          ${prog.total > 1 ? `<span class="rq-counter">${prog.done}/${prog.total}</span>` : ""}
          ${q.stages.length > 1 ? `<span class="rq-stage-tag">Etapa ${q.stage + 1} de ${q.stages.length}</span>` : ""}
        </div>
        ${clock}
        ${canSee(q.descVis) ? `<div class="rq-desc">${this.eye("descVis", q.descVis)}
          ${gmEdit ? `<textarea class="rq-input" data-field="description" rows="5" placeholder="Descrição da quest">${e(q.description)}</textarea>`
            : `<div class="rq-text">${e(q.description).replace(/\n/g, "<br>")}</div>`}</div>` : ""}
        ${this.renderStages(q, stage)}
      </div>`;
  }

  renderStages(q) {
    const gmEdit = this.gm && this.edit;
    const stages = q.stages.map((s, si) => {
      if (!this.gm && si > q.stage) return "";
      const objs = s.objectives.filter(o => this.gm || canSee(o.vis)).map(o => `
        <li class="rq-obj ${o.done ? "done" : ""}">
          ${this.gm ? `<input type="checkbox" data-rq="obj-done" data-s="${si}" data-o="${o.id}" ${o.done ? "checked" : ""} ${si !== q.stage ? "disabled" : ""}>` : `<span class="rq-check">${o.done ? "✔" : "○"}</span>`}
          ${gmEdit ? `<input class="rq-input" data-field="obj-label" data-s="${si}" data-o="${o.id}" value="${e(o.label)}">` : `<span>${e(o.label)}</span>`}
          <button type="button" class="rq-mini" data-rq="obj-pan" data-o="${o.id}" title="Ver no mapa">⌖</button>
          ${gmEdit ? `${this.eye(`obj.${o.id}`, o.vis)}<button type="button" class="rq-mini" data-rq="obj-place" data-s="${si}" data-o="${o.id}" title="Posicionar pin no mapa">📍</button>
            <button type="button" class="rq-mini" data-rq="obj-del" data-s="${si}" data-o="${o.id}" title="Remover objetivo">✕</button>` : ""}
        </li>`).join("");
      return `<div class="rq-stage ${si === q.stage ? "current" : si < q.stage ? "past" : "future"}">
        ${q.stages.length > 1 || gmEdit ? `<h3>${gmEdit ? `<input class="rq-input" data-field="stage-title" data-s="${si}" value="${e(s.title)}">` : e(s.title)}
          ${gmEdit && q.stages.length > 1 ? `<button type="button" class="rq-mini" data-rq="stage-del" data-s="${si}" title="Remover etapa">✕</button>` : ""}</h3>` : ""}
        <ul>${objs}</ul>
        ${gmEdit ? `<button type="button" data-rq="obj-add" data-s="${si}">+ Objetivo</button>` : ""}
      </div>`;
    }).join("");
    return `<div class="rq-stages">${stages}
      ${gmEdit ? `<button type="button" data-rq="stage-add">+ Etapa</button><span class="rq-format">Formato: ${questFormat(q)}</span>` : ""}</div>`;
  }

  renderNpcs(q) {
    const list = q.npcs.filter(n => canSee(n.vis)).map(n => {
      const a = fromUuidSync(n.uuid);
      return `<figure class="rq-npc" data-rq="npc-open" data-uuid="${n.uuid}">
        <img src="${e(a?.img ?? "icons/svg/mystery-man.svg")}" alt="">
        <figcaption><strong>${e(a?.name ?? "NPC removido")}</strong>
          ${this.gm && this.edit ? `<input class="rq-input" list="rq-roles" data-field="npc-role" data-id="${n.id}" value="${e(n.role)}">` : `<span class="rq-role">${e(n.role)}</span>`}
        </figcaption>
        ${this.eye(`npc.${n.id}`, n.vis)}
        ${this.gm && this.edit ? `<button type="button" class="rq-mini" data-rq="npc-del" data-id="${n.id}" title="Remover">✕</button>` : ""}
      </figure>`;
    }).join("");
    return `<datalist id="rq-roles">${ROLES.map(r => `<option value="${r}">`).join("")}</datalist>
      <div class="rq-npcs">${list || `<p class="rq-empty">Nenhum NPC ${this.gm ? "— arraste atores para cá" : "conhecido ainda"}.</p>`}</div>
      ${this.gm && this.edit ? `<div class="rq-drop" data-drop="npc">Arraste um ator (NPC, personagem ou adversário) aqui</div>` : ""}`;
  }

  renderHints(q) {
    const list = q.hints.filter(h => canSee(h.vis)).map(h => `<div class="rq-hint">
      ${this.eye(`hint.${h.id}`, h.vis)}
      ${this.gm && this.edit ? `<textarea class="rq-input" data-field="hint" data-id="${h.id}" rows="3">${e(h.text)}</textarea>
        <button type="button" class="rq-mini" data-rq="hint-del" data-id="${h.id}">✕</button>` : `<p>${e(h.text).replace(/\n/g, "<br>")}</p>`}
    </div>`).join("");
    return `<div class="rq-hints">${list || `<p class="rq-empty">Nada por aqui ainda.</p>`}</div>
      ${this.gm && this.edit ? `<button type="button" data-rq="hint-add">+ Dica ou informação</button>` : ""}`;
  }

  renderNotes(q) {
    const me = game.user.id;
    const list = q.notes.filter(n => !n.private || n.author === me || this.gm).map(n => {
      const mine = n.author === me || this.gm;
      const author = game.users.get(n.author)?.name ?? "?";
      const date = new Date(n.date).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
      return `<article class="rq-note ${n.private ? "private" : ""}">
        <header>
          ${this.edit && mine ? `<span class="rq-note-tools">
            <button type="button" class="rq-mini" data-rq="note-lock" data-id="${n.id}" title="${n.private ? "Particular — clique para mostrar a todos" : "Visível a todos — clique para tornar particular"}">${n.private ? "🔒" : "🔓"}</button>
            <button type="button" class="rq-mini" data-rq="note-move" data-id="${n.id}" data-d="-1">▲</button>
            <button type="button" class="rq-mini" data-rq="note-move" data-id="${n.id}" data-d="1">▼</button>
            <button type="button" class="rq-mini" data-rq="note-del" data-id="${n.id}">✕</button></span>` : n.private ? "<span>🔒</span>" : ""}
        </header>
        ${this.edit && mine ? `<textarea class="rq-input" data-field="note" data-id="${n.id}" rows="3">${e(n.text)}</textarea>` : `<p>${e(n.text).replace(/\n/g, "<br>")}</p>`}
        <footer class="rq-sign">— ${e(author)}, ${date}</footer>
      </article>`;
    }).join("");
    return `<div class="rq-notes">${list || `<p class="rq-empty">Nenhuma anotação ainda.</p>`}</div>
      ${this.edit ? `<button type="button" data-rq="note-add">+ Anotação</button>` : ""}`;
  }

  // ---------- Interações ----------
  bind(html) {
    if (SUPPORTS[this.q?.support]?.screen) {
      const area = html.querySelector(".rq-pages");
      let sx = null;
      area?.addEventListener("pointerdown", (ev) => { if (!ev.target.closest("button,input,textarea,select")) sx = ev.clientX; });
      area?.addEventListener("pointerup", (ev) => {
        if (sx === null) return; const dx = ev.clientX - sx; sx = null;
        if (Math.abs(dx) < 40) return;
        const btn = html.querySelector(dx < 0 ? '[data-rq="next"]' : '[data-rq="prev"]');
        btn?.click();
      });
    }
    html.querySelector("[data-drag]")?.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      const sx = ev.clientX, sy = ev.clientY, { left, top } = this.position;
      const move = (m) => this.setPosition({ left: left + m.clientX - sx, top: top + m.clientY - sy });
      const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
      window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
    });
    html.querySelectorAll("[data-rq]").forEach(el => el.addEventListener(el.type === "checkbox" ? "change" : "click", ev => this.onAction(ev, el)));
    html.querySelectorAll("[data-field]").forEach(el => el.addEventListener("change", ev => this.onField(el)));
    html.querySelectorAll("[data-drop]").forEach(el => {
      el.addEventListener("dragover", ev => { ev.preventDefault(); el.classList.add("over"); });
      el.addEventListener("dragleave", () => el.classList.remove("over"));
      el.addEventListener("drop", ev => this.onDrop(ev));
    });
  }

  async mutate(fn) {
    const q = foundry.utils.deepClone(this.q);
    const extra = await fn(q);
    await saveQuest(this.entry, q);
    return extra;
  }
  findObj(q, oid) { for (const s of q.stages) { const o = s.objectives.find(x => x.id === oid); if (o) return o; } }

  async onField(el) {
    const v = el.value, d = el.dataset;
    switch (d.field) {
      case "note": return requestNote({ entryId: this.entry.id, op: "edit", noteId: d.id, text: v });
      case "status": return this.setStatus(v);
    }
    if (!this.gm) return;
    await this.mutate(q => {
      switch (d.field) {
        case "title": q.title = v; break;
        case "description": q.description = v; break;
        case "stage-title": q.stages[d.s].title = v; break;
        case "obj-label": this.findObj(q, d.o).label = v; break;
        case "npc-role": q.npcs.find(n => n.id === d.id).role = v; break;
        case "hint": q.hints.find(h => h.id === d.id).text = v; break;
        case "custom-title": q.customPages.find(c => c.id === d.id).title = v; break;
        case "custom-text": q.customPages.find(c => c.id === d.id).text = v; break;
      }
    });
    if (d.field === "title") this.entry.update({ name: v });
  }

  async onAction(ev, el) {
    ev.preventDefault();
    const d = el.dataset;
    const eid = this.entry.id;
    switch (d.rq) {
      case "open-book":
        this.element?.querySelector(".rq-book")?.classList.add("rq-unfolding");
        setTimeout(() => { this.opened = true; this.render(); }, 450);
        return;
      case "noop": return;
      case "close": this.opened = false; return this.close();
      case "toggle-edit": this.edit = !this.edit; return this.render();
      case "prev": { const n = this.page - (SUPPORTS[this.q.support]?.spread ? 2 : 1); return this.flip(n, -1); }
      case "next": { const n = this.page + (SUPPORTS[this.q.support]?.spread ? 2 : 1); return this.flip(n, 1); }
      case "goto": { const n = Number(d.i); return this.flip(n, n >= this.page ? 1 : -1); }
      case "settings": return this.openSettings();
      case "vis": return this.editVisibility(d.path);
      case "note-add": return requestNote({ entryId: eid, op: "create", text: "", private: false });
      case "note-lock": return requestNote({ entryId: eid, op: "lock", noteId: d.id });
      case "note-del": return requestNote({ entryId: eid, op: "delete", noteId: d.id });
      case "note-move": return requestNote({ entryId: eid, op: "move", noteId: d.id, order: Number(d.d) });
      case "npc-open": {
        if (ev.target.closest("button,input")) return;
        const a = await fromUuid(d.uuid);
        if (!a) return;
        if (a.testUserPermission(game.user, "LIMITED")) return a.sheet.render(true);
        return new foundry.applications.apps.ImagePopout({ src: a.img, window: { title: a.name } }).render(true);
      }
      case "obj-pan": return panToObjective(this.entry, d.o);
      case "obj-done": return this.toggleObjective(d.o, el.checked);
    }
    if (!this.gm) return;
    switch (d.rq) {
      case "clock": return this.moveClock(Number(d.d));
      case "stage-add": return this.mutate(q => { q.stages.push({ id: id(), title: `Etapa ${q.stages.length + 1}`, objectives: [] }); });
      case "stage-del": return this.mutate(q => { q.stages.splice(Number(d.s), 1); q.stage = Math.min(q.stage, q.stages.length - 1); });
      case "obj-add": {
        const [page] = await this.entry.createEmbeddedDocuments("JournalEntryPage", [{ name: "Objetivo", type: "text", text: { content: "" }, ownership: { default: OWN.NONE } }]);
        return this.mutate(q => { q.stages[d.s].objectives.push({ id: id(), label: "Novo objetivo", done: false, vis: vis(true), pageId: page.id }); });
      }
      case "obj-del": {
        const o = this.findObj(this.q, d.o);
        for (const s of game.scenes) {
          const ids = s.notes.filter(n => n.pageId === o?.pageId).map(n => n.id);
          if (ids.length) await s.deleteEmbeddedDocuments("Note", ids);
        }
        if (o?.pageId) await this.entry.pages.get(o.pageId)?.delete();
        return this.mutate(q => { q.stages[d.s].objectives = q.stages[d.s].objectives.filter(x => x.id !== d.o); });
      }
      case "obj-place": return placeObjective(this.entry, d.o);
      case "npc-del": return this.mutate(q => { q.npcs = q.npcs.filter(n => n.id !== d.id); });
      case "hint-add": return this.mutate(q => { q.hints.push({ id: id(), text: "", vis: vis() }); });
      case "hint-del": return this.mutate(q => { q.hints = q.hints.filter(h => h.id !== d.id); });
      case "custom-del": return this.mutate(q => { q.customPages = q.customPages.filter(c => c.id !== d.id); q.pages = q.pages.filter(p => p !== d.id); });
      case "custom-img": return new foundry.applications.apps.FilePicker.implementation({
        type: "image", callback: (path) => this.mutate(q => { q.customPages.find(c => c.id === d.id).img = path; })
      }).render(true);
      case "page-move": return this.mutate(q => {
        const i = q.pages.indexOf(d.p), j = Math.max(0, Math.min(q.pages.length - 1, i + Number(d.d)));
        q.pages.splice(i, 1); q.pages.splice(j, 0, d.p);
      });
    }
  }

  /** Troca de página: livro/papel vira a página; celular/computador troca de tela (deslize). */
  flip(next, dir = 1) {
    const screen = SUPPORTS[this.q.support]?.screen;
    const area = this.element?.querySelector(".rq-area");
    this.page = next;
    if (!area) return this.render();
    area.classList.add(screen ? (dir > 0 ? "rq-swipe-out-l" : "rq-swipe-out-r") : "rq-flipping");
    setTimeout(async () => {
      await this.render();
      const a = this.element?.querySelector(".rq-area");
      if (!a) return;
      const cls = screen ? (dir > 0 ? "rq-swipe-in-r" : "rq-swipe-in-l") : "rq-flip-in";
      a.classList.add(cls); setTimeout(() => a.classList.remove(cls), 320);
    }, screen ? 180 : 260);
  }


  async onDrop(ev) {
    ev.preventDefault();
    const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(ev);
    if (data?.type !== "Actor") return ui.notifications.warn("Arraste um ator do Foundry.");
    await this.mutate(q => { if (!q.npcs.some(n => n.uuid === data.uuid)) q.npcs.push({ id: id(), uuid: data.uuid, role: "Informante", vis: vis() }); });
  }

  // ---------- Regras de jogo ----------
  async setStatus(status, { silent = false } = {}) {
    if (!this.gm) return;
    const prev = this.q.status;
    await this.mutate(q => { q.status = status; });
    if (silent || prev === status) return;
    if (status === "concluida") broadcastFx({ entryId: this.entry.id, kind: "sucesso" });
    if (status === "falhou") broadcastFx({ entryId: this.entry.id, kind: "falha" });
  }

  async toggleObjective(oid, done) {
    if (!this.gm) return;
    const before = this.q;
    const result = await this.mutate(q => {
      this.findObj(q, oid).done = done;
      if (q.status === "disponivel" && done) q.status = "andamento";
      const s = q.stages[q.stage];
      if (!s.objectives.length || !s.objectives.every(o => o.done)) return null;
      if (q.stage < q.stages.length - 1) { q.stage += 1; return { kind: "etapa", from: s, to: q.stages[q.stage] }; }
      q.status = "concluida"; return { kind: "sucesso" };
    });
    if (!result) return;
    if (result.kind === "sucesso") return broadcastFx({ entryId: this.entry.id, kind: "sucesso" });
    broadcastFx({ entryId: this.entry.id, kind: "etapa" });
    const from = notePos(result.from.objectives.at(-1)?.pageId);
    const to = notePos(result.to.objectives[0]?.pageId);
    if (from && to) broadcastFly({ from, to, src: pinIcon(before, null) });
  }

  async moveClock(d) {
    await this.mutate(q => { q.clock.value = Math.max(0, Math.min(q.clock.size, q.clock.value + d)); });
    const q = this.q;
    if (d > 0 && q.clock.value >= q.clock.size && q.status !== "falhou") clockFullDialog(this);
  }

  async editVisibility(path) {
    const q = this.q;
    const get = (qq) => {
      const [k, sub] = path.split(".");
      if (k === "vis" || k === "descVis") return qq[k] ??= vis();
      if (k === "obj") return this.findObj(qq, sub).vis;
      if (k === "npc") return qq.npcs.find(n => n.id === sub).vis;
      if (k === "hint") return qq.hints.find(h => h.id === sub).vis;
      if (k === "customPages") return qq.customPages.find(c => c.id === sub).vis;
    };
    const cur = get(q);
    const players = game.users.filter(u => !u.isGM);
    const content = `<div class="rq-vis-dialog">
      <label class="rq-vis-all"><input type="checkbox" name="all" ${cur.all ? "checked" : ""}> <strong>Revelar para todos</strong></label>
      <hr>${players.map(u => `<label><input type="checkbox" name="u" value="${u.id}" ${cur.users.includes(u.id) ? "checked" : ""}> ${e(u.name)}${u.character ? ` <em>(${e(u.character.name)})</em>` : ""}</label>`).join("")}
    </div>`;
    const res = await foundry.applications.api.DialogV2.prompt({
      window: { title: "Revelar para…" }, content,
      ok: { label: "Salvar", callback: (_ev, btn) => {
        const f = btn.form;
        return { all: f.elements.all.checked, users: [...f.querySelectorAll("input[name=u]:checked")].map(i => i.value) };
      } }
    }).catch(() => null);
    if (!res) return;
    await this.mutate(qq => { Object.assign(get(qq), res); });
  }

  async openSettings() {
    const q = this.q;
    const opt = (obj, cur) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === cur ? "selected" : ""}>${typeof v === "string" ? v : v.label}</option>`).join("");
    const content = `<div class="rq-settings">
      <fieldset><legend>Aparência</legend>
        <label>Tema (cores e tipografia) <select name="theme">${opt(THEMES, q.theme)}</select></label>
        <label>Suporte <select name="support">${groupedOptions(SUPPORTS, q.support, (k) => supportTheme(k))}</select></label>
        <label>Pins <select name="pinSet">${groupedOptions(PIN_SETS, q.pinSet, (k, v) => v.theme)}</select></label>
        <p class="hint">Qualquer tema, suporte ou pin funciona com qualquer sistema de jogo; os menus só estão agrupados por sistema.</p>
        <label>Emblema <select name="emblem">${EMBLEMS.map(m => `<option ${m === q.emblem ? "selected" : ""}>${m}</option>`).join("")}</select></label>
      </fieldset>
      <fieldset><legend>Fontes</legend>
        ${["title", "body", "notes"].map(k => `<label>${{ title: "Título", body: "Texto do mestre", notes: "Anotações" }[k]}
          <select name="font-${k}">${Object.entries(FONTS).map(([v, l]) => `<option value="${v}" style="font-family:'${v}'" ${(q.fonts ?? defaultFonts(q.theme))[k] === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>`).join("")}
      </fieldset>
      <fieldset><legend>Revelação da quest</legend><button type="button" data-vis>Escolher jogadores…</button></fieldset>
      <fieldset><legend>Relógio</legend>
        <label><input type="checkbox" name="clockOn" ${q.clock.enabled ? "checked" : ""}> Usar relógio</label>
        <label>Segmentos <input type="number" name="clockSize" min="2" max="12" value="${q.clock.size}"></label>
      </fieldset>
      ${["falha", "sucesso", "etapa"].map(k => `<fieldset><legend>Animação de ${k}</legend>
        <label>Estilo <select name="fx-${k}">${opt(FX[k], q.fx[k])}</select></label>
        <label>Frase <input name="frase-${k}" value="${e(q.fx.frases[k])}"></label>
        <label>Som <input name="som-${k}" value="${e(q.fx.sons[k])}"></label>
        <button type="button" data-preview="${k}">Pré-visualizar</button></fieldset>`).join("")}
      <fieldset><legend>Páginas</legend><button type="button" data-addpage>+ Nova página</button></fieldset>
    </div>`;
    const collect = (form) => {
      const f = new foundry.applications.ux.FormDataExtended(form).object;
      return (qq) => {
        qq.theme = f.theme; qq.support = f.support; qq.pinSet = f.pinSet;
        qq.fonts = { title: f["font-title"], body: f["font-body"], notes: f["font-notes"] };
        qq.emblem = f.emblem;
        qq.clock.enabled = f.clockOn; qq.clock.size = Number(f.clockSize) || 6;
        for (const k of ["falha", "sucesso", "etapa"]) { qq.fx[k] = f[`fx-${k}`]; qq.fx.frases[k] = f[`frase-${k}`]; qq.fx.sons[k] = f[`som-${k}`]; }
      };
    };
    const dlg = new foundry.applications.api.DialogV2({
      window: { title: `Configurar: ${q.title}` }, content,
      buttons: [{ action: "ok", label: "Salvar", default: true, callback: (_ev, btn) => collect(btn.form) }],
      submit: async (fn) => { if (typeof fn === "function") await this.mutate(fn); }
    });
    await dlg.render(true);
    const el = dlg.element;
    el.querySelector("[data-vis]")?.addEventListener("click", () => this.editVisibility("vis"));
    el.querySelector("[data-addpage]")?.addEventListener("click", () => this.mutate(qq => {
      const cid = id(); qq.customPages.push({ id: cid, title: "Nova página", text: "", img: "", vis: vis() }); qq.pages.push(cid);
    }));
    el.querySelectorAll("[data-preview]").forEach(b => b.addEventListener("click", () => {
      const tmp = foundry.utils.deepClone(this.q);
      collect(el.querySelector("form"))(tmp);
      playFx({ entryId: this.entry.id, kind: b.dataset.preview, local: true, questData: tmp });
    }));
  }

  _onClose(options) { super._onClose(options); QuestBook.instances.delete(this.entry.id); }
}

// ---------- Funções de mapa ----------
function notePos(pageId) {
  const n = canvas.scene?.notes.find(x => x.pageId === pageId);
  return n ? { x: n.x, y: n.y } : null;
}

export async function panToObjective(entry, oid) {
  const q = getQuest(entry);
  const o = q?.stages.flatMap(s => s.objectives).find(x => x.id === oid);
  const scene = game.scenes.find(s => s.notes.some(n => n.pageId === o?.pageId));
  if (!scene) return ui.notifications.info("Este objetivo ainda não tem pin no mapa.");
  if (scene.id !== canvas.scene?.id) await scene.view();
  const n = scene.notes.find(x => x.pageId === o.pageId);
  canvas.animatePan({ x: n.x, y: n.y, scale: Math.max(canvas.stage.scale.x, 1) });
}

export async function placeObjective(entry, oid) {
  if (!canvas.scene) return ui.notifications.warn("Abra uma cena primeiro.");
  ui.notifications.info("Clique no mapa onde o pin deve ficar.");
  canvas.stage.once("pointerdown", async (ev) => {
    const p = ev.getLocalPosition(canvas.stage);
    const q = getQuest(entry);
    const o = q.stages.flatMap(s => s.objectives).find(x => x.id === oid);
    const old = canvas.scene.notes.filter(n => n.pageId === o.pageId).map(n => n.id);
    if (old.length) await canvas.scene.deleteEmbeddedDocuments("Note", old);
    await canvas.scene.createEmbeddedDocuments("Note", [{
      entryId: entry.id, pageId: o.pageId, x: Math.round(p.x), y: Math.round(p.y),
      texture: { src: pinIcon(q, o) }, iconSize: 56, text: q.title,
      flags: { [MOD]: { objective: oid } }
    }]);
  });
}

async function clockFullDialog(app) {
  const choice = await foundry.applications.api.DialogV2.wait({
    window: { title: "O tempo acabou" },
    content: `<p>O relógio de <strong>${e(app.q.title)}</strong> encheu. A quest falhou?</p>`,
    buttons: [
      { action: "falha", label: "Confirmar falha", default: true },
      { action: "manter", label: "Manter a quest" },
      { action: "tempo", label: "Adicionar tempo" }
    ]
  }).catch(() => "manter");
  if (choice === "falha") return app.setStatus("falhou");
  if (choice === "tempo") return app.mutate(q => { q.clock.size += 2; });
}
