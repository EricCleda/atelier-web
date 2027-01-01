import { el, render } from '../../../../shared/views/dom/dom.js';
import { dependencyMap } from './dependency-map.js';
import { TYPE_LABELS, unitLink, unitList } from './unit-link.js';

const GROUP_TITLES = {
  'app-app': 'Entre applications',
  'app-component': 'Des applications vers les composants',
  'component-component': 'Entre composants',
};
const VIA_LABELS = { code: 'code', style: 'feuille de style', link: 'lien de navigation', declared: 'déclarée' };

export function renderDependencies(screen, { units, selected, users, uses, impact, groups, onSelect }) {
  render(
    screen,
    el('h1', {}, 'Dépendances'),
    el(
      'label',
      { class: 'unit-picker' },
      'Application ou composant à examiner',
      el(
        'select',
        { on: { change: (event) => onSelect(event.target.value) } },
        units.map((unit) =>
          el('option', { value: unit.id, selected: unit.id === selected.id }, `${unit.name} (${TYPE_LABELS[unit.type].toLowerCase()})`),
        ),
      ),
    ),
    dependencyMap({ selected, users, uses }),
    el(
      'section',
      { class: 'impact' },
      el('h2', {}, `Si vous modifiez ${selected.name}`),
      impact.length > 0 && el('p', {}, 'À vérifier ensuite, y compris les effets indirects :'),
      unitList(impact, 'Rien d’autre n’est touché.'),
    ),
    el('h2', {}, 'Toutes les relations'),
    groups.map(relationGroup),
  );
}

function relationGroup({ key, relations }) {
  return el(
    'details',
    { class: 'relations', open: true },
    el('summary', {}, `${GROUP_TITLES[key]} (${relations.length})`),
    relations.length === 0
      ? el('p', { class: 'muted' }, 'Aucune relation.')
      : el(
          'table',
          {},
          el('thead', {}, el('tr', {}, ['Source', 'Dépend de', 'Nature'].map((title) => el('th', { scope: 'col' }, title)))),
          el(
            'tbody',
            {},
            relations.map(({ from, to, via }) =>
              el('tr', {}, el('td', {}, unitLink(from)), el('td', {}, unitLink(to)), el('td', {}, VIA_LABELS[via])),
            ),
          ),
        ),
  );
}
