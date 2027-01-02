import { el, render } from '../../../../shared/views/dom/dom.js';

export function renderLoadError(screen, error) {
  render(
    screen,
    el('h1', {}, 'Les recettes sont inaccessibles'),
    el('p', {}, 'Lancez « npm start » à la racine du dépôt, puis rechargez la page.'),
    el('p', { class: 'error' }, error.message),
  );
}
