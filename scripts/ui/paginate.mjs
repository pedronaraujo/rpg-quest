// Diagramação automática: distribui blocos por páginas de tamanho fixo.
// O texto nunca sai do papel nem ganha barra de rolagem; o que não couber
// continua na página seguinte. Parágrafos são cortados entre palavras.
const words = (el) => {
  const out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) for (const m of w.currentNode.data.matchAll(/\s+/g)) if (m.index > 0) out.push([w.currentNode, m.index]);
  return out;
};
const over = (box) => box.scrollHeight > box.clientHeight + 1;

/** Corta el no maior trecho que cabe em box; devolve o resto (ou null se nada couber). */
function split(box, el) {
  const cuts = words(el);
  if (cuts.length < 6) return null;
  const head = (n) => {
    const r = document.createRange(); r.setStart(el, 0); r.setEnd(...cuts[n]);
    const c = el.cloneNode(false); c.append(r.cloneContents()); return c;
  };
  let lo = -1, hi = cuts.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2), c = head(mid);
    el.replaceWith(c); const bad = over(box); c.replaceWith(el);
    if (bad) hi = mid - 1; else lo = mid;
  }
  if (lo < 4) return null;                 // não deixa um restinho de linha sozinho
  const first = head(lo), r = document.createRange();
  r.setStart(...cuts[lo]); r.setEnd(el, el.childNodes.length);
  const rest = el.cloneNode(false); rest.append(r.extractContents());
  rest.classList.add("is-cont"); first.classList.add("is-cut");
  el.replaceWith(first);
  return rest;
}

/**
 * blocks: [{ el, section, start }] em ordem; start: true força página
 * nova; "soft" só abre outra se a atual já estiver mais da metade cheia.
 * makeBox(i): cria (e já põe no DOM) a caixa vazia da página i.
 * Devolve [{ sections, nodes }].
 */
export function paginate(blocks, makeBox) {
  const pages = [];
  let box = null, cur = null;
  const open = () => { box = makeBox(pages.length); cur = { sections: [], nodes: [] }; pages.push(cur); };
  const keep = (b, el = b.el) => { cur.nodes.push(el); if (!cur.sections.includes(b.section)) cur.sections.push(b.section); };
  const queue = blocks.slice();
  let guard = 0;
  while (queue.length && guard++ < 3000) {
    const b = queue.shift();
    if (!cur) open();
    else if (b.start && cur.nodes.length) {
      const last = box.lastElementChild, used = last.offsetTop + last.offsetHeight;
      if (b.start === "soft" && used < box.clientHeight * 0.5) b.el.classList.add("is-next"); else open();
    }
    box.append(b.el);
    const isHead = b.el.dataset.keep !== undefined && queue[0] && !queue[0].start;
    if (isHead) {                     // título nunca fica sozinho no pé da página
      box.append(queue[0].el);
      const bad = over(box) && box.clientHeight - b.el.offsetTop - b.el.offsetHeight < box.clientHeight * 0.14;
      queue[0].el.remove();
      if (bad && cur.nodes.length) { b.el.remove(); open(); box.append(b.el); }
    }
    if (!over(box)) { keep(b); continue; }
    if (b.el.dataset.split !== undefined) {
      const rest = split(box, b.el);
      if (rest) { keep(b, box.lastElementChild); open(); queue.unshift({ el: rest, section: b.section }); continue; }
    }
    if (!cur.nodes.length) { b.el.classList.add("is-tight"); keep(b); continue; }   // bloco maior que a página
    b.el.remove(); open(); queue.unshift({ ...b, start: false });
  }
  return pages;
}
