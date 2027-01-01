import { el } from '../../../../shared/views/dom/dom.js';
import { TYPE_LABELS, unitLink } from './unit-link.js';

const SVG = 'http://www.w3.org/2000/svg';

/**
 * Carte à trois colonnes : ce qui utilise l'unité, l'unité, ce qu'elle utilise.
 * Les lignes ont toutes la même hauteur (voir --row dans admin.css), ce qui
 * permet de tracer les courbes sans mesurer la page.
 */
export function dependencyMap({ selected, users, uses }) {
  const rows = Math.max(users.length, uses.length, 1);
  return el(
    'div',
    { class: 'map', style: `--rows: ${rows}` },
    column('Utilisé par', users, 'Aucune autre unité'),
    curves(users, rows, 'in'),
    el(
      'div',
      { class: 'map__column map__column--selected' },
      el('h2', {}, TYPE_LABELS[selected.type]),
      el('div', { class: 'map__items' }, el('strong', { class: `unit unit--${selected.type}` }, selected.name)),
    ),
    curves(uses, rows, 'out'),
    column('Utilise', uses, 'Aucune autre unité'),
  );
}

function column(title, units, emptyText) {
  return el(
    'div',
    { class: 'map__column' },
    el('h2', {}, title),
    el('div', { class: 'map__items' }, units.length > 0 ? units.map(unitLink) : el('span', { class: 'muted' }, emptyText)),
  );
}

/** Courbes entre la colonne centrale et une colonne de « units.length » lignes, centrée. */
function curves(units, rows, direction) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 100 ${rows}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'map__curves');
  svg.setAttribute('aria-hidden', 'true');
  const middle = rows / 2;
  units.forEach((unit, index) => {
    const y = (rows - units.length) / 2 + index + 0.5;
    const [start, end] = direction === 'in' ? [y, middle] : [middle, y];
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', `M0 ${start} C50 ${start} 50 ${end} 100 ${end}`);
    path.setAttribute('class', `curve curve--${unit.type}`);
    svg.append(path);
  });
  return svg;
}
