/**
 * Mise en page du schéma, calculée à partir des textes : les boîtes s'agrandissent
 * ou les libellés passent à la ligne quand ils changent, et le tout tient sur une page.
 *
 * Une recette ne donne que la place relative de chaque élément : une ligne, un rang
 * dans la ligne (chemins menés de front) et une colonne.
 *
 * @typedef {{x: number, y: number, width: number, height: number}} Box
 * @typedef {{x: number, y: number}} Point
 * @typedef {{segments: import('./recipe.js').Segment[], width: number}} TextLine
 */
import { supplyLines } from './recipe.js';
import { measureText } from './text-metrics.js';

/** Largeur visée : à cette échelle, le texte reste lisible sur une page A4 en paysage. */
const PAGE_WIDTH = 1290;
const MARGIN = 30;
const GAP = 32;
const ROW_GAP = 20;
const LINE_GAP = 34;
export const BADGE = { radius: 12, offset: 20, textOffset: 38 };
export const FONT = { title: 13.5, note: 12.5, supply: 12, label: 12.5, flow: 12 };
export const LINE_HEIGHT = { title: 17, note: 16, supply: 15.5, label: 15.5, flow: 15 };
const EVENT_SIZE = 32;
const GATEWAY_SIZE = 42;
const TASK_PADDING = 11;
const SUPPLY_GAP = 15;
const SUPPLY_INDENT = 11;
/** Hauteur d'arrivée, sous l'axe, des flèches secondaires : elles ne se confondent pas avec la principale. */
const SIDE_PORT = 16;
const LABEL_WIDTH = 92;

/**
 * Répartit des morceaux de texte sur plusieurs lignes, selon leur largeur réelle.
 * @param {import('./recipe.js').Segment[]} segments
 * @returns {TextLine[]}
 */
export function wrap(segments, maxWidth, size) {
  const lines = [{ segments: [], width: 0 }];
  for (const segment of segments) {
    // Une espace précède « ? » et « : » en français ; une quantité reste d'un seul tenant.
    const glued = segment.text.replace(/\s+(?=[?!:;»])/g, '\u00a0').replace(/(≈|\d)\s+(?=[\d\p{L}°])/gu, '$1\u00a0').replace(/c\. à (?=soupe|café)/g, 'c.\u00a0à\u00a0');
    for (const word of glued.split(/(?<=[ \n])/)) {
      const text = word.replace('\n', ' ');
      const visible = measureText(text.trimEnd(), size, segment.bold);
      let line = lines.at(-1);
      if (line.segments.length > 0 && line.width + visible > maxWidth) {
        line = { segments: [], width: 0 };
        lines.push(line);
      }
      const last = line.segments.at(-1);
      if (last && last.path === segment.path && last.bold === segment.bold) last.text += text;
      else line.segments.push({ ...segment, text });
      line.width += measureText(text, size, segment.bold);
    }
  }
  return lines.map(({ segments: content }) => {
    content.at(-1).text = content.at(-1).text.trimEnd();
    content[0].text = content[0].text.trimStart();
    return { segments: content, width: content.reduce((total, { text, bold }) => total + measureText(text, size, bold), 0) };
  });
}

/**
 * @param {import('./recipe.js').Recipe} recipe
 */
export function layoutRecipe(recipe) {
  const bands = [];
  for (const node of recipe.nodes) (bands[node.line] ??= []).push(node);
  const planned = bands.map((nodes) => planColumns(recipe, nodes));
  // Une ligne trop chargée élargit tout le schéma : il sera réduit à l'affichage, jamais coupé.
  const width = Math.max(PAGE_WIDTH, ...planned.map((plan) => plan.width + 2 * MARGIN));

  const layout = { width, height: 0, shapes: new Map(), texts: new Map(), supplies: new Map(), edges: new Map(), crossings: 0 };
  const grid = [];
  let y = 0;
  planned.forEach((plan, line) => {
    stretch(plan, width - 2 * MARGIN);
    grid[line] = placeLine(recipe, bands[line], plan, y, layout);
    y = grid[line].bottom + LINE_GAP;
  });
  layout.height = y - LINE_GAP;
  routeFlows(recipe, grid, layout);
  return layout;
}

