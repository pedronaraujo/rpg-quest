// Ações do mestre: uma regra, um lugar. Painel, documento e editor chamam daqui.
import { MOD, emblemSrc } from "./const.mjs";
import { t, read, mutate, restore, findObjective, progress, createQuest, duplicateData, uid, vis } from "./store.mjs";
import { pinSrc, pinsOf } from "./pins.mjs";
import { ask, toast, menuPopover } from "../ui/dom.mjs";
import { STATUS } from "./const.mjs";

/** Aviso com "Desfazer". pins: pins apagados que devem voltar junto. */
export function offerUndo(entry, before, title, pins = []) {
  toast({ title, img: emblemSrc(before.emblem), ms: 15000, action: { label: t("Desfazer"), run: async () => {
    await restore(entry, before);
    for (const p of pins) await p.scene.createEmbeddedDocuments("Note", [p.data], { keepId: false });
    await restore(entry, before);
  } } });
}

export async function changeStatus(entry, status) {
  const q = read(entry);
  if (!q || q.status === status) return;
  let fx = null;
  if (status === "concluida" || status === "falhou") {
    const kind = status === "concluida" ? "sucesso" : "falha";
    const a = await ask({ title: t(`Fim.${kind}`, { titulo: q.title }), text: t("Fim.texto"), img: pinSrc(q, status), buttons: [
      { id: "fx", label: t("Fim.animar"), icon: "play", cls: "is-main" }, { id: "so", label: t("Fim.semAnimar") }, { id: "no", label: t("Cancelar") }] });
    if (!a || a === "no") return;
    if (a === "fx") fx = kind;
  }
  const r = await mutate(entry, (x) => { x.status = status; }, { rq: { fx } });
  if (r) offerUndo(entry, r.before, t("Aviso.status", { status: t(`Status.${status}`) }));
}
export const statusMenu = (anchor, entry) => {
  const q = read(entry);
  menuPopover(anchor, STATUS.map(s => ({ img: pinSrc(q, s), label: t(`Status.${s}`), on: s === q.status, run: () => changeStatus(entry, s) })), { title: t("Status.titulo") });
};

/** Marca um objetivo. Quando a etapa se completa, a quest anda sozinha (dá para desfazer). */
export async function tickObjective(entry, oid, done) {
  const r = await mutate(entry, (q) => {
    const hit = findObjective(q, oid);
    if (!hit) return false;
    hit.o.done = done;
    if (done && q.status === "disponivel") q.status = "andamento";
    if (!done || hit.s !== q.stage) return {};
    const cur = q.stages[q.stage];
    if (!cur.objectives.every(o => o.done)) return {};
    if (q.stage === q.stages.length - 1) return { last: true };
    q.stage += 1;
    return { from: oid, to: q.stages[q.stage].objectives[0]?.id ?? null };
  }, { rq: (res) => "to" in res ? { fx: "etapa", from: res.from, to: res.to } : {} });
  if (!r) return;
  if ("to" in r.result) offerUndo(entry, r.before, t("Aviso.etapa", { nome: r.after.stages[r.after.stage].title }));
  if (r.result.last && r.after.status !== "concluida") changeStatus(entry, "concluida");
}
export async function goStage(entry, index) {
  const r = await mutate(entry, (q) => {
    if (q.stage === index) return false;
    q.stage = index;
    q.stages.forEach((s, i) => { if (i >= index) for (const o of s.objectives) o.done = false; });
  });
  if (r) offerUndo(entry, r.before, t("Aviso.etapa", { nome: r.after.stages[index].title }));
}

