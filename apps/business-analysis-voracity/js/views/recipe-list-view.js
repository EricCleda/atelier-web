import { el, render } from '../../../../shared/views/dom/dom.js';
import { formatMinutes } from '../models/recipe.js';

/** @param {{search: (text: string) => import('../models/recipe.js').Recipe[]}} options */
export function renderRecipeList(screen, { search }) {
  const results = el('div', { 'aria-live': 'polite' });
  const refresh = (text) => render(results, recipeList(search(text)));
  render(
    screen,
    el('h1', {}, 'Recettes'),
    el('p', {}, 'Chaque recette se lit comme un schéma BPMN et comme un texte. Première visite ? Commencez par la ', el('a', { href: '#/annexes' }, 'légende'), '.'),
    el('search-field', { label: 'Rechercher une recette ou un ingrédient', on: { search: (event) => event.detail !== undefined && refresh(event.detail) } }),
    results,
  );
  refresh('');
}

/** La difficulté et les durées ne figurent que si la recette d'origine les donne. */
function describeFacts({ servings, difficulty, times }) {
  const facts = [servings];
  if (difficulty) facts.push(`Difficulté ${difficulty}`);
  if (times) facts.push(`${formatMinutes(times.preparation + times.cooking + times.rest)} au total`);
  return `${facts.join('. ')}.`;
}

function recipeList(recipes) {
  if (recipes.length === 0) return el('p', {}, 'Aucune recette ne correspond.');
  return el(
    'ul',
    { class: 'recipe-list' },
    recipes.map(({ id, title, summary, ...facts }) =>
      el(
        'li',
        {},
        el('h2', {}, el('a', { href: `#/recette/${encodeURIComponent(id)}` }, title)),
        el('p', {}, summary),
        el('p', { class: 'muted' }, describeFacts(facts)),
      ),
    ),
  );
}
