import { HashRouter } from '../../../../shared/controllers/hash-router/hash-router.js';
import { downloadJson, readJsonFile } from '../services/json-file.js';
import { focusDescription, renderApps } from '../views/apps-view.js';
import { renderComponents } from '../views/components-view.js';
import { renderDependencies } from '../views/dependencies-view.js';
import { renderHelp } from '../views/help-view.js';

/** Relie les adresses de l'administration au modèle et aux vues. */
export class AdminController {
  #page;
  /** Application dont la description est en cours de modification. */
  #editing;
  /** Résultat de la dernière action : { appId, text, failed }. */
  #notice;

  /**
   * @param {import('../models/registry-model.js').RegistryModel} model
   * @param {import('../models/app-data-model.js').AppDataModel} appData
   * @param {HTMLElement} screen Zone où les vues s'affichent
   */
  constructor(model, appData, screen) {
    this.model = model;
    this.appData = appData;
    this.screen = screen;
  }

  start() {
    new HashRouter(
      {
        applications: () => {
          this.#editing = undefined;
          this.#notice = undefined;
          this.showApps();
        },
        composants: () => this.showComponents(),
        dependances: (id) => this.showDependencies(id),
        aide: () => this.showHelp(),
      },
      'applications',
    ).start();
  }

  showApps() {
    this.#markCurrentPage('applications');
    renderApps(this.screen, {
      apps: this.model.apps.map((unit) => {
        const appId = appIdOf(unit);
        return {
          unit,
          appId,
          uses: this.model.dependenciesOf(unit.id),
          description: this.appData.descriptionOf(appId) ?? unit.description,
          isCustomized: this.appData.descriptionOf(appId) !== undefined,
          dataset: this.appData.datasetOf(appId),
          isEditing: this.#editing === appId,
          notice: this.#notice?.appId === appId ? this.#notice : undefined,
        };
      }),
      issues: this.model.issues,
      dataError: this.appData.state.error,
      actions: {
        edit: (appId) => this.#edit(appId),
        cancel: (appId) => this.#closeEditor(appId),
        save: (appId, text) => this.#saveDescription(appId, () => this.appData.saveDescription(appId, text), 'Description enregistrée.'),
        reset: (appId) => this.#saveDescription(appId, () => this.appData.resetDescription(appId), 'Description d’origine rétablie.'),
        backup: (appId) => this.#backup(appId),
        restore: (appId, file) => this.#restore(appId, file),
      },
    });
  }

  showHelp() {
    this.#markCurrentPage('aide');
    renderHelp(this.screen);
  }

  #edit(appId) {
    this.#editing = appId;
    this.#notice = undefined;
    this.showApps();
    focusDescription(this.screen, appId);
  }

  #closeEditor(appId) {
    this.#editing = undefined;
    this.showApps();
    focusDescription(this.screen, appId);
  }

  async #saveDescription(appId, action, success) {
    // En cas d'échec l'écran n'est pas redessiné : le texte saisi serait perdu.
    try {
      await action();
    } catch (error) {
      return error;
    }
    this.#notice = { appId, text: success };
    if (this.#page === 'applications') this.#closeEditor(appId);
    return undefined;
  }

  async #backup(appId) {
    await this.#run(appId, async () => {
      const dataset = await this.appData.exportDataset(appId);
      downloadJson(`${appId}-${dataset.exportedAt.slice(0, 10)}.json`, dataset);
      return 'Sauvegarde téléchargée.';
    });
  }

  async #restore(appId, file) {
    await this.#run(appId, async () => {
      const dataset = await readJsonFile(file);
      const question = `Remplacer les données actuelles de « ${appId} » par celles de « ${file.name} » ?`;
      if (!window.confirm(question)) return 'Restauration annulée, rien n’a changé.';
      await this.appData.importDataset(appId, dataset);
      return 'Données restaurées. Rechargez l’application si elle est déjà ouverte.';
    });
  }

  /** Exécute une action, puis affiche son résultat près de l'application concernée. */
  async #run(appId, action) {
    try {
      this.#notice = { appId, text: await action() };
    } catch (error) {
      this.#notice = { appId, text: error.message, failed: true };
    }
    // La personne a pu changer d'écran entre-temps.
    if (this.#page === 'applications') this.showApps();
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
    this.#page = page;
    for (const link of document.querySelectorAll('app-header a')) {
      if (link.hash === `#/${page}`) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }
}

/** Nom du dossier d'une application : il l'identifie dans les API. */
function appIdOf(unit) {
  return unit.id.replace(/^apps\//, '');
}
