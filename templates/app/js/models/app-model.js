import { Observable } from '../../../../shared/models/observable/observable.js';

/** Données et règles métier. L'état ne change qu'après la réponse de l'API. */
export class AppModel extends Observable {
  #api;

  /** @param {import('../../../../shared/services/api/api.js').Api} api */
  constructor(api) {
    super({ items: [] });
    this.#api = api;
  }

  async load() {
    this.update({ items: await this.#api.call('listItems') });
  }

  async add({ title }) {
    const item = await this.#api.call('createItem', { body: { title: title.trim() } });
    this.update({ items: [...this.state.items, item] });
  }
}
