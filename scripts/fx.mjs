// Animações de sucesso, falha e etapa (aprovadas em 10/12/2026). A frase do
// mestre aparece num overlay por cima da tela inteira, nunca sobre o material.
import { MOD, getQuest, SUPPORTS } from "./data.mjs";

const DUR = { falha: 4300, sucesso: 4300, etapa: 2600 };
const e = (s) => foundry.utils.escapeHTML(String(s ?? ""));

/** Variação por suporte: telas e carimbo do City of Mist. */
function variant(q, kind, style) {
  const sup = SUPPORTS[q.support] ?? {};
  if (sup.screen && kind === "falha") return "tela";
  if (sup.screen && kind === "sucesso") return "notificacao";
  if (sup.screen && kind === "etapa") return "deslize";
  if (kind === "sucesso" && style === "selo" && /^cityofmist-(pasta|caderno|quadro)/.test(q.support)) return "carimbo";
  return style;
}
/** Som: o que o mestre escolheu, ou o som padrão da animação. */
function soundFor(q, kind, v) {
  const custom = q.fx.sons?.[kind];
  if (custom) return custom;
  const name = kind === "etapa" ? (v === "deslize" ? "etapa-tela" : "etapa-pagina") : `${kind}-${v}`;
  return `modules/${MOD}/assets/sounds/${name}.ogg`;
}

const fxImg = (n) => foundry.utils.getRoute(`modules/${MOD}/assets/fx/${n}.webp`);
// Sons ausentes: testa uma vez e não tenta de novo (evita 404 repetidos).
const soundOk = new Map();
async function playSound(src) {
  if (!soundOk.has(src)) soundOk.set(src, await fetch(src, { method: "HEAD" }).then(r => r.ok).catch(() => false));
  if (soundOk.get(src)) foundry.audio.AudioHelper.play({ src, volume: 0.8, autoplay: true, loop: false }, false);
}

export function playFx({ entryId, kind, local = false, questData = null }) {
  const q = questData ?? getQuest(game.journal.get(entryId));
  if (!q) return;
  const style = q.fx[kind];
  const v = variant(q, kind, style);
  const phrase = q.fx.frases?.[kind] ?? "";
  const sup = SUPPORTS[q.support] ?? {};
  const art = sup.img ? foundry.utils.getRoute(`modules/${MOD}/assets/supports/${q.support}${sup.closed ? "-fechado" : ""}.webp`) : "";
  playSound(soundFor(q, kind, v));

  const emblem = `modules/${MOD}/assets/emblems/${q.emblem}.svg`;
  const paper = (extra = "") => `<div class="rq-fx-paper ${art ? "rq-has-art" : ""} ${extra}" style="${art ? `background-image:url('${art}')` : ""}">
      ${art ? "" : `<img class="rq-fx-emblem" src="${emblem}" alt=""><div class="rq-fx-title">${e(q.title)}</div>`}</div>`;
  const extras = {
    fogo: `<div class="rq-char"></div><div class="rq-burn-edge"></div><div class="rq-embers"></div><div class="rq-smoke"></div>`,
    punhal: `<img class="rq-dagger" src="${fxImg(q.theme === "cityofmist" || q.support.startsWith("cityofmist") ? "faca" : "punhal")}" alt="">`,
    selo: `<div class="rq-ring"></div><div class="rq-seal" style="background-image:url('${fxImg("selo")}')"><img src="${emblem}" alt=""></div>`,
    carimbo: `<div class="rq-stamp">CASO ENCERRADO</div>`,
    iluminada: `<div class="rq-sparks"></div>`,
    estandarte: `<div class="rq-banner" style="background-image:url('${fxImg("estandarte")}')"><img src="${emblem}" alt=""></div>`,
    tela: q.support === "cityofmist-celular" ? `<div class="rq-fx-paper rq-has-art rq-broken" style="background-image:url('${fxImg("celular-quebrado")}')"></div>` : `<div class="rq-crack"></div>`,
    notificacao: `<div class="rq-notif"><img src="${emblem}" alt=""><span>Caso encerrado</span></div>`
  };
  const root = document.createElement("div");
  root.className = `rq-fx rq-fx-${kind} rq-fx-${v} rq-theme-${q.theme}`;
  root.innerHTML = `<div class="rq-fx-stage"><div class="rq-fx-object" style="${art ? `--rq-fx-art:url('${art}')` : "--rq-fx-art:linear-gradient(#000,#000)"}">
      ${paper(v === "rasgo" ? "rq-tear-a" : "")}${v === "rasgo" ? paper("rq-tear-b") : ""}${extras[v] ?? ""}
    </div></div>
    ${phrase ? `<div class="rq-fx-phrase"><span>${e(phrase)}</span></div>` : ""}
    ${local ? `<div class="rq-fx-preview-tag">Pré-visualização (só você vê)</div>` : ""}`;
  document.body.appendChild(root);
  root.addEventListener("click", () => root.remove());
  setTimeout(() => root.classList.add("rq-out"), DUR[kind] - 500);
  setTimeout(() => root.remove(), DUR[kind]);
}

/** Pin voando de um ponto ao outro quando uma etapa avança, com rastro dourado. */
export async function flyPin(from, to, src) {
  if (!canvas.ready || !from || !to) return;
  const tex = await foundry.canvas.loadTexture(src);
  const sprite = new PIXI.Sprite(tex);
  sprite.anchor.set(0.5);
  sprite.width = sprite.height = canvas.dimensions.size;
  sprite.position.set(from.x, from.y);
  const trail = new PIXI.Graphics();
  canvas.interface.addChild(trail, sprite);
  const pos = sprite.position;
  const tick = () => { trail.beginFill(0xf4d27a, 0.5).drawCircle(pos.x, pos.y, canvas.dimensions.size / 10).endFill(); trail.alpha *= 0.995; };
  canvas.app.ticker.add(tick);
  await foundry.canvas.animation.CanvasAnimation.animate(
    [{ parent: pos, attribute: "x", to: to.x }, { parent: pos, attribute: "y", to: to.y }],
    { duration: 1400, easing: "easeInOutCosine", name: `rq-fly-${foundry.utils.randomID()}` }
  );
  canvas.app.ticker.remove(tick);
  sprite.destroy();
  await foundry.canvas.animation.CanvasAnimation.animate([{ parent: trail, attribute: "alpha", to: 0 }], { duration: 600 });
  trail.destroy();
}
