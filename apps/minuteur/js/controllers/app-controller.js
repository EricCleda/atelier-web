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

  render() {
    renderApp(this.screen, {
      count: this.model.state.count,
      onIncrement: () => this.model.increment(),
    });
  }
}
