import { Observable } from '../../../../shared/models/observable/observable.js';

/**
 * Ce que l'administration enregistre : descriptions et jeux de données.
 * @typedef {{id: string, collections: {name: string, count: number|null}[]}} DatasetSummary
 * @extends {Observable<{descriptions: Record<string, string>, datasets: DatasetSummary[], error?: Error}>}
 */
export class AppDataModel extends Observable {
  #api;

  /** @param {import('../../../../shared/services/api/api.js').Api} api */
  constructor(api) {
    super({ descriptions: {}, datasets: [], error: undefined });
    this.#api = api;
  }

  /** N'échoue jamais : sans serveur local, l'inventaire doit rester consultable. */
  async load() {
    try {
      const [descriptions, datasets] = await Promise.all([this.#api.call('listDescriptions'), this.#api.call('listDatasets')]);
      this.update({ descriptions: Object.fromEntries(descriptions.map(({ id, text }) => [id, text])), datasets, error: undefined });
    } catch (error) {
      this.update({ error });
    }
  }

  /** @returns {string|undefined} undefined si la description de app.json n'a pas été modifiée */
  descriptionOf(appId) {
    return Object.hasOwn(this.state.descriptions, appId) ? this.state.descriptions[appId] : undefined;
  }

  datasetOf(appId) {
    return this.state.datasets.find(({ id }) => id === appId);
  }

  async saveDescription(appId, text) {
    await this.#api.call('saveDescription', { params: { id: appId }, body: { text: text.trim() } });
    await this.load();
  }

  async resetDescription(appId) {
    await this.#api.call('resetDescription', { params: { id: appId } });
    await this.load();
  }

  exportDataset(appId) {
    return this.#api.call('exportDataset', { params: { id: appId } });
  }

  async importDataset(appId, dataset) {
    await this.#api.call('importDataset', { params: { id: appId }, body: dataset });
    await this.load();
  }
}
