import { el, render } from '../../../../shared/views/dom/dom.js';

const backLink = () => el('p', {}, el('a', { href: '#/recettes' }, 'Retour aux recettes'));

export function renderMissingRecipe(screen) {
  render(screen, el('h1', {}, 'Recette introuvable'), backLink());
}

/** Une recette restaurée ou modifiée à la main peut ne pas respecter les conventions. */
export function renderInvalidRecipe(screen, recipe, issues) {
  render(
    screen,
    el('h1', {}, recipe.title),
    el('p', { class: 'error' }, 'Cette recette ne peut pas être dessinée :'),
    el('ul', {}, issues.map((issue) => el('li', {}, issue))),
    backLink(),
  );
}
