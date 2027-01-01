import { el, render } from '../../../../shared/views/dom/dom.js';
import { TYPE_LABELS, unitLink, unitList } from './unit-link.js';

/**
 * @param {HTMLElement} screen
 * @param {{search: (filter: {type: string, text: string}) => {unit: any, users: any[]}[]}} options
 */
export function renderComponents(screen, { search }) {
  const filter = { type: '', text: '' };
  const results = el('div', { 'aria-live': 'polite' });
  const refresh = () => render(results, resultsTable(search(filter)));
  const apply = (changes) => {
    Object.assign(filter, changes);
    refresh();
  };

  const { apps, ...componentTypes } = TYPE_LABELS;
  render(
    screen,
    el('h1', {}, 'Composants partagés'),
    el(
      'div',
      { class: 'filters' },
      el('search-field', {
        label: 'Rechercher un composant',
        on: { search: (event) => event.detail !== undefined && apply({ text: event.detail }) },
      }),
      el(
        'label',
        {},
        'Famille',
        el(
          'select',
          { on: { change: (event) => apply({ type: event.target.value }) } },
          el('option', { value: '' }, 'Toutes'),
          Object.entries(componentTypes).map(([value, label]) => el('option', { value }, label)),
        ),
      ),
    ),
    results,
  );
  refresh();
}

function resultsTable(rows) {
  if (rows.length === 0) return el('p', {}, 'Aucun composant ne correspond. Essayez un autre mot ou une autre famille.');
  return el(
    'div',
    { class: 'table-scroll' },
    el(
      'table',
      {},
      el('thead', {}, el('tr', {}, ['Composant', 'Famille', 'Rôle', 'Utilisé par'].map((title) => el('th', { scope: 'col' }, title)))),
      el(
        'tbody',
        {},
        rows.map(({ unit, users }) =>
          el(
            'tr',
            {},
            el('td', {}, unitLink(unit), el('div', { class: 'muted' }, `v${unit.version}`)),
            el('td', {}, TYPE_LABELS[unit.type]),
            el('td', {}, unit.description, el('div', {}, el('code', {}, unit.path))),
            el('td', {}, unitList(users, 'Personne pour l’instant')),
          ),
        ),
      ),
    ),
  );
}
