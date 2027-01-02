import { el } from '../../../../shared/views/dom/dom.js';
import { formatMinutes, nextSteps, stepNumbers, supplyLines } from '../models/recipe.js';
import { textRenderer } from './editable-text.js';

/**
 * Présentation textuelle. Toutes les recettes suivent le même plan : l'essentiel,
 * les ingrédients, le matériel, les étapes, puis ce qu'il faut savoir.
 * @param {import('../models/recipe.js').Recipe} recipe
 * @param {import('./editable-text.js').Editing} [editing]
 */
export function recipeHeading(recipe, editing) {
  const text = textRenderer('recipes', recipe, editing);
  const fact = (term, value) => el('div', {}, el('dt', {}, term), el('dd', {}, value));
  const { times, difficulty } = recipe;
  return [
    el('h1', {}, text('title')),
    el('p', { class: 'summary' }, text('summary')),
    el(
      'dl',
      { class: 'facts' },
      fact('Pour', text('servings')),
      difficulty && fact('Difficulté', difficulty),
      times && [
        fact('Préparation', text('times.preparation', formatMinutes)),
        fact('Cuisson', text('times.cooking', formatMinutes)),
        fact('Repos', text('times.rest', formatMinutes)),
        fact('Total', formatMinutes(times.preparation + times.cooking + times.rest)),
      ],
    ),
  ];
}

/** @param {boolean} [withAnchors] Repères que le schéma utilise pour montrer une étape */
export function recipeBody(recipe, editing, withAnchors = false) {
  const text = textRenderer('recipes', recipe, editing);
  const groups = recipe.groups.length > 0 ? recipe.groups : [undefined];
  return [
    el(
      'div',
      { class: 'supplies' },
      el('section', {}, el('h2', {}, 'Ingrédients'), groups.map((group) => ingredientTable(recipe, group, text))),
      el('section', {}, el('h2', {}, 'Matériel'), el('ul', {}, recipe.equipment.map(({ id }) => el('li', {}, text(`equipment.${id}.text`))))),
    ),
    el('section', {}, el('h2', {}, 'Étapes'), el('ol', { class: 'steps' }, recipe.nodes.map((node) => step(recipe, node, text, withAnchors)))),
    recipe.tips.length > 0 &&
      el('section', {}, el('h2', {}, 'À savoir'), el('ul', {}, recipe.tips.map(({ id }) => el('li', {}, text(`tips.${id}.text`))))),
  ];
}

function ingredientTable(recipe, group, text) {
  const ingredients = recipe.ingredients.filter((ingredient) => ingredient.group === group?.id);
  const hasMeasures = ingredients.some(({ measure }) => measure);
  const titles = ['Ingrédient', 'Quantité', ...(hasMeasures ? ['À la cuillère (rase)'] : [])];
  return el(
    'table',
    { class: 'ingredients' },
    group && el('caption', {}, text(`groups.${group.id}.title`)),
    el('thead', {}, el('tr', {}, titles.map((title) => el('th', { scope: 'col' }, title)))),
    el(
      'tbody',
      {},
      ingredients.map(({ id, measure }) =>
        el(
          'tr',
          {},
          el('td', {}, text(`ingredients.${id}.name`)),
          el('td', {}, text(`ingredients.${id}.quantity`)),
          hasMeasures && el('td', {}, measure ? text(`ingredients.${id}.measure`) : '–'),
        ),
      ),
    ),
  );
}

function step(recipe, node, text, withAnchors) {
  const numbers = stepNumbers(recipe);
  const outgoing = recipe.flows.filter(({ from }) => from === node.id);
  const label = () => text(`nodes.${node.id}.label`);
  const details = node.details && el('p', {}, text(`nodes.${node.id}.details`));
  const item = (...children) =>
    el('li', { class: `step kind kind--${node.activity ?? node.type}`, ...(withAnchors && { 'data-node': node.id }) }, ...children);
  const targets = (id) => nextSteps(recipe, id).map((target) => describe(target, numbers)).join(' et ');

  switch (node.type) {
    case 'start':
      return item(el('h3', {}, 'Point de départ : ', label()));
    case 'end':
      return item(el('h3', {}, 'Résultat : ', label()));
    case 'task':
      return item(
        el('h3', {}, `${numbers.get(node.id)}. `, label(), node.note && [', ', text(`nodes.${node.id}.note`)]),
        node.supplies && el('ul', {}, supplyLines(recipe, node).map((segments, index) => el('li', {}, supply(node, node.supplies[index], segments, text)))),
        details,
      );
    case 'decision':
      return item(
        el('h3', {}, 'Question : ', label()),
        details,
        el('ul', {}, outgoing.map(({ id, to }) => el('li', {}, text(`flows.${id}.label`), ` : ${targets(to)}`))),
      );
    default:
      return item(
        el('h3', {}, outgoing.length > 1 ? 'En parallèle' : 'Fin du parallèle'),
        el('p', {}, outgoing.length > 1 ? `Menez de front : ${outgoing.map(({ to }) => targets(to)).join(' ; ')}.` : 'Continuez quand tout ce qui est mené de front est terminé.'),
      );
  }
}

/** Un ingrédient se modifie dans le tableau ; ce qui est propre à l'étape se modifie ici. */
function supply(node, { id, ingredient }, segments, text) {
  if (ingredient) return segments.map((segment) => (segment.bold ? el('strong', {}, segment.text) : segment.text));
  const path = `nodes.${node.id}.supplies.${id}`;
  return [el('strong', {}, text(`${path}.quantity`)), ' ', text(`${path}.name`)];
}

function describe(node, numbers) {
  if (node.type === 'task') return `étape ${numbers.get(node.id)}`;
  return `${node.type === 'end' ? 'fin' : 'question'} « ${node.label} »`;
}
