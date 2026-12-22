// Dados da quest: leitura, gravação em fila, visibilidade, anotações, migração.
//  - A quest mora em JournalEntry.flags["rpg-quest"].data e só o mestre grava.
//  - As anotações moram no próprio usuário que escreveu (User.flags), então o
//    jogador anota mesmo sem o mestre conectado e ninguém sobrescreve ninguém.
import { MOD, FLAG, SCHEMA, STATUS, EMBLEMS, SUPPORTS, PIN_SETS, FONTS, LOOKS, FX, FIXED_SECTIONS } from "./const.mjs";

export const t = (key, data) => data ? game.i18n.format(`RQ.${key}`, data) : game.i18n.localize(`RQ.${key}`);
export const uid = () => foundry.utils.randomID();
export const clone = (o) => foundry.utils.deepClone(o);
export const vis = (all = false) => ({ all, users: [] });

// ---------- Visibilidade ----------
export const canSee = (v, user = game.user) => !!user?.isGM || !v || !!v.all || (v.users ?? []).includes(user.id);
export const visState = (v) => !v || v.all ? "todos" : v.users?.length ? "alguns" : "oculto";
/** Um "espectador" para o mestre conferir o que o grupo enxerga. */
export const GROUP_VIEW = { isGM: false, id: null };
export const players = () => game.users.filter(u => !u.isGM);

// ---------- Modelo ----------
export function systemLook() {
  const id = game.system?.id ?? "";
  if (/city.?of.?mist/.test(id)) return "cityofmist";
  if (/litm|legend|mist/.test(id)) return "litm";
  if (/eem/.test(id)) return "eem";
  return "daggerheart";
}
const defaultFx = () => ({
  falha: { style: FX.falha[0], phrase: t("Frase.falha"), sound: "" },
  sucesso: { style: FX.sucesso[0], phrase: t("Frase.sucesso"), sound: "" },
  etapa: { style: FX.etapa[0], phrase: t("Frase.etapa"), sound: "" }
});
export const newObjective = (label = "") => ({ id: uid(), label, done: false, vis: vis(true) });
export const newStage = (n) => ({ id: uid(), title: t("Etapa.nome", { n }), objectives: [newObjective(t("Objetivo.novo"))] });

export function blankQuest() {
  const saved = game.settings.get(MOD, "defaults") ?? {};
  const used = new Set(allQuests().map(j => read(j)?.emblem));
  const free = EMBLEMS.filter(m => !used.has(m));
  return normalize({
    title: t("Quest.nova"),
    emblem: (free.length ? free : EMBLEMS)[Math.floor(Math.random() * (free.length || EMBLEMS.length))],
    look: clone(saved.look ?? {}), fx: clone(saved.fx ?? {}),
    stages: [newStage(1)]
  });
}

/** Preenche o que faltar, para o resto do código nunca ter que perguntar. */
export function normalize(q) {
  const base = LOOKS[systemLook()];
  q.v = SCHEMA;
  q.title ??= t("Quest.nova");
  q.description ??= "";
  q.descVis ??= vis(true);
  q.vis ??= vis();
  if (!STATUS.includes(q.status)) q.status = "disponivel";
  if (!EMBLEMS.includes(q.emblem)) q.emblem = EMBLEMS[0];
  q.look = { ...base, pinSize: "m", ...(q.look ?? {}) };
  if (!SUPPORTS[q.look.support]) q.look.support = base.support;
  if (!PIN_SETS[q.look.pinSet] && q.look.pinSet !== "proprio") q.look.pinSet = base.pinSet;
  q.look.fonts = { ...base.fonts, ...(q.look.fonts ?? {}) };
  for (const k of ["title", "body", "notes"]) if (!FONTS[q.look.fonts[k]]) q.look.fonts[k] = base.fonts[k];
  q.stages = q.stages?.length ? q.stages : [{ id: uid(), title: t("Etapa.nome", { n: 1 }), objectives: [] }];
  for (const s of q.stages) { s.objectives ??= []; for (const o of s.objectives) o.vis ??= vis(true); }
  q.stage = Math.min(Math.max(0, Number(q.stage) || 0), q.stages.length - 1);
  q.clock = { enabled: false, size: 6, value: 0, ...(q.clock ?? {}) };
  q.npcs ??= []; q.hints ??= []; q.pages ??= [];
  q.sections = [...new Set([...(q.sections ?? []), ...FIXED_SECTIONS, ...q.pages.map(p => p.id)])]
    .filter(s => FIXED_SECTIONS.includes(s) || q.pages.some(p => p.id === s));
  const fx = defaultFx();
  q.fx = Object.fromEntries(Object.keys(fx).map(k => [k, { ...fx[k], ...(q.fx?.[k] ?? {}) }]));
  q.play ??= null;
  return q;
}

