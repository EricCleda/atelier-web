import { el, render } from '../../../../shared/views/dom/dom.js';

export function renderApp(screen, { items, error, onAdd }) {
  const submit = (event) => {
    event.preventDefault();
    onAdd(Object.fromEntries(new FormData(event.target)));
  };
  render(
    screen,
    el('h1', {}, 'Application prête à développer'),
    el(
      'form',
      { on: { submit } },
      el('label', {}, 'Élément d’exemple ', el('input', { name: 'title', required: true, maxlength: 80 })),
      el('button', {}, 'Ajouter'),
    ),
    error && el('p', { class: 'error', role: 'alert' }, error.message),
    el('ul', {}, items.map((item) => el('li', {}, item.title))),
  );
}

export function renderError(screen, error) {
  render(screen, el('h1', {}, 'Les données sont inaccessibles'), el('p', { class: 'error' }, error.message));
}
