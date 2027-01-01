import { HashRouter } from '../../../../shared/controllers/hash-router/hash-router.js';
import { renderApps } from '../views/apps-view.js';
import { renderComponents } from '../views/components-view.js';
import { renderDependencies } from '../views/dependencies-view.js';

/** Relie les adresses de l'administration au modèle et aux vues. */
export class AdminController {
  /**
   * @param {import('../models/registry-model.js').RegistryModel} model
   * @param {HTMLElement} screen Zone où les vues s'affichent
   */
  constructor(model, screen) {
    this.model = model;
    this.screen = screen;
  }

  start() {
    new HashRouter(
      {
        applications: () => this.showApps(),
        composants: () => this.showComponents(),
        dependances: (id) => this.showDependencies(id),
      },
      'applications',
    ).start();
  }

  showApps() {
    this.#markCurrentPage('applications');
    renderApps(this.screen, {
      apps: this.model.apps.map((unit) => ({ unit, uses: this.model.dependenciesOf(unit.id) })),
      issues: this.model.issues,
    });
  }

  showComponents() {
    this.#markCurrentPage('composants');
    renderComponents(this.screen, {
      search: (filter) =>
        this.model.components(filter).map((unit) => ({ unit, users: this.model.dependentsOf(unit.id) })),
    });
  }

  /** @param {string} [id] Unité à détailler ; la première application par défaut */
  showDependencies(id) {
    this.#markCurrentPage('dependances');
    const selected = this.model.find(id) ?? this.model.units[0];
    renderDependencies(this.screen, {
      units: this.model.units,
      selected,
      users: this.model.dependentsOf(selected.id),
      uses: this.model.dependenciesOf(selected.id),
      impact: this.model.impactOf(selected.id),
      groups: this.model.relationsByKind(),
      onSelect: (unitId) => {
        window.location.hash = `#/dependances/${encodeURIComponent(unitId)}`;
      },
    });
  }

  #markCurrentPage(page) {
    for (const link of document.querySelectorAll('app-header a')) {
      if (link.hash === `#/${page}`) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }
}