/** Cherche la plus grande largeur de texte avec laquelle la ligne tient dans la page. */
function planColumns(recipe, nodes) {
  const columns = Math.max(...nodes.map(({ column }) => column)) + 1;
  const gaps = Array.from({ length: columns - 1 }, (_, column) => {
    const answers = recipe.flows.filter(({ from, label }) => label && nodes.some((node) => node.id === from && node.column === column));
    return Math.max(GAP, ...answers.map(({ label }) => measureText(label, FONT.flow) + 24));
  });
  let plan;
  for (let limit = 250; limit >= 120; limit -= 10) {
    const blocks = new Map(nodes.map((node) => [node.id, measureNode(recipe, node, limit)]));
    const widths = Array.from({ length: columns }, (_, column) =>
      Math.max(0, ...nodes.filter((node) => node.column === column).map(({ id }) => blocks.get(id).width)),
    );
    const sum = (list) => list.reduce((total, value) => total + value, 0);
    plan = { blocks, widths, gaps, width: sum(widths) + sum(gaps) };
    if (plan.width <= PAGE_WIDTH - 2 * MARGIN) break;
  }
  return plan;
}

/** Répartit la place restante entre les colonnes, sans trop écarter une ligne courte. */
function stretch(plan, available) {
  const extra = available - plan.width;
  const perGap = Math.min(extra / Math.max(plan.gaps.length, 1), 55);
  plan.gaps = plan.gaps.map((gap) => gap + perGap);
}

/** Textes et dimensions d'un élément, avant de connaître sa place. */
function measureNode(recipe, node, limit) {
  const path = `nodes.${node.id}`;
  const widest = (lines) => Math.max(0, ...lines.map(({ width }) => width));
  if (node.type === 'task') {
    const inner = limit - BADGE.textOffset - TASK_PADDING;
    const title = wrap([{ text: node.label, path: `${path}.label`, bold: true }], inner, FONT.title);
    const note = node.note ? wrap([{ text: node.note, path: `${path}.note` }], inner, FONT.note) : [];
    const supplies = supplyLines(recipe, node).flatMap((segments) => wrap(segments, limit - SUPPLY_INDENT * 2, FONT.supply));
    const height = Math.max(46, title.length * LINE_HEIGHT.title + note.length * LINE_HEIGHT.note + 2 * TASK_PADDING);
    const suppliesHeight = supplies.length * LINE_HEIGHT.supply + 6;
    return {
      title, note, supplies, height, suppliesHeight,
      width: Math.max(widest(title) + BADGE.textOffset + TASK_PADDING, widest(note) + BADGE.textOffset + TASK_PADDING, widest(supplies) + SUPPLY_INDENT * 2),
      above: height / 2,
      below: height / 2 + (supplies.length > 0 ? SUPPLY_GAP + suppliesHeight : 0),
    };
  }
  const size = ['start', 'end'].includes(node.type) ? EVENT_SIZE : GATEWAY_SIZE;
  const label = node.label ? wrap([{ text: node.label, path: `${path}.label`, bold: true }], LABEL_WIDTH, FONT.label) : [];
  const labelHeight = label.length > 0 ? label.length * LINE_HEIGHT.label + 5 : 0;
  // La question est au-dessus du losange : le dessous est réservé aux flèches.
  const isAbove = node.type === 'decision';
  return {
    label, size, isAbove,
    width: Math.max(size, widest(label)),
    above: size / 2 + (isAbove ? labelHeight : 0),
    below: size / 2 + (isAbove ? 0 : labelHeight),
  };
}

