// Ícones próprios em SVG no topo das janelas, para não depender da fonte de
// ícones do Foundry (evita os quadradinhos vazios).
const MAP = { close: "fechar", toggleControls: "menu", configureSheet: "config" };

export function svgHeader(frame) {
  frame.querySelectorAll(".window-header .header-control").forEach(btn => {
    const name = MAP[btn.dataset.action] ?? "menu";
    [...btn.classList].filter(c => c.startsWith("fa")).forEach(c => btn.classList.remove(c));
    btn.innerHTML = `<span class="rq-ico rq-ico-${name}"></span>`;
  });
}
