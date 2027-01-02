import { el, render } from '../../../../shared/views/dom/dom.js';
import { textRenderer } from './editable-text.js';
import { symbolIcon } from './symbols.js';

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

function annexSection(annex, editing) {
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
        el('dt', {}, entry.symbol && symbolIcon(entry.symbol), text(`entries.${entry.id}.term`)),
        el('dd', {}, text(`entries.${entry.id}.text`)),
      ]),
    ),
  );
}

/** Légende courte à placer sous un schéma : les couleurs, puis les losanges expliqués. */
export function diagramKey(legend) {
  const isGateway = ({ symbol }) => ['decision', 'parallel'].includes(symbol);
  const isActivity = ({ symbol }) => !isGateway({ symbol }) && !['start', 'end', 'supply'].includes(symbol);
  return el(
    'div',
    { class: 'key' },
    el('ul', {}, legend.entries.filter(isActivity).map(({ symbol, term }) => el('li', {}, symbolIcon(symbol), term))),
    el('ul', {}, legend.entries.filter(isGateway).map(({ symbol, term, text }) => el('li', {}, symbolIcon(symbol), `${term} : ${text}`))),
  );
}
