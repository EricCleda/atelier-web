import { el, render } from '../../../../shared/views/dom/dom.js';

export function renderLoadError(screen, error) {
  render(
    screen,
    el('h1', {}, 'L’inventaire est introuvable'),
    el('p', {}, 'Lancez « npm start » à la racine du dépôt, ou « npm run registry » si vous utilisez un autre serveur.'),
    el('p', { class: 'error' }, error.message),
  );
}
