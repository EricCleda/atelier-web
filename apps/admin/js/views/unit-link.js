import { el } from '../../../../shared/views/dom/dom.js';

/** Noms affichés des familles de composants. */
export const TYPE_LABELS = {
  apps: 'Application',
  models: 'Modèle',
  views: 'Vue',
  controllers: 'Contrôleur',
  services: 'Service',
  styles: 'Style',
};

/** Lien vers les dépendances d'une unité, à la couleur de sa famille. */
export function unitLink(unit) {
  return el(
    'a',
    {
      class: `unit unit--${unit.type}`,
      href: `#/dependances/${encodeURIComponent(unit.id)}`,
      title: `${TYPE_LABELS[unit.type]} : ${unit.path}`,
    },
    unit.name,
  );
}

/** Liste de liens, ou un texte si elle est vide. */
export function unitList(units, emptyText) {
  return units.length > 0
    ? el('ul', { class: 'unit-list' }, units.map((unit) => el('li', {}, unitLink(unit))))
    : el('p', { class: 'muted' }, emptyText);
}
