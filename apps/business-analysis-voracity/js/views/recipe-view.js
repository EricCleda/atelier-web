import { el, render } from '../../../../shared/views/dom/dom.js';
import { annexSection } from './annexes-view.js';
import { diagramPages, diagramView } from './diagram-view.js';
import { recipeBody, recipeHeading } from './recipe-text-view.js';

/** Annexes jointes au PDF, pour qu'il se lise sans l'application. */
const PRINTED_ANNEXES = ['legende', 'postes'];

/** Écran d'une recette : l'essentiel, le schéma, puis le texte. */
export function renderRecipe(screen, { recipe, laneNames, editing, actions }) {
  const button = (label, action, secondary = true) =>
    el('button', { type: 'button', class: secondary && 'secondary', on: { click: action } }, label);
  const scroller = el('div', { class: 'diagram-scroll' });
  const previousScroll = screen.querySelector('.diagram-scroll')?.scrollLeft ?? 0;
  render(
    scroller,
    diagramView(recipe, {
      laneNames,
      editing,
      onSelect: (nodeId) => showStep(screen, nodeId),
      onSupplies: (path) => focusText(screen, recipe.id, path),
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
      el('section', {}, el('h2', {}, 'Schéma'), scroller, el('p', {}, el('a', { href: '#/annexes' }, 'Légende et annexes'))),
      recipeBody(recipe, editing, true),
    ),
  );
  scroller.scrollLeft = previousScroll;
}

/** Prépare la version imprimée : texte, schéma sur une ou plusieurs pages, légende. */
export function renderPrint(container, { recipe, laneNames, annexes }) {
  const pages = diagramPages(recipe, laneNames);
  render(
    container,
    el('article', { class: 'recipe' }, recipeHeading(recipe), recipeBody(recipe)),
    pages.map((page, index) =>
      el(
        'section',
        { class: 'sheet--diagram' },
        el('h2', {}, `${recipe.title} : schéma${pages.length > 1 ? ` (${index + 1} sur ${pages.length})` : ''}`),
        page,
      ),
    ),
    el('div', { class: 'sheet--annexes' }, annexes.filter(({ id }) => PRINTED_ANNEXES.includes(id)).map((annex) => annexSection(annex))),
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
