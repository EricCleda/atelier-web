import { el, render } from '../../../../shared/views/dom/dom.js';
import { unitLink, unitList } from './unit-link.js';

export function renderApps(screen, { apps, issues }) {
  render(
    screen,
    el('h1', {}, 'Applications'),
    issues.length > 0 && issuesBlock(issues),
    el('ul', { class: 'app-list' }, apps.map(appRow)),
    el('p', { class: 'muted' }, 'Pour en ajouter une : ', el('code', {}, 'npm run new -- app identifiant "Nom"')),
  );
}

function appRow({ unit, uses }) {
  return el(
    'li',
    { class: 'app-row' },
    el(
      'div',
      {},
      el('h2', {}, unit.name),
      el('p', {}, unit.description),
      el('p', { class: 'muted' }, `Version ${unit.version}${unit.status ? `, ${unit.status}` : ''}`),
      el('a', { class: 'open-link', href: `../../${unit.path}/` }, `Ouvrir ${unit.name}`),
    ),
    el('div', {}, el('h3', {}, unitLink({ ...unit, name: 'Ce qu’elle utilise' })), unitList(uses, 'Aucune dépendance.')),
  );
}

function issuesBlock(issues) {
  return el(
    'section',
    { class: 'issues' },
    el('h2', {}, `${issues.length} anomalie${issues.length > 1 ? 's' : ''} à corriger`),
    el('ul', {}, issues.map(({ unit, message }) => el('li', {}, `${unit} : ${message}`))),
  );
}
