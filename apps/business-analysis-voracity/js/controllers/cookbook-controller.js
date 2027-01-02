import { HashRouter } from '../../../../shared/controllers/hash-router/hash-router.js';
import { downloadText } from '../../../../shared/services/download/download.js';
import { findRecipeIssues, LANES_ANNEX, laneNames } from '../models/recipe.js';
import { findEdit, getText } from '../models/texts.js';
import { exportBpmn } from '../services/bpmn-export.js';
import { renderAnnexes } from '../views/annexes-view.js';
import { renderPublication } from '../views/publication-view.js';
import { renderInvalidRecipe, renderMissingRecipe } from '../views/recipe-issue-view.js';
import { renderRecipeList } from '../views/recipe-list-view.js';
import { focusText, renderPrint, renderRecipe } from '../views/recipe-view.js';
import { openTextDialog } from '../views/text-dialog.js';

/** Relie les adresses et les actions au modèle et aux vues. */
export class CookbookController {
  #show = () => {};
  #isEditing = false;
  #isSending = false;
  #sendFailure;

  /**
   * @param {import('../models/cookbook-model.js').CookbookModel} model
   * @param {Document} page
   */
  constructor(model, page) {
    this.model = model;
    this.page = page;
    this.screen = page.querySelector('#screen');
    this.print = page.querySelector('#print');
    this.appTitle = page.title;
  }

  start() {
    const open = (show) => (id) => {
      this.#isEditing = false;
      this.#show = () => show(id);
      this.print.replaceChildren();
      this.page.title = this.appTitle;
      this.#show();
      window.scrollTo(0, 0);
    };
    new HashRouter(
      {
        recettes: open(() => this.showList()),
        recette: open((id) => this.showRecipe(id)),
        annexes: open(() => this.showAnnexes()),
      },
      'recettes',
    ).start();
    this.model.subscribe(() => this.#renderPublication());
    this.#renderPublication();
  }

  showList() {
    this.#markCurrentPage('recettes');
    renderRecipeList(this.screen, { search: (text) => this.model.search(text) });
  }

  showAnnexes() {
    this.#markCurrentPage('annexes');
    renderAnnexes(this.screen, { annexes: this.model.state.annexes, editing: this.#editing(), onToggleEditing: () => this.#toggleEditing() });
  }

  showRecipe(id) {
    this.#markCurrentPage('recettes');
    const recipe = this.model.state.recipes.find((candidate) => candidate.id === id);
    if (!recipe) return renderMissingRecipe(this.screen);
    const issues = findRecipeIssues(recipe);
    if (issues.length > 0) return renderInvalidRecipe(this.screen, recipe, issues);

    const { annexes } = this.model.state;
    const names = laneNames(annexes);
    const download = (variant, suffix) => downloadText(`${recipe.id}${suffix}.bpmn`, exportBpmn(recipe, names, variant), 'application/xml');
    renderRecipe(this.screen, {
      recipe,
      laneNames: names,
      editing: this.#editing(),
      actions: {
        print: () => window.print(),
        exportStandard: () => download('standard', ''),
        exportCamunda: () => download('camunda', '-camunda'),
        toggleEditing: () => this.#toggleEditing(),
      },
    });
    // Toujours prête, pour que la commande Imprimer du navigateur donne le même résultat.
    renderPrint(this.print, { recipe, laneNames: names, annexes });
    this.page.title = recipe.title; // le navigateur en fait le nom du PDF
  }

  #editing() {
    return this.#isEditing ? { onEdit: (collection, id, path) => this.#edit(collection, id, path) } : undefined;
  }

  #toggleEditing() {
    this.#isEditing = !this.#isEditing;
    this.#show();
  }

  #edit(collection, id, path) {
    const item = this.model.state[collection].find((candidate) => candidate.id === id);
    openTextDialog({
      value: getText(item, path),
      original: findEdit(item, path)?.original,
      note: id === LANES_ANNEX && path.endsWith('.term') ? 'Ce nom de couloir est commun à toutes les recettes.' : undefined,
      onSave: async (value) => {
        await this.model.editText(collection, id, path, value);
        this.#show();
      },
      onClose: () => focusText(this.screen, id, path),
    });
  }

  #renderPublication() {
    renderPublication(this.page.querySelector('#publication'), {
      publication: this.model.state.publication,
      failure: this.#sendFailure,
      isSending: this.#isSending,
      onPublish: () => this.#publish(),
    });
  }

  async #publish() {
    const { branch } = this.model.state.publication;
    const question =
      `Envoyer les recettes et les annexes sur GitHub, branche « ${branch} » ?\n\n` +
      'Si le dépôt est public, tout le monde pourra les lire. Les autres commits de cette branche qui ne sont pas encore sur GitHub partiront aussi.';
    if (!window.confirm(question)) return;
    this.#isSending = true;
    this.#sendFailure = undefined;
    this.#renderPublication();
    try {
      await this.model.publish();
    } catch (error) {
      this.#sendFailure = error;
    }
    this.#isSending = false;
    this.#renderPublication();
  }

  #markCurrentPage(route) {
    for (const link of this.page.querySelectorAll('app-header a')) {
      if (link.hash === `#/${route}`) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }
}
