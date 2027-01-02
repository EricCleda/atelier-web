import { svg } from '../../../../shared/views/dom/dom.js';

/**
 * Dessine la forme d'un élément. Sert au schéma et à la légende, qui montrent donc
 * toujours la même chose.
 * @param {string} kind « start », « end », « decision », « parallel », « supply » ou la nature d'une étape
 * @param {import('../models/layout.js').Box} box
 */
export function symbol(kind, { x, y, width, height }) {
  const cx = x + width / 2;
  const cy = y + height / 2;
  switch (kind) {
    case 'start':
    case 'end':
      return svg('circle', { class: 'outline', cx, cy, r: width / 2 });
    case 'supply':
      return svg('path', { class: 'bracket', d: `M${x + 8} ${y} H${x} V${y + height} H${x + 8}` });
    case 'decision':
    case 'parallel': {
      const arm = width * (kind === 'parallel' ? 0.2 : 0.14);
      const plus = `M${cx - arm} ${cy} h${arm * 2} M${cx} ${cy - arm} v${arm * 2}`;
      const cross = `M${cx - arm} ${cy - arm} l${arm * 2} ${arm * 2} M${cx + arm} ${cy - arm} l${-arm * 2} ${arm * 2}`;
      return svg(
        'g',
        {},
        svg('path', { class: 'outline', d: `M${cx} ${y} L${x + width} ${cy} L${cx} ${y + height} L${x} ${cy} Z` }),
        svg('path', { class: 'mark', d: kind === 'parallel' ? plus : cross }),
      );
    }
    default:
      return svg('rect', { class: 'outline', x, y, width, height, rx: 8 });
  }
}

/** Symbole isolé, pour une légende. */
export function symbolIcon(kind) {
  const width = { start: 18, end: 18, decision: 22, parallel: 22, supply: 8 }[kind] ?? 24;
  const height = width === 24 ? 16 : Math.max(width, 18);
  const box = { x: 15 - width / 2, y: 13 - height / 2, width, height };
  return svg('svg', { class: `diagram kind kind--${kind}`, width: 30, height: 26, viewBox: '0 0 30 26', 'aria-hidden': 'true' }, symbol(kind, box));
}
