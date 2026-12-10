// Animações de sucesso, falha e etapa. A frase do mestre aparece num
// overlay por cima da tela inteira, nunca escrita sobre o material.
import { MOD, getQuest, SUPPORTS } from "./data.mjs";

const DUR = { falha: 4200, sucesso: 4200, etapa: 2600 };

export function playFx({ entryId, kind, local = false, questData = null }) {
  const entry = game.journal.get(entryId);
  const q = questData ?? getQuest(entry);
  if (!q) return;
  const style = q.fx[kind];
  const phrase = q.fx.frases?.[kind] ?? "";
  const sound = q.fx.sons?.[kind];
  if (sound) foundry.audio.AudioHelper.play({ src: sound, volume: 0.8, autoplay: true, loop: false }, false);

  const root = document.createElement("div");
  root.className = `rq-fx rq-fx-${kind} rq-fx-${style} rq-support-${q.support} rq-theme-${q.theme}`;
  root.innerHTML = `
    <div class="rq-fx-stage">
      <div class="rq-fx-object">
        <div class="rq-fx-paper">
          <img class="rq-fx-emblem" src="modules/${MOD}/assets/emblems/${q.emblem}.svg" alt="">
          <div class="rq-fx-title">${foundry.utils.escapeHTML(q.title)}</div>
        </div>
        ${style === "rasgo" ? `<div class="rq-fx-paper rq-tear-b"><div class="rq-fx-title">${foundry.utils.escapeHTML(q.title)}</div></div>` : ""}
        ${style === "punhal" ? `<svg class="rq-dagger" viewBox="0 0 40 160"><path d="M20 0l8 100H12z" fill="#cfd3d6" stroke="#333" stroke-width="2"/><rect x="2" y="100" width="36" height="8" rx="3" fill="#6b4a22"/><rect x="15" y="108" width="10" height="38" rx="3" fill="#3b2612"/><circle cx="20" cy="152" r="7" fill="#6b4a22"/></svg>` : ""}
        ${style === "selo" ? `<div class="rq-seal"><img src="modules/${MOD}/assets/emblems/${q.emblem}.svg" alt=""></div>` : ""}
        ${style === "estandarte" ? `<div class="rq-banner"><img src="modules/${MOD}/assets/emblems/${q.emblem}.svg" alt=""></div>` : ""}
        ${style === "fogo" ? `<div class="rq-embers"></div>` : ""}
        ${style === "iluminada" ? `<div class="rq-sparks"></div>` : ""}
      </div>
    </div>
    ${phrase ? `<div class="rq-fx-phrase"><span>${foundry.utils.escapeHTML(phrase)}</span></div>` : ""}
    ${local ? `<div class="rq-fx-preview-tag">Pré-visualização (só você vê)</div>` : ""}`;
  document.body.appendChild(root);
  root.addEventListener("click", () => root.remove());
  setTimeout(() => root.classList.add("rq-out"), DUR[kind] - 500);
  setTimeout(() => root.remove(), DUR[kind]);
}

/** Pin voando de um ponto ao outro quando uma etapa avança. */
export async function flyPin(from, to, src) {
  if (!canvas.ready || !from || !to) return;
  const tex = await foundry.canvas.loadTexture(src);
  const sprite = new PIXI.Sprite(tex);
  sprite.anchor.set(0.5);
  sprite.width = sprite.height = canvas.dimensions.size;
  sprite.position.set(from.x, from.y);
  canvas.interface.addChild(sprite);
  await foundry.canvas.animation.CanvasAnimation.animate(
    [{ parent: sprite.position, attribute: "x", to: to.x }, { parent: sprite.position, attribute: "y", to: to.y }],
    { duration: 1400, easing: "easeInOutCosine", name: `rq-fly-${foundry.utils.randomID()}` }
  );
  sprite.destroy();
}
