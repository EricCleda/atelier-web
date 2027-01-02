import { svg } from '../../../../shared/views/dom/dom.js';
import { BADGE, FONT, layoutRecipe, LINE_HEIGHT } from '../models/layout.js';
import { stepNumbers } from '../models/recipe.js';
import { symbol } from './symbols.js';

/**
 * Schéma BPMN d'une recette, en SVG : il s'agrandit sans perte et tient sur une page.
 * @param {import('../models/recipe.js').Recipe} recipe
 * @param {object} [options]
 * @param {import('./editable-text.js').Editing} [options.editing]
 * @param {(nodeId: string) => void} [options.onSelect] Clic sur un élément, hors modification
 */
export function diagramView(recipe, { editing, onSelect } = {}) {
  const layout = layoutRecipe(recipe);
  const numbers = stepNumbers(recipe);
  const onEdit = editing && ((path) => editing.onEdit('recipes', recipe.id, path));
  return svg(
    'svg',
    {
      class: `diagram${editing ? ' is-editing' : ''}`,
      // La marge évite de rogner la moitié des traits du bord.
      viewBox: `-2 -2 ${layout.width + 4} ${layout.height + 4}`,
      role: 'group',
      'aria-label': `Schéma BPMN : ${recipe.title}`,
    },
    recipe.flows.map(({ id }) => {
      const { points, label } = layout.edges.get(id);
      return svg('g', {}, arrow(points), label && textLines(label.lines, { ...label.box, size: FONT.flow, lineHeight: LINE_HEIGHT.flow }, onEdit));
    }),
    recipe.nodes.map((node) => {
      const kind = node.activity ?? node.type;
      const content = [symbol(kind, layout.shapes.get(node.id)), ...nodeTexts(node, layout, numbers, onEdit)];
      const select = !onEdit && onSelect && node.label && (() => onSelect(node.id));
      return svg('g', { class: `kind kind--${kind}` }, select ? clickable('g', {}, select, node.label, content) : content);
    }),
  );
}

function nodeTexts(node, layout, numbers, onEdit) {
  const shape = layout.shapes.get(node.id);
  const texts = layout.texts.get(node.id);
  if (!texts) return [];
  if (texts.label) {
    return [textLines(texts.label, { ...texts.box, size: FONT.label, lineHeight: LINE_HEIGHT.label, centered: true }, onEdit)];
  }

  const middle = shape.y + shape.height / 2;
  const top = middle - (texts.title.length * LINE_HEIGHT.title + texts.note.length * LINE_HEIGHT.note) / 2;
  const x = shape.x + BADGE.textOffset;
  const badgeX = shape.x + BADGE.offset;
  const supply = layout.supplies.get(node.id);
  return [
    svg('circle', { class: 'badge', cx: badgeX, cy: middle, r: BADGE.radius }),
    svg('text', { class: 'badge-number', x: badgeX, y: middle + 4, 'font-size': 12, 'text-anchor': 'middle' }, String(numbers.get(node.id))),
    textLines(texts.title, { x, y: top, size: FONT.title, lineHeight: LINE_HEIGHT.title }, onEdit),
    textLines(texts.note, { x, y: top + texts.title.length * LINE_HEIGHT.title, size: FONT.note, lineHeight: LINE_HEIGHT.note }, onEdit),
    ...(supply
      ? [
          svg('path', { class: 'link', d: `M${supply.link[0].x} ${supply.link[0].y} V${supply.link[1].y}` }),
          symbol('supply', supply.box),
          textLines(supply.lines, { x: supply.box.x + 11, y: supply.box.y + 3, size: FONT.supply, lineHeight: LINE_HEIGHT.supply }, onEdit),
        ]
      : []),
  ];
}

/**
 * Lignes de texte. En modification, chaque morceau ouvre le texte dont il vient.
 * @param {import('../models/layout.js').TextLine[]} lines
 */
function textLines(lines, { x, y, width, size, lineHeight, centered = false }, onEdit) {
  return svg(
    'text',
    { 'font-size': size, 'text-anchor': centered && 'middle' },
    lines.map(({ segments }, index) =>
      svg(
        'tspan',
        { x: centered ? x + width / 2 : x, y: y + index * lineHeight + lineHeight * 0.76 },
        segments.map(({ text, path, bold }) => {
          const attributes = { class: bold && 'strong' };
          return onEdit ? clickable('tspan', attributes, () => onEdit(path), `Modifier : ${text.trim()}`, [text]) : svg('tspan', attributes, text);
        }),
      ),
    ),
  );
}

/** Élément utilisable à la souris et au clavier. */
function clickable(tag, attributes, action, label, children) {
  const onKey = (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    action();
  };
  return svg(tag, { ...attributes, role: 'button', tabindex: 0, 'aria-label': label, on: { click: action, keydown: onKey } }, children);
}

function arrow(points) {
  const end = points.at(-1);
  const before = points.at(-2);
  const dx = Math.sign(end.x - before.x);
  const dy = Math.sign(end.y - before.y);
  const back = { x: end.x - dx * 9, y: end.y - dy * 9 };
  // Le trait s'arrête à la base de la pointe, pour qu'elle reste fine.
  const line = [...points.slice(0, -1), back];
  return svg(
    'g',
    { class: 'flow' },
    svg('path', { d: `M${line.map(({ x, y }) => `${x} ${y}`).join(' L')}` }),
    svg('polygon', { class: 'arrow', points: `${end.x},${end.y} ${back.x - dy * 4.5},${back.y - dx * 4.5} ${back.x + dy * 4.5},${back.y + dx * 4.5}` }),
  );
}