/** Place les éléments d'une ligne. Renvoie les repères utiles au tracé des flèches. */
function placeLine(recipe, nodes, plan, top, layout) {
  const lefts = [];
  plan.widths.reduce((x, width, column) => {
    lefts[column] = x;
    return x + width + (plan.gaps[column] ?? 0);
  }, MARGIN);
  const rights = lefts.map((x, column) => x + plan.widths[column]);

  // Un détour (boucle ou étape sautée) passe sous les éléments qu'il contourne.
  const detours = new Map();
  for (const flow of recipe.flows) {
    const from = nodes.find(({ id }) => id === flow.from);
    const to = nodes.find(({ id }) => id === flow.to);
    if (!from || !to || from.row !== to.row) continue;
    const [first, last] = from.column > to.column ? [to.column + 1, from.column - 1] : [from.column + 1, to.column - 1];
    const between = nodes.filter((node) => node.row === from.row && node.column >= first && node.column <= last);
    if (from.column < to.column && between.length === 0) continue;
    const depth = Math.max(plan.blocks.get(from.id).below + 8, ...between.map(({ id }) => plan.blocks.get(id).below));
    detours.set(flow.id, depth + 13);
  }

  const axes = [];
  let bottom = top;
  const rows = Math.max(...nodes.map(({ row }) => row)) + 1;
  for (let row = 0; row < rows; row++) {
    const inRow = nodes.filter((node) => node.row === row);
    const blocks = inRow.map(({ id }) => plan.blocks.get(id));
    axes[row] = bottom + (row > 0 ? ROW_GAP : 0) + Math.max(0, ...blocks.map(({ above }) => above));
    const channels = recipe.flows.filter(({ id, from }) => detours.has(id) && inRow.some((node) => node.id === from));
    bottom = axes[row] + Math.max(0, ...blocks.map(({ below }) => below), ...channels.map(({ id }) => detours.get(id) + 4));
  }

  for (const node of nodes) {
    const block = plan.blocks.get(node.id);
    const columnWidth = plan.widths[node.column];
    const axis = axes[node.row];
    const center = lefts[node.column] + columnWidth / 2;
    if (node.type === 'task') {
      layout.shapes.set(node.id, { x: lefts[node.column], y: axis - block.height / 2, width: columnWidth, height: block.height });
      layout.texts.set(node.id, { title: block.title, note: block.note });
      if (block.supplies.length > 0) {
        const box = { x: lefts[node.column] + SUPPLY_INDENT, y: axis + block.height / 2 + SUPPLY_GAP, width: columnWidth - SUPPLY_INDENT, height: block.suppliesHeight };
        const x = box.x + 8;
        layout.supplies.set(node.id, { box, lines: block.supplies, link: [{ x, y: box.y - SUPPLY_GAP }, { x, y: box.y }] });
      }
      continue;
    }
    const { size, label, isAbove } = block;
    const shape = { x: center - size / 2, y: axis - size / 2, width: size, height: size };
    layout.shapes.set(node.id, shape);
    if (label.length === 0) continue;
    const width = Math.max(...label.map((line) => line.width));
    const height = label.length * LINE_HEIGHT.label;
    layout.texts.set(node.id, { label, box: { x: center - width / 2, y: isAbove ? shape.y - 4 - height : shape.y + size + 5, width, height } });
  }
  return { top, bottom, axes, lefts, rights, detours };
}

function routeFlows(recipe, grid, layout) {
  const obstacles = [
    ...layout.shapes.values(),
    ...[...layout.texts.values()].flatMap(({ box }) => box ?? []),
    ...[...layout.supplies.values()].map(({ box }) => box),
  ];
  for (const flow of recipe.flows) {
    const from = recipe.nodes.find(({ id }) => id === flow.from);
    const to = recipe.nodes.find(({ id }) => id === flow.to);
    const best = candidateRoutes(flow, from, to, grid, layout)
      .map((points) => ({ points, conflicts: countHits(points, obstacles) + countOverlaps(points, flow, from, recipe, layout.edges) }))
      .sort((a, b) => a.conflicts - b.conflicts || a.points.length - b.points.length)[0];
    const label = flow.label && flowLabel(best.points, flow);
    layout.crossings += best.conflicts + (label ? obstacles.filter((box) => intersects(label.box, box)).length : 0);
    layout.edges.set(flow.id, { points: best.points, label });
  }
}

