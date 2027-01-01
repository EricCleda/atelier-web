import { renderError, renderIdeas } from '../views/ideas-view.js';

/** Traduit les actions de l'utilisateur en appels au modèle. */
export class IdeasController {
  /**
   * @param {import('../models/ideas-model.js').IdeasModel} model
   * @param {ParentNode} root
   */
  constructor(model, root) {
    this.model = model;
    this.form = root.querySelector('#idea-form');
    this.search = root.querySelector('search-field');
    this.error = root.querySelector('#idea-error');
    this.list = root.querySelector('#idea-list');
  }

  start() {
    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.#addIdea();
    });
    this.search.addEventListener('search', (event) => {
      // Certains navigateurs émettent aussi leur propre événement « search », sans detail.
      if (event.detail !== undefined) this.model.search(event.detail);
    });
    this.model.subscribe(() => this.render());
    this.render();
  }

  render() {
    renderIdeas(this.list, {
      ideas: this.model.visibleIdeas,
      hasIdeas: this.model.state.ideas.length > 0,
      onStage: (id, stage) => this.#run(() => this.model.setStage(id, stage)),
      onRemove: (id) => this.#run(() => this.model.remove(id)),
    });
  }

  async #addIdea() {
    const button = this.form.querySelector('button');
    button.disabled = true; // un double clic créerait deux idées
    const saved = await this.#run(() => this.model.add(Object.fromEntries(new FormData(this.form))));
    button.disabled = false;
    if (saved) this.form.reset();
  }

  /** Exécute une action et affiche son erreur éventuelle. Renvoie vrai si elle réussit. */
  async #run(action) {
    try {
      await action();
      renderError(this.error);
      return true;
    } catch (error) {
      renderError(this.error, error);
      this.render(); // remet à l'écran la dernière valeur enregistrée
      return false;
    }
  }
}
