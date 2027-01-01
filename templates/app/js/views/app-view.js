import { el, render } from '../../../../shared/views/dom/dom.js';

export function renderApp(screen, { count, onIncrement }) {
  render(
    screen,
    el('h1', {}, 'Application prête à développer'),
    el('p', {}, `Compteur d’exemple : ${count}`),
    el('button', { type: 'button', on: { click: onIncrement } }, 'Ajouter 1'),
  );
}
