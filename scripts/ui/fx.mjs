// Animações de falha, sucesso e etapa. A frase do mestre aparece por cima da
// tela inteira, nunca sobre o material. Clique ou Esc pulam a animação.
import { MOD, PATH, SUPPORTS, supportSrc, emblemSrc, route } from "../core/const.mjs";
import { t } from "../core/store.mjs";
import { esc, reducedMotion } from "./dom.mjs";

const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const TONES = { gold: ["#edc977", "#edc977"], cream: ["#f3e5c4", "#f3e5c4"], wax: ["#2d2010", "rgba(74,8,8,.75)"], seal: ["#2d2010", "rgba(10,46,24,.7)"], ink: ["#2d2010", "rgba(90,20,12,.8)"], leaf: ["#36461f", "rgba(48,58,20,.8)"], screen: ["#edf6f1", "#ffd36b"], terminal: ["#c5fbd4", "#c5fbd4"], paper: ["#2c1e10", "#7a2814"] };

/** A capa desta quest, com título e emblema, pronta para queimar, rasgar ou receber o selo. */
async function coverCanvas(q) {
  const key = q.look.support, sup = SUPPORTS[key], c = sup.closed, p = sup.pages[0];
  const [img, mark] = await Promise.all([load(route(supportSrc(key, !!c && !c.screen))), load(route(emblemSrc(q.emblem)))]);
  const cv = document.createElement("canvas"), g = cv.getContext("2d"), W = cv.width = Math.min(900, img.naturalWidth), H = cv.height = Math.round(W * img.naturalHeight / img.naturalWidth);
  g.drawImage(img, 0, 0, W, H);
  const T = c?.title ?? [p[0] + p[2] / 2, p[1] + p[3] * 0.3, p[2] * 0.9, 0, sup.ratio > 1 ? 3.2 : 6], E = c?.emblem ?? [p[0] + p[2] / 2, p[1] + p[3] * 0.62, sup.ratio > 1 ? 9 : 18, 0];
  const [ink, dye] = TONES[c?.tone ?? "paper"], rad = Math.PI / 180;
  const max = H * (T[5] ?? 24) / 100, w = W * T[2] / 100;
  let size = W * T[4] / 100, lines = [];
  await document.fonts.load(`700 20px "${q.look.fonts.title}"`).catch(() => {});
  for (; size > 6; size *= 0.93) {
    g.font = `700 ${size}px "${q.look.fonts.title}", serif`; lines = [""];
    for (const word of q.title.split(/\s+/)) { const t2 = `${lines.at(-1)} ${word}`.trim(); if (g.measureText(t2).width <= w || !lines.at(-1)) lines[lines.length - 1] = t2; else lines.push(word); }
    if (lines.length * size * 1.12 <= max && lines.every(l => g.measureText(l).width <= w * 1.02)) break;
  }
  g.save(); g.translate(W * T[0] / 100, H * T[1] / 100); g.rotate(T[3] * rad); g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle";
  lines.forEach((l, i) => g.fillText(l, 0, (i - (lines.length - 1) / 2) * size * 1.12)); g.restore();
  const m = document.createElement("canvas"), s = m.width = m.height = Math.max(8, Math.round(W * E[2] / 100)), k = m.getContext("2d");
  k.drawImage(mark, 0, 0, s, s);
  const px = k.getImageData(0, 0, s, s), d = px.data;      // partes escuras do emblema (olhos da caveira) ficam vazadas
  for (let i = 0; i < d.length; i += 4) d[i + 3] = d[i + 3] * Math.min(1, d[i] / 230);
  k.putImageData(px, 0, 0); k.globalCompositeOperation = "source-in"; k.fillStyle = dye; k.fillRect(0, 0, s, s);
  g.save(); g.translate(W * E[0] / 100, H * E[1] / 100); g.rotate(E[3] * rad); g.drawImage(m, -s / 2, -s / 2); g.restore();
  return cv;
}

