import { el } from '../../../../shared/views/dom/dom.js';
import { formatMinutes, ingredientsOf, nextSteps, stepNumbers } from '../models/recipe.js';
import { textRenderer } from './editable-text.js';

/**
 * Présentation textuelle. Toutes les recettes suivent le même plan : l'essentiel,
 * les ingrédients, le matériel, les étapes, les conseils.
 * @param {import('../models/recipe.js').Recipe} recipe
 * @param {import('./editable-text.js').Editing} [editing]
 */
export function recipeHeading(recipe, editing) {
  const text = textRenderer('recipes', recipe, editing);
  const { preparation, cooking, rest } = recipe.times;
  const fact = (term, value) => el('div', {}, el('dt', {}, term), el('dd', {}, value));
  return [
    el('h1', {}, text('title')),
    el('p', { class: 'summary' }, text('summary')),
    el(
      'dl',
      { class: 'facts' },
      fact('Pour', text('servings')),
      fact('Difficulté', recipe.difficulty),
      fact('Préparation', text('times.preparation', formatMinutes)),
      fact('Cuisson', text('times.cooking', formatMinutes)),
      fact('Repos', text('times.rest', formatMinutes)),
      fact('Total', formatMinutes(preparation + cooking + rest)),
    ),
  ];
}

/** @param {boolean} [withAnchors] Repères que le schéma utilise pour montrer une étape */
export function recipeBody(recipe, editing, withAnchors = false) {
  const text = textRenderer('recipes', recipe, editing);
  return [
    el(
      'div',
      { class: 'supplies' },
      el(
        'section',
        {},
        el('h2', {}, 'Ingrédients'),
        el('ul', {}, recipe.ingredients.map(({ id }) => el('li', {}, text(`ingredients.${id}.name`), ' : ', text(`ingredients.${id}.quantity`)))),
      ),
      el('section', {}, el('h2', {}, 'Matériel'), el('ul', {}, recipe.equipment.map(({ id }) => el('li', {}, text(`equipment.${id}.text`))))),
    ),
    el('section', {}, el('h2', {}, 'Étapes'), el('ol', { class: 'steps' }, recipe.nodes.map((node) => step(recipe, node, text, withAnchors)))),
    recipe.tips.length > 0 &&
      el('section', {}, el('h2', {}, 'Conseils'), el('ul', {}, recipe.tips.map(({ id }) => el('li', {}, text(`tips.${id}.text`))))),
  ];
}

function step(recipe, node, text, withAnchors) {
  const numbers = stepNumbers(recipe);
  const outgoing = recipe.flows.filter(({ from }) => from === node.id);
  const label = () => text(`nodes.${node.id}.label`);
  const details = node.details && el('p', {}, text(`nodes.${node.id}.details`));
  const item = (...children) => el('li', { class: `step step--${node.type}`, ...(withAnchors && { 'data-node': node.id }) }, children);
  const targets = (id) => nextSteps(recipe, id).map((target) => describe(target, numbers)).join(' et ');

  switch (node.type) {
    case 'start':
      return item(el('h3', {}, 'Point de départ : ', label()));
    case 'end':
      return item(el('h3', {}, 'Résultat : ', label()));
    case 'task': {
      const ingredients = ingredientsOf(recipe, node);
      return item(
        el('h3', {}, `${numbers.get(node.id)}. `, label()),
        ingredients.length > 0 &&
          el('p', { class: 'muted' }, `Ingrédients : ${ingredients.map(({ name, quantity }) => `${name} (${quantity})`).join(', ')}`),
        details,
      );
    }
    case 'timer':
      return item(el('h3', {}, 'Attente : ', label(), ' (', text(`nodes.${node.id}.minutes`, formatMinutes), ')'), details);
    case 'decision':
      return item(
        el('h3', {}, 'Question : ', label()),
        details,
        el('ul', {}, outgoing.map(({ id, to }) => el('li', {}, text(`flows.${id}.label`), ` : ${targets(to)}`))),
      );
    case 'parallel':
      return item(
        el('h3', {}, outgoing.length > 1 ? 'En parallèle' : 'Fin du parallèle'),
        el('p', {}, outgoing.length > 1 ? `Menez de front : ${outgoing.map(({ to }) => targets(to)).join(' ; ')}.` : 'Continuez quand tout ce qui est mené de front est terminé.'),
      );
    default:
      // Une jonction n'apporte rien à qui lit le texte : les réponses disent déjà où aller.
      return null;
  }
}

function describe(node, numbers) {
  if (node.type === 'task') return `étape ${numbers.get(node.id)}`;
  return { timer: 'attente', decision: 'question', end: 'fin' }[node.type] + ` « ${node.label} »`;
}
