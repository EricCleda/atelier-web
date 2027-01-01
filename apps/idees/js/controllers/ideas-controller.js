import { renderIdeas } from '../views/ideas-view.js';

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
    this.list = root.querySelector('#idea-list');
  }

  start() {
    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.model.add(Object.fromEntries(new FormData(this.form)));
      this.form.reset();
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
      onStage: (id, stage) => this.model.setStage(id, stage),
      onRemove: (id) => this.model.remove(id),
    });
  }
}
