// Só para testes: troca, sem reinstalar, a versão instalada pela deste commit.
// Uso no console: (await import("https://cdn.jsdelivr.net/gh/pedronaraujo/rpg-quest@<sha>/tools/devboot.mjs")).boot()
const B = new URL("../", import.meta.url).href;
const HOOKS = ["getSceneControlButtons", "renderJournalDirectory", "createJournalEntry", "updateJournalEntry", "deleteJournalEntry", "updateUser", "createUser", "updateActor", "createNote", "deleteNote", "updateNote", "canvasReady", "rpgQuestPanel", "hoverNote", "refreshNote", "drawNote", "canvasPan", "canvasTearDown", "dropCanvasData"];
export async function boot() {
  for (let i = 0; i < 35 && !window.game?.ready; i++) await new Promise(r => setTimeout(r, 1000));
  window.W = (t) => new Promise(r => setTimeout(r, t));
  window.ERR = []; const old = console.error;
  console.error = (...a) => { ERR.push(a.map(x => x?.stack ?? String(x)).join(" ").slice(0, 500)); old(...a); };
  addEventListener("unhandledrejection", e => ERR.push(`REJ ${String(e.reason?.stack ?? e.reason).slice(0, 500)}`));
  const src = (await Promise.all(["main", "core/pins", "core/store"].map(f => fetch(`/modules/rpg-quest/scripts/${f}.mjs`).then(r => r.text())))).join("\n");
  let n = 0;
  for (const k of HOOKS) for (const h of [...(Hooks.events[k] ?? [])]) { const s = h.fn.toString(); if (s.length > 7 && src.includes(s)) { Hooks.off(k, h.id); n++; } }
  for (const a of [...foundry.applications.instances.values()]) if (a.id.startsWith("rpg-quest")) await a.close({ animate: false });
  document.getElementById("rpg-quest-tracker")?.remove(); document.querySelectorAll(".rq-side").forEach(x => x.remove());
  const st = document.createElement("style"); st.textContent = ["ui", "doc", "fx"].map(f => `@import url("${B}styles/${f}.css") layer(modules);`).join(""); document.head.append(st);
  const kb = game.keybindings.register; game.keybindings.register = () => {};
  const m = await import(`${B}scripts/main.mjs`); m.init(); await m.ready(); game.keybindings.register = kb;
  await canvas.notes?.draw(); ui.controls.render({ reset: true });
  window.api = game.modules.get("rpg-quest").api;
  return `${game.user.name}: ${n} ganchos trocados`;
}
