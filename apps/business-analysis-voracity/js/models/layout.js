/**
 * Mise en page du schéma : une recette ne donne que le couloir et la colonne de
 * chaque élément. Tailles, espacements et tracé des flèches sont donc identiques
 * pour toutes les recettes, à l'écran, dans le PDF et dans les exports BPMN.
 *
 * @typedef {{x: number, y: number, width: number, height: number}} Box
 * @typedef {{x: number, y: number}} Point
 */
import { displayLabel, ingredientsOf, LANES, stepNumbers } from './recipe.js';

export const COLUMN_WIDTH = 200;
/** Largeur des deux bandeaux verticaux : nom de la recette et nom du couloir. */
export const HEADER_WIDTH = 60;
export const LINE_HEIGHT = 16;
const BAND_WIDTH = 30;
const ROW_HEIGHT = 190;
/** Axe des éléments dans une rangée : la place au-dessus accueille ingrédients et libellés. */
const ROW_AXIS = 120;
const CHANNEL_OFFSET = 56;
const CHAR_WIDTH = 7.2;
const SIZES = {
  start: [36, 36], end: [36, 36], timer: [36, 36],
  decision: [50, 50], merge: [50, 50], parallel: [50, 50],
  task: [150, 80],
};
const GATEWAYS = ['decision', 'merge', 'parallel'];

