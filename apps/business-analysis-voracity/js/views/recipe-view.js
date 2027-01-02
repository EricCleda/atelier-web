import { el, render } from '../../../../shared/views/dom/dom.js';
import { diagramKey } from './annexes-view.js';
import { diagramView } from './diagram-view.js';
import { recipeBody, recipeHeading } from './recipe-text-view.js';

/** Écran d'une recette : l'essentiel, le schéma, puis le texte. */
export function renderRecipe(screen, { recipe, legend, editing, actions }) {
  const button = (label, action, secondary = true) =>
    el('button', { type: 'button', class: secondary && 'secondary', on: { click: action } }, label);
  const scroller = el('div', { class: 'diagram-scroll' });
  const previousScroll = screen.querySelector('.diagram-scroll')?.scrollLeft ?? 0;
  render(
    scroller,
    diagramView(recipe, {
      editing,
      onSelect: (nodeId) => showStep(screen, nodeId),
    }),
  );
  render(
    screen,
    el(
      'article',
      { class: 'recipe' },
      recipeHeading(recipe, editing),
      el(
        'div',
        { class: 'toolbar' },
        button('Exporter en PDF', actions.print, false),
        button('Exporter en BPMN 2.0', actions.exportStandard),
        button('Exporter pour Camunda', actions.exportCamunda),
        button(editing ? 'Terminer les modifications' : 'Modifier les textes', actions.toggleEditing),
      ),
      editing && el('p', { class: 'muted' }, 'Cliquez sur un texte du schéma ou de la page pour le modifier. Un cadre plein signale un texte déjà modifié.'),
      el('section', {}, el('h2', {}, 'Schéma'), scroller, legend && diagramKey(legend), el('p', {}, el('a', { href: '#/annexes' }, 'Toute la légende et les annexes'))),
      recipeBody(recipe, editing, true),
    ),
  );
  scroller.scrollLeft = previousScroll;
}

/** Prépare la version imprimée : une page pour le schéma, complet à lui seul, puis le texte. */
export function renderPrint(container, { recipe, legend }) {
  render(
    container,
    el(
      'section',
      { class: 'sheet--diagram' },
      el('div', {}, el('h1', {}, recipe.title), el('p', { class: 'muted' }, recipe.servings)),
      diagramView(recipe),
      el(
        'div',
        { class: 'sheet__footer' },
        legend && el('div', {}, el('h2', {}, 'Couleurs et symboles'), diagramKey(legend)),
        recipe.tips.length > 0 && el('div', {}, el('h2', {}, 'À savoir'), el('ul', { class: 'tips' }, recipe.tips.map(({ text }) => el('li', {}, text)))),
      ),
    ),
    el('article', { class: 'recipe' }, recipeHeading(recipe), recipeBody(recipe)),
  );
}

/** Place le curseur sur un texte modifiable. */
export function focusText(screen, itemId, path) {
  screen.querySelector(`[data-path="${CSS.escape(`${itemId}/${path}`)}"]`)?.focus();
}

function showStep(screen, nodeId) {
  const step = screen.querySelector(`[data-node="${CSS.escape(nodeId)}"]`);
  screen.querySelector('.is-highlighted')?.classList.remove('is-highlighted');
  step?.classList.add('is-highlighted');
  step?.scrollIntoView({ block: 'center' });
}
