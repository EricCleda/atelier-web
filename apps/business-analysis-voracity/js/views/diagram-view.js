import { svg } from '../../../../shared/views/dom/dom.js';
import { COLUMN_WIDTH, HEADER_WIDTH, layoutRecipe, LINE_HEIGHT, wrap } from '../models/layout.js';
import { displayLabel, LANES_ANNEX, stepNumbers } from '../models/recipe.js';
import { symbol } from './symbols.js';

/** Au-delà, le texte du schéma deviendrait trop petit sur une page A4. */
const COLUMNS_PER_PAGE = 6;

/**
 * Schéma BPMN d'une recette.
 * @param {import('../models/recipe.js').Recipe} recipe
 * @param {object} options
 * @param {Record<string, string>} options.laneNames
 * @param {import('./editable-text.js').Editing} [options.editing]
 * @param {(nodeId: string) => void} [options.onSelect] Clic sur un élément, hors modification
 * @param {(path: string) => void} [options.onSupplies] Clic sur des ingrédients, en modification
 */
export function diagramView(recipe, options) {
  const layout = layoutRecipe(recipe);
  return drawing(recipe, layout, { ...options, first: 0, count: layout.columns });
}

/** Le même schéma coupé en pages de largeur égale, les couloirs étant rappelés sur chacune. */
export function diagramPages(recipe, laneNames) {
  const layout = layoutRecipe(recipe);
  const pages = Math.ceil(layout.columns / COLUMNS_PER_PAGE);
  const count = Math.ceil(layout.columns / pages);
  return Array.from({ length: pages }, (_, index) => drawing(recipe, layout, { laneNames, first: index * count, count }));
}

function drawing(recipe, layout, { laneNames, editing, onSelect, onSupplies, first, count }) {
  const width = HEADER_WIDTH + count * COLUMN_WIDTH;
  const numbers = stepNumbers(recipe);
  const edit = (path) => editing && (() => editing.onEdit('recipes', recipe.id, path));
  const visible = { x: HEADER_WIDTH + first * COLUMN_WIDTH, width: count * COLUMN_WIDTH };

  return svg(
    'svg',
    {
      class: `diagram${editing ? ' is-editing' : ''}`,
      // La marge évite de rogner la moitié des traits du bord.
      viewBox: `-1 -1 ${width + 2} ${layout.height + 2}`,
      width: width + 2,
      height: layout.height + 2,
      role: 'group',
      'aria-label': `Schéma BPMN : ${recipe.title}`,
    },
    layout.lanes.map((lane) => svg('rect', { class: 'lane', x: lane.x, y: lane.y, width: width - lane.x, height: lane.height })),
    // Ce second svg rogne ce qui dépasse de la page demandée.
    svg(
      'svg',
      { x: HEADER_WIDTH, y: 0, width: visible.width, height: layout.height, viewBox: `${visible.x} 0 ${visible.width} ${layout.height}` },
      [...layout.supplies.values()].map(({ link }) => arrow(link, 'flow flow--supply')),
      recipe.flows.map(({ id, label }) => {
        const edge = layout.edges.get(id);
        return svg('g', {}, arrow(edge.points, 'flow'), label && clickable(edit(`flows.${id}.label`), label, lines(edge.label)));
      }),
      recipe.nodes.map((node) => {
        const box = layout.shapes.get(node.id);
        const text = displayLabel(node, numbers);
        const label = layout.labels.get(node.id) ?? { lines: wrap(text, box.width - 14), box };
        const action = node.label && (edit(`nodes.${node.id}.label`) || (onSelect && (() => onSelect(node.id))));
        return clickable(action, text, symbol(node.type, box), node.label && lines(label));
      }),
      [...layout.supplies].map(([id, { icon, text, label }]) => {
        const [ingredient] = recipe.nodes.find((node) => node.id === id).ingredients;
        return clickable(editing && (() => onSupplies(`ingredients.${ingredient}.name`)), text, symbol('supply', icon), lines(label));
      }),
    ),
    clickable(edit('title'), recipe.title, band({ x: 0, y: 0, height: layout.height }, recipe.title, 'pool-title')),
    layout.lanes.map((lane) =>
      clickable(
        editing && (() => editing.onEdit('annexes', LANES_ANNEX, `entries.${lane.id}.term`)),
        laneNames[lane.id],
        band(lane, laneNames[lane.id]),
      ),
    ),
    svg('rect', { class: 'pool', x: 0, y: 0, width, height: layout.height }),
  );
}

/** Groupe utilisable à la souris et au clavier si une action est donnée. */
function clickable(action, label, ...children) {
  if (!action) return svg('g', {}, ...children);
  const onKey = (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    action();
  };
  return svg('g', { role: 'button', tabindex: 0, 'aria-label': label, on: { click: action, keydown: onKey } }, ...children);
}

/** Bandeau vertical au nom de la recette ou d'un couloir. */
function band({ x, y, height }, text, className = '') {
  const [line, ...rest] = wrap(text, height - 10);
  const middle = y + height / 2;
  return [
    svg('rect', { class: 'band', x, y, width: 30, height }),
    svg(
      'text',
      { class: className, x: x + 19, y: middle, 'text-anchor': 'middle', transform: `rotate(-90 ${x + 19} ${middle})` },
      rest.length > 0 ? `${line}…` : line,
    ),
  ];
}

/** Texte centré dans sa boîte. */
function lines({ lines: content, box }) {
  const top = box.y + (box.height - content.length * LINE_HEIGHT) / 2;
  return svg(
    'text',
    { 'text-anchor': 'middle' },
    content.map((line, index) => svg('tspan', { x: box.x + box.width / 2, y: top + index * LINE_HEIGHT + 12 }, line)),
  );
}

function arrow(points, className) {
  const end = points.at(-1);
  const before = points.at(-2);
  const dx = Math.sign(end.x - before.x);
  const dy = Math.sign(end.y - before.y);
  const back = { x: end.x - dx * 9, y: end.y - dy * 9 };
  return svg(
    'g',
    { class: className },
    svg('path', { d: `M${points.map(({ x, y }) => `${x} ${y}`).join(' L')}` }),
    svg('polygon', { class: 'arrow', points: `${end.x},${end.y} ${back.x - dy * 4},${back.y - dx * 4} ${back.x + dy * 4},${back.y + dx * 4}` }),
  );
}