/** Coupe un texte en lignes, d'après une largeur moyenne de caractère. */
export function wrap(text, width) {
  const capacity = Math.floor(width / CHAR_WIDTH);
  const lines = [];
  let line = '';
  // En français, une espace précède « ? » et « : » : ils ne doivent pas passer seuls à la ligne.
  for (let word of text.split(/\s+(?![?!:;»])/)) {
    while (word.length > capacity) {
      if (line) lines.push(line);
      line = '';
      lines.push(word.slice(0, capacity));
      word = word.slice(capacity);
    }
    if (line && line.length + 1 + word.length > capacity) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  return line ? [...lines, line] : lines;
}

/**
 * @param {import('./recipe.js').Recipe} recipe
 */
export function layoutRecipe(recipe) {
  const columns = Math.max(...recipe.nodes.map(({ column }) => column)) + 1;
  const width = HEADER_WIDTH + columns * COLUMN_WIDTH;
  const numbers = stepNumbers(recipe);

  const lanes = [];
  for (const id of LANES) {
    const rows = recipe.nodes.filter(({ lane }) => lane === id).map(({ row = 0 }) => row + 1);
    if (rows.length === 0) continue;
    const y = lanes.length === 0 ? 0 : lanes.at(-1).y + lanes.at(-1).height;
    lanes.push({ id, x: BAND_WIDTH, y, width: width - BAND_WIDTH, height: Math.max(...rows) * ROW_HEIGHT });
  }

  const shapes = new Map();
  for (const node of recipe.nodes) {
    const [w, h] = SIZES[node.type];
    const axis = lanes.find(({ id }) => id === node.lane).y + (node.row ?? 0) * ROW_HEIGHT + ROW_AXIS;
    const center = HEADER_WIDTH + (node.column + 0.5) * COLUMN_WIDTH;
    shapes.set(node.id, { x: center - w / 2, y: axis - h / 2, width: w, height: h });
  }

  const labels = new Map();
  const supplies = new Map();
  for (const node of recipe.nodes) {
    const box = shapes.get(node.id);
    if (node.type === 'task') {
      const ingredients = ingredientsOf(recipe, node);
      if (ingredients.length > 0) supplies.set(node.id, supplyBox(box, ingredients));
    } else if (node.label) {
      labels.set(node.id, labelBox(box, displayLabel(node, numbers)));
    }
  }

  const obstacles = [
    ...shapes.values(),
    ...[...labels.values()].map(({ box }) => box),
    ...[...supplies.values()].flatMap(({ icon, label }) => [icon, label.box]),
  ];
  const edges = new Map();
  let crossings = 0;
  for (const flow of recipe.flows) {
    const from = recipe.nodes.find(({ id }) => id === flow.from);
    const to = recipe.nodes.find(({ id }) => id === flow.to);
    const routes = candidateRoutes(shapes.get(flow.from), shapes.get(flow.to), from, to);
    const best = routes
      .map((points) => ({ points, hits: countHits(points, obstacles), cost: countOverlaps(points, flow, recipe, edges) * 10 + points.length }))
      .sort((a, b) => a.hits - b.hits || a.cost - b.cost)[0];
    crossings += best.hits;
    edges.set(flow.id, { points: best.points, label: flow.label ? flowLabel(best.points, flow.label) : undefined });
  }

  const last = lanes.at(-1);
  return { columns, width, height: last.y + last.height, lanes, shapes, labels, supplies, edges, crossings };
}

/** Libellé posé au-dessus d'un événement ou d'un losange, pour laisser le dessous aux flèches. */
function labelBox(shape, text) {
  const width = COLUMN_WIDTH - 40;
  const lines = wrap(text, width);
  const height = lines.length * LINE_HEIGHT;
  return { lines, box: { x: shape.x + shape.width / 2 - width / 2, y: shape.y - 6 - height, width, height } };
}

/** Document « ingrédients », posé au-dessus de l'étape qui les utilise. */
function supplyBox(shape, ingredients) {
  const icon = { x: shape.x, y: shape.y - 62, width: 30, height: 40 };
  const text = ingredients.map(({ name }) => name).join(', ');
  const lines = wrap(text, shape.width - icon.width - 8);
  const width = Math.max(...lines.map(({ length }) => length)) * CHAR_WIDTH;
  const height = lines.length * LINE_HEIGHT;
  const box = { x: icon.x + icon.width + 8, y: icon.y + icon.height / 2 - height / 2, width, height };
  const center = icon.x + icon.width / 2;
  return { icon, text, label: { lines, box }, link: [{ x: center, y: icon.y + icon.height }, { x: center, y: shape.y }] };
}

function flowLabel([start, next], text) {
  const width = text.length * CHAR_WIDTH + 4;
  const horizontal = start.y === next.y;
  const right = next.x >= start.x;
  const x = horizontal ? (right ? start.x + 6 : start.x - 6 - width) : start.x + 6;
  const y = horizontal ? start.y - LINE_HEIGHT - 2 : next.y > start.y ? start.y + 6 : start.y - 6 - LINE_HEIGHT;
  return { lines: [text], box: { x, y, width, height: LINE_HEIGHT } };
}

/** Tracés possibles, à angles droits. Les segments verticaux passent entre les colonnes. */
function candidateRoutes(a, b, from, to) {
  const start = { x: a.x + a.width, y: a.y + a.height / 2 };
  const end = { x: b.x, y: b.y + b.height / 2 };
  const startCenter = a.x + a.width / 2;
  const endCenter = b.x + b.width / 2;
  const gap = HEADER_WIDTH + 12;
  const afterStart = gap - 12 + (from.column + 1) * COLUMN_WIDTH;
  const beforeEnd = gap - 12 + to.column * COLUMN_WIDTH + (to.column === 0 ? 12 : 0);
  const routes = [];
  const add = (...points) => routes.push(simplify(points));

  if (start.y === end.y && end.x > start.x) add(start, end);
  const down = end.y > start.y;
  if (GATEWAYS.includes(from.type) && start.y !== end.y && end.x > startCenter) {
    add({ x: startCenter, y: down ? a.y + a.height : a.y }, { x: startCenter, y: end.y }, end);
  }
  if (GATEWAYS.includes(to.type) && start.y !== end.y && endCenter > start.x) {
    add(start, { x: endCenter, y: start.y }, { x: endCenter, y: down ? b.y : b.y + b.height });
  }
  if (end.x > start.x) {
    add(start, { x: afterStart, y: start.y }, { x: afterStart, y: end.y }, end);
    add(start, { x: beforeEnd, y: start.y }, { x: beforeEnd, y: end.y }, end);
  }
  for (const channel of [start.y + CHANNEL_OFFSET, end.y + CHANNEL_OFFSET]) {
    if (start.y === end.y) {
      add({ x: startCenter, y: a.y + a.height }, { x: startCenter, y: channel }, { x: endCenter, y: channel }, { x: endCenter, y: b.y + b.height });
    }
    add({ x: startCenter, y: a.y + a.height }, { x: startCenter, y: channel }, { x: beforeEnd, y: channel }, { x: beforeEnd, y: end.y }, end);
    add(start, { x: afterStart, y: start.y }, { x: afterStart, y: channel }, { x: beforeEnd, y: channel }, { x: beforeEnd, y: end.y }, end);
  }
  return routes;
}

function simplify(points) {
  return points.filter((point, index) => {
    const previous = points[index - 1];
    const next = points[index + 1];
    if (!previous || !next) return true;
    return !((previous.x === point.x && point.x === next.x) || (previous.y === point.y && point.y === next.y));
  });
}

const segmentsOf = (points) => points.slice(1).map((end, index) => [points[index], end]);

function countHits(points, boxes) {
  return segmentsOf(points).reduce((total, [a, b]) => total + boxes.filter((box) => crosses(a, b, box)).length, 0);
}

/** Vrai si un segment horizontal ou vertical entre dans une boîte ; en toucher le bord est permis. */
function crosses(a, b, { x, y, width, height }) {
  return (
    Math.max(a.x, b.x) > x + 1 && Math.min(a.x, b.x) < x + width - 1 &&
    Math.max(a.y, b.y) > y + 1 && Math.min(a.y, b.y) < y + height - 1
  );
}

/** Flèches déjà tracées que ce trajet recouvrirait. Celles qui ont la même arrivée peuvent se rejoindre. */
function countOverlaps(points, flow, recipe, edges) {
  let overlaps = 0;
  for (const [id, edge] of edges) {
    if (recipe.flows.find((other) => other.id === id).to === flow.to) continue;
    for (const [a, b] of segmentsOf(points)) {
      for (const [c, d] of segmentsOf(edge.points)) if (covers(a, b, c, d, 'x', 'y') || covers(a, b, c, d, 'y', 'x')) overlaps++;
    }
  }
  return overlaps;
}

function covers(a, b, c, d, along, across) {
  if (a[across] !== b[across] || c[across] !== d[across] || a[across] !== c[across]) return false;
  return Math.min(Math.max(a[along], b[along]), Math.max(c[along], d[along])) > Math.max(Math.min(a[along], b[along]), Math.min(c[along], d[along]));
}