/** Tracés possibles, à angles droits. Les segments verticaux passent entre les colonnes. */
function candidateRoutes(flow, from, to, grid, layout) {
  const a = layout.shapes.get(from.id);
  const b = layout.shapes.get(to.id);
  const axisA = a.y + a.height / 2;
  const axisB = b.y + b.height / 2;
  const centerA = a.x + a.width / 2;
  const centerB = b.x + b.width / 2;
  const right = { x: a.x + a.width, y: axisA };
  const left = { x: b.x, y: axisB };
  const line = grid[to.line];
  const beforeB = to.column === 0 ? MARGIN / 2 : (line.rights[to.column - 1] + line.lefts[to.column]) / 2;
  const afterB = line.rights[to.column] + 14;
  const routes = [];
  const add = (...points) => routes.push(simplify(points));

  if (from.line !== to.line) {
    const x = layout.width - MARGIN / 2;
    const y = line.top - LINE_GAP / 2;
    add(right, { x, y: axisA }, { x, y }, { x: MARGIN / 2, y }, { x: MARGIN / 2, y: axisB }, left);
    return routes;
  }

  const down = axisB > axisA;
  const exit = { x: centerA, y: down ? a.y + a.height : a.y };
  const entry = { x: centerB, y: down ? b.y : b.y + b.height };
  const sidePort = axisB + SIDE_PORT;
  if (axisA === axisB && left.x > right.x) add(right, left);
  if (axisA !== axisB && from.type !== 'task') {
    if (from.column === to.column) add(exit, entry);
    if (left.x > centerA) add(exit, { x: centerA, y: axisB }, left);
  }
  if (axisA !== axisB && left.x > right.x) {
    if (to.type !== 'task') add(right, { x: centerB, y: axisA }, entry);
    const afterA = (line.rights[from.column] + line.lefts[from.column + 1]) / 2;
    for (const x of [beforeB, afterA]) {
      add(right, { x, y: axisA }, { x, y: axisB }, left);
      if (to.type === 'task') add(right, { x, y: axisA }, { x, y: sidePort }, { x: b.x, y: sidePort });
    }
  }
  const under = { x: centerA, y: a.y + a.height };
  const channel = axisA + (line.detours.get(flow.id) ?? a.height / 2 + 20);
  if (to.column < from.column) {
    add(under, { x: centerA, y: channel }, { x: afterB, y: channel }, { x: afterB, y: sidePort }, { x: b.x + b.width, y: sidePort });
  } else if (to.column > from.column) {
    add(under, { x: centerA, y: channel }, { x: beforeB, y: channel }, { x: beforeB, y: sidePort }, { x: b.x, y: sidePort });
  }
  if (routes.length === 0) add(right, left);
  return routes;
}

function flowLabel([start, next], { id, label }) {
  const width = measureText(label, FONT.flow);
  const isHorizontal = start.y === next.y;
  const box = {
    x: start.x + 7,
    y: isHorizontal ? start.y - LINE_HEIGHT.flow - 3 : start.y + (next.y > start.y ? 2 : -2 - LINE_HEIGHT.flow),
    width,
    height: LINE_HEIGHT.flow,
  };
  return { lines: [{ segments: [{ text: label, path: `flows.${id}.label` }], width }], box };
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

function intersects(a, b) {
  return a.x + a.width > b.x + 1 && a.x < b.x + b.width - 1 && a.y + a.height > b.y + 1 && a.y < b.y + b.height - 1;
}

/**
 * Flèches déjà tracées que ce trajet recouvrirait. Deux flèches peuvent se rejoindre
 * vers la même arrivée, ou partir ensemble d'un parallélisme, sans tromper le lecteur.
 */
function countOverlaps(points, flow, from, recipe, edges) {
  let overlaps = 0;
  for (const [id, edge] of edges) {
    const other = recipe.flows.find((candidate) => candidate.id === id);
    if (other.to === flow.to || (other.from === flow.from && from.type === 'parallel')) continue;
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