export async function setClock(entry, value) {
  const r = await mutate(entry, (q) => {
    const v = Math.max(0, Math.min(q.clock.size, value));
    if (v === q.clock.value) return false;
    q.clock.value = v;
    return { full: v === q.clock.size };
  });
  if (!r?.result.full || r.after.status === "falhou" || r.after.status === "concluida") return;
  const a = await ask({ title: t("Relogio.cheio"), text: t("Relogio.cheioTexto", { titulo: r.after.title }), img: pinSrc(r.after, "falhou"), buttons: [
    { id: "falha", label: t("Relogio.falhar"), icon: "falhou", cls: "is-danger" }, { id: "mais", label: t("Relogio.maisTempo"), icon: "plus" }, { id: "manter", label: t("Relogio.manter") }] });
  if (a === "falha") {
    const f = await mutate(entry, (q) => { q.status = "falhou"; }, { rq: { fx: "falha" } });
    if (f) offerUndo(entry, f.before, t("Aviso.status", { status: t("Status.falhou") }));
  }
  if (a === "mais") await mutate(entry, (q) => { q.clock.size = Math.min(12, q.clock.size + 2); q.clock.value = Math.min(q.clock.value, q.clock.size - 1); });
}
/** Clique numa fatia: preenche até ela; clicar na última cheia a esvazia. */
export const clickClock = (entry, v) => { const q = read(entry); return setClock(entry, v === q.clock.value ? v - 1 : v); };

/** Troca o "quem vê" de qualquer parte. path: vis | descVis | obj.<id> | npc.<id> | dica.<id> | pagina.<id> */
export function visAt(q, path) {
  const [k, id] = path.split(".");
  if (k === "vis" || k === "descVis") return { get: () => q[k], set: (v) => { q[k] = v; } };
  const it = k === "obj" ? findObjective(q, id)?.o : { npc: q.npcs, dica: q.hints, pagina: q.pages }[k]?.find(x => x.id === id);
  return { get: () => it?.vis, set: (v) => { if (it) it.vis = v; } };
}
export const setVis = (entry, path, v) => mutate(entry, (q) => { visAt(q, path).set(v); });

/** Apaga um pedaço da quest e oferece desfazer (com os pins, se for o caso). */
export async function removePart(entry, kind, id) {
  const lost = new Set();
  const q0 = read(entry);
  if (kind === "etapa") q0.stages.find(s => s.id === id)?.objectives.forEach(o => lost.add(o.id));
  if (kind === "objetivo") lost.add(id);
  const pins = pinsOf(entry).filter(p => lost.has(p.oid)).map(p => { const data = p.note.toObject(); delete data._id; return { scene: p.scene, data }; });
  const r = await mutate(entry, (q) => {
    if (kind === "etapa") {
      if (q.stages.length < 2) return false;
      const i = q.stages.findIndex(s => s.id === id); q.stages.splice(i, 1);
      if (q.stage > i || q.stage >= q.stages.length) q.stage = Math.max(0, q.stage - 1);
    }
    if (kind === "objetivo") for (const s of q.stages) s.objectives = s.objectives.filter(o => o.id !== id);
    if (kind === "npc") q.npcs = q.npcs.filter(n => n.id !== id);
    if (kind === "dica") q.hints = q.hints.filter(n => n.id !== id);
    if (kind === "pagina") { q.pages = q.pages.filter(n => n.id !== id); q.sections = q.sections.filter(s => s !== id); }
  });
  if (r) offerUndo(entry, r.before, t(`Aviso.apagou.${kind}`), pins);
}
export async function addNpc(entry, data) {
  if (data?.type !== "Actor" || !data.uuid) { toast({ title: t("Npc.soAtor"), ico: "info", ms: 3500 }); return; }
  await mutate(entry, (q) => { if (q.npcs.some(n => n.uuid === data.uuid)) return false; q.npcs.push({ id: uid(), uuid: data.uuid, role: "", vis: vis() }); });
}

export async function deleteQuest(entry) {
  const q = read(entry);
  const a = await ask({ title: t("Apagar.titulo", { titulo: q.title }), text: t("Apagar.texto"), img: pinSrc(q), buttons: [
    { id: "ok", label: t("Apagar.confirmar"), icon: "trash", cls: "is-danger" }, { id: "no", label: t("Cancelar") }] });
  if (a !== "ok") return false;
  for (const { scene, note } of pinsOf(entry)) await scene.deleteEmbeddedDocuments("Note", [note.id]);
  await entry.delete();
  return true;
}
export const duplicateQuest = (entry) => createQuest(duplicateData(read(entry)));
export function showToPlayers(entry) {
  game.socket.emit(`module.${MOD}`, { type: "open", entryId: entry.id, from: game.user.id });
  toast({ title: t("Mostrar.feito"), text: read(entry).vis.all ? "" : t("Mostrar.soQuemVe"), ico: "share", ms: 3500 });
}
export { progress };