export const isQuest = (entry) => !!entry?.flags?.[MOD]?.[FLAG];
export function read(entry) {
  const raw = entry?.flags?.[MOD]?.[FLAG];
  return raw ? normalize(clone(raw)) : null;
}
export const allQuests = () => game.journal.filter(isQuest);
export const visibleQuests = (user = game.user) => allQuests().filter(j => canSee(j.flags[MOD][FLAG].vis, user));
export function findObjective(q, oid) {
  for (let s = 0; s < q.stages.length; s++) {
    const o = q.stages[s].objectives.find(x => x.id === oid);
    if (o) return { o, s, stage: q.stages[s] };
  }
  return null;
}
/** Objetivos da etapa atual que este usuário conhece. */
export function progress(q, user = game.user) {
  const list = q.stages[q.stage].objectives.filter(o => canSee(o.vis, user));
  return { list, done: list.filter(o => o.done).length, total: list.length, next: list.find(o => !o.done) ?? null };
}
/** O formato sai da estrutura: uma etapa ou várias, um objetivo ou contador. */
export function format(q) {
  const steps = q.stages.length > 1, count = q.stages.some(s => s.objectives.length > 1);
  return t(`Formato.${steps ? (count ? "etapasContador" : "etapas") : count ? "contador" : "simples"}`);
}

// ---------- Gravação ----------
const queues = new Map();
function enqueue(id, job) {
  const run = (queues.get(id) ?? Promise.resolve()).then(job);
  queues.set(id, run.catch(() => {}));
  return run;
}
const afterWrite = [];
/** Registra quem precisa agir no cliente do mestre depois de cada gravação (pins). */
export const onWrite = (fn) => afterWrite.push(fn);

function ownershipFor(q) {
  const { NONE, OBSERVER } = CONST.DOCUMENT_OWNERSHIP_LEVELS;
  const own = { default: q.vis.all ? OBSERVER : NONE };
  for (const u of players()) own[u.id] = canSee(q.vis, u) ? OBSERVER : NONE;
  return own;
}
/**
 * A ordem de animação fica gravada na própria quest (q.play) e também segue por
 * mensagem direta. Quem recebe confere o id e toca uma vez só: basta um dos dois
 * caminhos chegar ao jogador.
 */
async function put(entry, q, rq) {
  if (rq?.silent) q.play = null;
  else if (rq?.fx) q.play = { id: uid(), kind: rq.fx, from: rq.from ?? null, to: rq.to ?? null };
  await entry.update({ name: q.title || t("Quest.nova"), ownership: ownershipFor(q), [`flags.${MOD}.${FLAG}`]: q }, { rq: { silent: !!rq?.silent } });
  if (!rq?.silent && rq?.fx) game.socket.emit(`module.${MOD}`, { type: "fx", entryId: entry.id, play: q.play, quest: q, from: game.user.id });
  for (const fn of afterWrite) await fn(entry, q);
}
/**
 * Altera a quest. As alterações da mesma quest entram em fila, então cliques
 * rápidos nunca se sobrescrevem. fn recebe uma cópia; devolver false cancela.
 * rq: { fx: "sucesso" | "falha" | "etapa", from, to } pede a animação para quem vê a quest.
 */
export function mutate(entry, fn, { rq } = {}) {
  if (!game.user.isGM) return Promise.resolve(null);
  return enqueue(entry.id, async () => {
    const before = read(entry);
    if (!before) return null;
    const next = clone(before);
    const result = await fn(next);
    if (result === false) return null;
    await put(entry, normalize(next), typeof rq === "function" ? rq(result, next) : rq);
    return { before, after: next, result };
  });
}
export const restore = (entry, q) => enqueue(entry.id, () => put(entry, clone(q), { silent: true }));