/** Fogo de verdade: a borda da queima segue um ruído, carboniza o papel e deixa brasa. */
function burn(cover, out, dur) {
  const W = out.width = Math.min(420, cover.width), H = out.height = Math.round(W * cover.height / cover.width), g = out.getContext("2d");
  g.drawImage(cover, 0, 0, W, H);
  const src = g.getImageData(0, 0, W, H), dst = g.createImageData(W, H), N = 64, grid = Float32Array.from({ length: N * N }, Math.random);
  const smooth = (x) => x * x * (3 - 2 * x);
  const noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi), a = (i, j) => grid[((yi + j) & 63) * N + ((xi + i) & 63)]; return (a(0, 0) * (1 - fx) + a(1, 0) * fx) * (1 - fy) + (a(0, 1) * (1 - fx) + a(1, 1) * fx) * fy; };
  const field = new Float32Array(W * H), u = 5 / W;       // instante em que cada ponto queima
  let lo = 9, hi = -9;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = noise(x * u, y * u) * 0.52 + noise(x * u * 2.7 + 9, y * u * 2.7) * 0.27 + noise(x * u * 7 + 3, y * u * 7) * 0.14 + noise(x * u * 17, y * u * 17 + 5) * 0.07;
    const v = (1 - y / H) * 0.62 + Math.abs(x / W - 0.42) * 0.22 + n * 0.85;
    field[y * W + x] = v; if (src.data[(y * W + x) * 4 + 3] > 40) { if (v < lo) lo = v; if (v > hi) hi = v; }
  }
  const S = src.data, D = dst.data, t0 = performance.now(), span = hi - lo + 0.3;
  const step = () => {
    if (!out.isConnected) return;
    const p = Math.min(1, (performance.now() - t0) / dur), edge = lo - 0.2 + p * span, fl = 0.85 + Math.random() * 0.3;
    for (let i = 0, j = 0; i < field.length; i++, j += 4) {
      const d = field[i] - edge, a = S[j + 3];
      if (d <= 0 || !a) { D[j + 3] = 0; continue; }
      if (d < 0.018) { D[j] = 255; D[j + 1] = 236 * fl; D[j + 2] = 150 * fl; D[j + 3] = a; continue; }
      if (d < 0.045) { const k = (d - 0.018) / 0.027; D[j] = 255 - 60 * k; D[j + 1] = (170 - 130 * k) * fl; D[j + 2] = 30 * (1 - k); D[j + 3] = a; continue; }
      const k = Math.min(1, (d - 0.045) / 0.2), c = k < 0.35 ? k * 0.35 : 0.1225 + (k - 0.35) / 0.65 * 0.8775, h = (1 - k) * 46 * fl * (k > 0.05 ? 1 : 0);
      D[j] = S[j] * c + h; D[j + 1] = S[j + 1] * c + h * 0.3; D[j + 2] = S[j + 2] * c; D[j + 3] = a;
    }
    g.putImageData(dst, 0, 0);
    if (p < 1) requestAnimationFrame(step);
  };
  setTimeout(step, 550);
}

const TIME = { falha: 4600, sucesso: 4600, etapa: 2700 };
const art = (n) => route(`${PATH}/assets/fx/${n}.webp`);

/** Telas quebram, notificam e deslizam; no papel do City of Mist o selo vira carimbo. */
function variant(q, kind) {
  const s = q.look.support, style = q.fx[kind].style;
  if (SUPPORTS[s].turn === "slide") return { falha: "tela", sucesso: "notificacao", etapa: "deslize" }[kind];
  if (style === "selo" && s.startsWith("cityofmist")) return "carimbo";
  return style;
}
export function defaultSound(q, kind) {
  const v = variant(q, kind);
  return `${PATH}/assets/sounds/${kind === "etapa" ? (v === "deslize" ? "etapa-tela" : "etapa-pagina") : `${kind}-${v}`}.ogg`;
}
export function playSound(src) {
  if (!game.settings.get(MOD, "sound")) return;
  try { foundry.audio.AudioHelper.play({ src, volume: 0.75, autoplay: true, loop: false, channel: "interface" }, false)?.catch?.(() => {}); } catch (e) { console.warn(`${MOD} | som`, e); }
}
function cracks([x, y, w, h]) {
  const cx = 46, cy = 38, lines = [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 13; i++) {
    let a = (i / 13) * 6.283 + rnd() * 0.4, px = cx, py = cy, d = `M${cx} ${cy}`;
    for (let k = 0; k < 5; k++) { const r = 6 + rnd() * 14; a += (rnd() - 0.5) * 0.7; px += Math.cos(a) * r; py += Math.sin(a) * r; d += `L${px.toFixed(1)} ${py.toFixed(1)}`; }
    lines.push(`<path d="${d}"/>`);
  }
  for (const r of [7, 15]) lines.push(`<path d="${Array.from({ length: 9 }, (_, i) => { const a = i / 8 * 6.283, q = r * (0.8 + rnd() * 0.5); return `${i ? "L" : "M"}${(cx + Math.cos(a) * q).toFixed(1)} ${(cy + Math.sin(a) * q).toFixed(1)}`; }).join("")}"/>`);
  return `<svg class="rq-cracks" viewBox="0 0 100 100" preserveAspectRatio="none" style="left:${x - 2}%;top:${y - 3}%;width:${w + 4}%;height:${h + 6}%">${lines.join("")}</svg>`;
}

