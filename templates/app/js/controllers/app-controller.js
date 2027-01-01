import { renderApp } from '../views/app-view.js';

/** Traduit les actions de l'utilisateur en appels au modèle. */
export class AppController {
  constructor(model, screen) {
    this.model = model;
    this.screen = screen;
  }

  start() {
    this.model.subscribe(() => this.render());
    this.render();
  }

  /** @param {Error} [error] Dernière action refusée */
  render(error) {
    renderApp(this.screen, {
      items: this.model.state.items,
      error,
      onAdd: (values) => this.model.add(values).catch((failure) => this.render(failure)),
    });
  }
}
