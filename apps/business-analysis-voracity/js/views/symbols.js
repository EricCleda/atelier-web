import { svg } from '../../../../shared/views/dom/dom.js';

/**
 * Dessine un symbole BPMN dans une boîte. Sert au schéma et à la légende, qui
 * montrent donc toujours la même chose.
 * @param {'start'|'end'|'task'|'timer'|'decision'|'merge'|'parallel'|'supply'} type
 * @param {import('../models/layout.js').Box} box
 */
export function symbol(type, { x, y, width, height }) {
  const cx = x + width / 2;
  const cy = y + height / 2;
  const mark = (d) => svg('path', { class: 'mark', d });
  const group = (...children) => svg('g', { class: `symbol symbol--${type}` }, children);

  switch (type) {
    case 'start':
    case 'end':
      return group(svg('circle', { class: 'outline', cx, cy, r: width / 2 }));
    case 'timer':
      return group(
        svg('circle', { class: 'outline', cx, cy, r: width / 2 }),
        svg('circle', { class: 'mark', cx, cy, r: width / 2 - 4 }),
        mark(`M${cx} ${cy - 8} V${cy} L${cx + 6} ${cy + 3}`),
      );
    case 'task':
      return group(svg('rect', { class: 'outline', x, y, width, height, rx: 10 }), manualMark(x + 7, y + 7));
    case 'supply':
      return group(
        svg('path', { class: 'outline', d: `M${x} ${y} h${width - 10} l10 10 v${height - 10} h${-width} z` }),
        mark(`M${x + width - 10} ${y} v10 h10`),
      );
    default: {
      const diamond = svg('path', { class: 'outline', d: `M${cx} ${y} L${x + width} ${cy} L${cx} ${y + height} L${x} ${cy} Z` });
      const arm = width * 0.16;
      const plus = `M${cx - arm * 1.4} ${cy} h${arm * 2.8} M${cx} ${cy - arm * 1.4} v${arm * 2.8}`;
      const cross = `M${cx - arm} ${cy - arm} l${arm * 2} ${arm * 2} M${cx + arm} ${cy - arm} l${-arm * 2} ${arm * 2}`;
      return group(diamond, mark(type === 'parallel' ? plus : cross));
    }
  }
}

/** Petite main : marque BPMN d'une tâche manuelle. */
function manualMark(x, y) {
  return svg('path', {
    class: 'mark',
    d: `M${x + 7} ${y + 3} H${x + 3} Q${x} ${y + 3} ${x} ${y + 6} V${y + 9} Q${x} ${y + 12} ${x + 3} ${y + 12} H${x + 12}
        M${x + 7} ${y + 3} L${x + 9} ${y} M${x + 6} ${y + 6} H${x + 16} M${x + 6} ${y + 9} H${x + 14}`,
  });
}