let live = null, ticket = 0;
export const stopFx = () => live?.();
export async function playFx(q, kind, { preview = false } = {}) {
  stopFx();
  const turn = ++ticket, cover = await coverCanvas(q).catch(e => { console.warn(`${MOD} | animação`, e); return null; });
  if (turn !== ticket) return;                            // outra animação começou enquanto a arte carregava
  // Sem a capa montada (navegador que bloqueia canvas, por exemplo), usa a arte lisa e rasga em vez de queimar.
  let v = variant(q, kind); if (!cover && v === "fogo") v = "rasgo";
  const key = q.look.support, sup = SUPPORTS[key];
  const page = v === "virar", shut = !!sup.closed && !sup.closed.screen,
    ratio = page ? sup.ratio : shut ? sup.closed.ratio : sup.ratio, img = cover?.toDataURL("image/webp", 0.92) ?? route(supportSrc(key, shut)), phrase = q.fx[kind].phrase.trim(), emblem = emblemSrc(q.emblem);
  playSound(q.fx[kind].sound || defaultSound(q, kind));
  const paper = (cls = "", src = img) => `<div class="rq-fx-paper ${cls}" style="background-image:url('${src}')"></div>`;
  // Na etapa, a folha vira e a página nova já traz o nome da etapa que começa.
  const openArt = route(supportSrc(key)), last = sup.pages.at(-1), spine = sup.pages[1] ? (sup.pages[0][0] + sup.pages[0][2] + sup.pages[1][0]) / 2 : 0;
  const mark = `<img src="${emblem}" alt="">`, scr = sup.pages[0];
  const body = {
    fogo: `<div class="rq-smoke"></div><canvas class="rq-burning"></canvas><div class="rq-embers">${Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;--d:${((i * 53) % 100) / 45}s;--x:${((i * 71) % 90) - 45}px;--s:${3 + (i * 13) % 5}px"></i>`).join("")}</div>`,
    punhal: `${paper()}<img class="rq-dagger" src="${art(key.startsWith("cityofmist") ? "faca" : "punhal")}" alt="">`,
    rasgo: `${paper("is-a")}${paper("is-b")}`,
    selo: `${paper()}<div class="rq-ring"></div><div class="rq-seal" style="background-image:url('${art("selo")}')">${mark}</div>`,
    carimbo: `${paper()}<div class="rq-stamp">${esc(t("Fx.carimbo"))}</div>`,
    iluminada: `<div class="rq-rays"></div>${paper()}<div class="rq-embers is-gold">${Array.from({ length: 22 }, (_, i) => `<i style="left:${(i * 41) % 100}%;--d:${((i * 47) % 100) / 40}s;--x:${((i * 67) % 70) - 35}px;--s:${3 + (i * 11) % 4}px"></i>`).join("")}</div>`,
    estandarte: `${paper()}<div class="rq-banner" style="background-image:url('${art("estandarte")}')">${mark}</div>`,
    tela: `${paper()}${key.endsWith("celular") ? paper("is-broken", art("celular-quebrado")) : cracks(scr)}`,
    notificacao: `${paper()}<div class="rq-notif" style="left:${scr[0]}%;width:${scr[2]}%;top:${scr[1] + 4}%">${mark}<span><strong>${esc(t("Fx.notificacao"))}</strong><small>${esc(q.title)}</small></span></div>`,
    virar: `${paper("", openArt)}<p class="rq-fx-chapter" style="left:${last[0]}%;top:${last[1]}%;width:${last[2]}%;height:${last[3]}%">${esc(q.stages[q.stage].title)}</p>${sup.turn === "fade" ? "" : paper(`is-turning ${spine ? "is-leaf" : ""}`, openArt)}`,
    deslize: `<div class="rq-slide-clip">${paper()}</div>`
  }[v];
  const root = document.createElement("div");
  root.className = `rq rq-fx is-${kind} fx-${v} ${reducedMotion() ? "is-calm" : ""}`;
  root.style.cssText = `--ratio:${ratio};--img:url('${img}');--ft:'${q.look.fonts.title}';--spine:${spine}%`;
  root.innerHTML = `<div class="rq-fx-obj">${body}</div>${phrase ? `<p class="rq-fx-phrase">${esc(phrase)}</p>` : ""}${preview ? `<p class="rq-fx-note">${esc(t("Fx.soVoce"))}</p>` : ""}`;
  document.body.append(root);
  if (v === "fogo" && !reducedMotion()) burn(cover, root.querySelector(".rq-burning"), 3300);
  const out = setTimeout(() => root.classList.add("is-out"), TIME[kind] - 450), end = setTimeout(() => live?.(), TIME[kind]);
  const key2 = (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); live?.(); } };
  addEventListener("keydown", key2, true);
  live = () => { clearTimeout(out); clearTimeout(end); removeEventListener("keydown", key2, true); root.remove(); live = null; };
  root.addEventListener("click", () => live?.());
}
