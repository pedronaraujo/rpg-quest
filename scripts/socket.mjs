// Comunicação: jogadores pedem ao mestre para gravar anotações; o mestre
// dispara animações para todos.
import { MOD, getQuest, saveQuest, canSee, id } from "./data.mjs";
import { playFx, flyPin } from "./fx.mjs";

const CH = `module.${MOD}`;

export function initSocket() {
  game.socket.on(CH, async (msg) => {
    if (msg.type === "fx") return playFx(msg.data);
    if (msg.type === "fly") return flyPin(msg.data.from, msg.data.to, msg.data.src);
    if (msg.type === "note" && game.user === game.users.activeGM) return handleNote(msg.data, msg.userId);
  });
}

export function broadcastFx(data) {
  game.socket.emit(CH, { type: "fx", data });
  playFx(data);
}
export function broadcastFly(data) {
  game.socket.emit(CH, { type: "fly", data });
  flyPin(data.from, data.to, data.src);
}

/** Anotação de jogador: criar, editar, apagar, alternar cadeado, reordenar. */
export async function requestNote(data) {
  if (game.user.isGM) return handleNote(data, game.user.id);
  if (!game.users.activeGM) return ui.notifications.warn("O mestre precisa estar conectado para salvar anotações.");
  game.socket.emit(CH, { type: "note", data, userId: game.user.id });
}

async function handleNote({ entryId, op, noteId, text, private: priv, order }, userId) {
  const entry = game.journal.get(entryId);
  const q = foundry.utils.deepClone(getQuest(entry));
  const user = game.users.get(userId);
  if (!q || !user) return;
  if (!user.isGM && !canSee(q.vis, user)) return;
  const own = (n) => user.isGM || n.author === userId;
  if (op === "create") q.notes.push({ id: id(), author: userId, date: Date.now(), text: text ?? "", private: !!priv });
  else {
    const n = q.notes.find(x => x.id === noteId);
    if (!n || !own(n)) return;
    if (op === "edit") { n.text = text; n.date = Date.now(); }
    if (op === "lock") n.private = !n.private;
    if (op === "delete") q.notes = q.notes.filter(x => x !== n);
    if (op === "move") {
      const i = q.notes.indexOf(n), j = Math.max(0, Math.min(q.notes.length - 1, i + order));
      q.notes.splice(i, 1); q.notes.splice(j, 0, n);
    }
  }
  await saveQuest(entry, q);
}
