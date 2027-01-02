import { el, render, svg } from '../../../../shared/views/dom/dom.js';
import { textRenderer } from './editable-text.js';
import { symbol } from './symbols.js';

/** Écran des annexes, communes à toutes les recettes. */
export function renderAnnexes(screen, { annexes, editing, onToggleEditing }) {
  render(
    screen,
    el('h1', {}, 'Légende et annexes'),
    el('p', {}, 'Ces repères valent pour toutes les recettes du recueil.'),
    el(
      'div',
      { class: 'toolbar' },
      el('button', { type: 'button', class: 'secondary', on: { click: onToggleEditing } }, editing ? 'Terminer les modifications' : 'Modifier les textes'),
    ),
    annexes.map((annex) => annexSection(annex, editing)),
  );
}

export function annexSection(annex, editing) {
  const text = textRenderer('annexes', annex, editing);
  return el(
    'section',
    { class: 'annex' },
    el('h2', {}, text('title')),
    el('p', {}, text('intro')),
    el(
      'dl',
      {},
      annex.entries.flatMap((entry) => [
        el('dt', {}, entry.symbol && icon(entry.symbol), text(`entries.${entry.id}.term`)),
        el('dd', {}, text(`entries.${entry.id}.text`)),
      ]),
    ),
  );
}

function icon(type) {
  const width = { task: 64, supply: 30 }[type] ?? 40;
  return svg('svg', { class: 'diagram', width: 68, height: 44, 'aria-hidden': 'true' }, symbol(type, { x: 34 - width / 2, y: 2, width, height: 40 }));
}
