import { el } from '../../../../shared/views/dom/dom.js';
import { findEdit, getText } from '../models/texts.js';

/**
 * @typedef {object} Editing Absent quand les textes sont en lecture seule
 * @property {(collection: 'recipes'|'annexes', id: string, path: string) => void} onEdit
 */

/**
 * Crée la fonction qui affiche les textes d'une recette ou d'une annexe : du texte
 * simple en lecture, un bouton en modification.
 * @param {'recipes'|'annexes'} collection
 * @param {{id: string}} item
 * @param {Editing} [editing]
 * @returns {(path: string, format?: (value: any) => string) => string|HTMLElement}
 */
export function textRenderer(collection, item, editing) {
  return (path, format = String) => {
    const text = format(getText(item, path));
    if (!editing) return text;
    return el(
      'button',
      {
        type: 'button',
        class: `editable${findEdit(item, path) ? ' is-edited' : ''}`,
        'data-path': `${item.id}/${path}`,
        title: 'Modifier ce texte',
        on: { click: () => editing.onEdit(collection, item.id, path) },
      },
      text,
    );
  };
}