export async function createQuest(data) {
  let folder = game.folders.find(f => f.type === "JournalEntry" && f.getFlag(MOD, "root"));
  folder ??= await Folder.create({ name: t("Pasta"), type: "JournalEntry", flags: { [MOD]: { root: true } } });
  const q = data ? normalize(data) : blankQuest();
  return JournalEntry.create({ name: q.title, folder: folder.id, ownership: ownershipFor(q), flags: { [MOD]: { [FLAG]: q } } });
}
export function duplicateData(q) {
  const c = clone(q);
  c.title = t("Quest.copia", { titulo: q.title });
  c.vis = vis(); c.status = "disponivel"; c.stage = 0; c.clock.value = 0; c.play = null;
  const map = {};
  for (const s of c.stages) { s.id = uid(); for (const o of s.objectives) { o.id = uid(); o.done = false; } }
  for (const p of c.pages) { map[p.id] = uid(); p.id = map[p.id]; }
  c.sections = c.sections.map(s => map[s] ?? s);
  return c;
}

// ---------- Anotações (no usuário que escreveu) ----------
export function listNotes(entryId, viewer = game.user) {
  const out = [];
  for (const u of game.users) {
    const mine = u.flags?.[MOD]?.notes?.[entryId];
    if (!mine) continue;
    for (const [id, n] of Object.entries(mine)) {
      if (!n?.text) continue;
      if (n.private && u.id !== viewer.id && !viewer.isGM) continue;
      out.push({ id, author: u.id, name: n.as ?? u.name, text: n.text, private: !!n.private, at: n.at ?? 0 });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
export const saveNote = (entryId, { id = uid(), text, private: priv = false, at = Date.now() }) =>
  game.user.update({ [`flags.${MOD}.notes.${entryId}.${id}`]: { text, private: priv, at } });
export const removeNote = (entryId, authorId, id) => game.users.get(authorId)?.unsetFlag(MOD, `notes.${entryId}.${id}`);
export async function dropNotes(entryId) {
  for (const u of game.users) if (u.flags?.[MOD]?.notes?.[entryId]) await u.unsetFlag(MOD, `notes.${entryId}`);
}

// ---------- Migração da 0.1 ----------
export async function migrateAll() {
  for (const entry of game.journal.filter(j => j.flags?.[MOD]?.quest)) {
    const old = clone(entry.flags[MOD].quest);
    if (!isQuest(entry)) {
      const pageOf = {};
      for (const s of old.stages ?? []) for (const o of s.objectives) { if (o.pageId) pageOf[o.pageId] = o.id; delete o.pageId; }
      const rename = { capa: "resumo", anotacoes: "notas" };
      const fx = Object.fromEntries(["falha", "sucesso", "etapa"].map(k => [k, {
        style: old.fx?.[k], phrase: old.fx?.frases?.[k] ?? "", sound: old.fx?.sons?.[k] ?? "" }]));
      const q = normalize({
        title: old.title, description: old.description, descVis: old.descVis, vis: old.vis, status: old.status, emblem: old.emblem,
        look: { support: old.support, pinSet: old.pinSet, fonts: old.fonts }, stage: old.stage, stages: old.stages, clock: old.clock,
        npcs: old.npcs, hints: old.hints, sections: (old.pages ?? []).map(p => rename[p] ?? p),
        pages: (old.customPages ?? []).map(p => ({ ...p, size: p.text ? "meia" : "inteira" })), fx
      });
      for (const scene of game.scenes) {
        const upd = scene.notes.filter(n => n.entryId === entry.id && pageOf[n.pageId])
          .map(n => ({ _id: n.id, pageId: null, global: true, [`flags.${MOD}.objective`]: pageOf[n.pageId] }));
        if (upd.length) await scene.updateEmbeddedDocuments("Note", upd);
      }
      for (const n of old.notes ?? []) {
        if (!n.text) continue;
        const author = game.users.get(n.author) ?? game.user;
        await author.update({ [`flags.${MOD}.notes.${entry.id}.${n.id}`]: { text: n.text, private: !!n.private, at: n.date ?? Date.now() } });
      }
      await enqueue(entry.id, () => put(entry, q, { silent: true }));
      const pages = entry.pages.filter(p => pageOf[p.id]).map(p => p.id);
      if (pages.length) await entry.deleteEmbeddedDocuments("JournalEntryPage", pages);
    }
    await entry.unsetFlag(MOD, "quest");
  }
}
