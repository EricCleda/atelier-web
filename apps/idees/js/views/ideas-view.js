import { el, render } from '../../../../shared/views/dom/dom.js';
import { STAGES } from '../models/ideas-model.js';

export function renderIdeas(container, { ideas, hasIdeas, onStage, onRemove }) {
  if (ideas.length === 0) {
    render(
      container,
      el('p', {}, hasIdeas ? 'Aucune idée ne correspond à cette recherche.' : 'Ajoutez votre première idée avec le formulaire.'),
    );
    return;
  }
  render(
    container,
    el('ul', { class: 'idea-list' }, ideas.map((idea) => ideaRow(idea, { onStage, onRemove }))),
  );
}

/** @param {Error} [error] Absente, le message précédent est effacé */
export function renderError(container, error) {
  render(container, error?.message);
}

function ideaRow(idea, { onStage, onRemove }) {
  return el(
    'li',
    { class: 'idea' },
    el('div', {}, el('h2', {}, idea.title), idea.note && el('p', {}, idea.note)),
    el(
      'select',
      { 'aria-label': `Avancement de ${idea.title}`, on: { change: (event) => onStage(idea.id, event.target.value) } },
      STAGES.map((stage) => el('option', { selected: stage === idea.stage }, stage)),
    ),
    el(
      'button',
      { type: 'button', class: 'secondary', 'aria-label': `Supprimer ${idea.title}`, on: { click: () => onRemove(idea.id) } },
      'Supprimer',
    ),
  );
}
