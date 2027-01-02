import { Observable } from '../../../../shared/models/observable/observable.js';
import { setText } from './texts.js';

const OPERATIONS = {
  recipes: { read: 'getRecipe', save: 'saveRecipe' },
  annexes: { read: 'getAnnex', save: 'saveAnnex' },
};

/**
 * Recueil : recettes, annexes communes et état de l'envoi sur GitHub.
 * @typedef {{branch?: string, pending?: boolean, error?: Error}} Publication
 * @extends {Observable<{recipes: import('./recipe.js').Recipe[], annexes: any[], publication: Publication}>}
 */
export class CookbookModel extends Observable {
  #api;

  /** @param {import('../../../../shared/services/api/api.js').Api} api */
  constructor(api) {
    super({ recipes: [], annexes: [], publication: {} });
    this.#api = api;
  }

  async load() {
    const [recipes, annexes] = await Promise.all([this.#api.call('listRecipes'), this.#api.call('listAnnexes')]);
    this.update({ recipes, annexes: annexes.toSorted((a, b) => a.order - b.order) });
    await this.#refreshPublication();
  }

  /** Recettes dont le titre, le résumé ou un ingrédient contient le texte, par ordre alphabétique. */
  search(text) {
    const query = normalize(text);
    return this.state.recipes
      .filter(({ title, summary, ingredients }) =>
        normalize([title, summary, ...ingredients.map(({ name }) => name)].join(' ')).includes(query),
      )
      .toSorted((a, b) => a.title.localeCompare(b.title, 'fr'));
  }

  /**
   * Modifie un seul texte. L'élément est relu juste avant : s'il a changé entre-temps
   * (git pull, autre fenêtre), une page ancienne ne doit pas remplacer le reste.
   * @param {'recipes'|'annexes'} collection
   */
  async editText(collection, id, path, value) {
    const { read, save } = OPERATIONS[collection];
    const fresh = await this.#api.call(read, { params: { id } });
    const { id: _, ...body } = setText(fresh, path, value);
    const saved = await this.#api.call(save, { params: { id }, body });
    this.update({ [collection]: this.state[collection].map((item) => (item.id === id ? saved : item)) });
    await this.#refreshPublication();
  }

  async publish() {
    this.update({ publication: await this.#api.call('publish', { body: {} }) });
  }

  /** N'échoue jamais : sans Git, le recueil reste utilisable. */
  async #refreshPublication() {
    const publication = await this.#api.call('getPublication').catch((error) => ({ error }));
    this.update({ publication });
  }
}

/** Minuscules et sans accents, pour comparer des textes. */
function normalize(text) {
  return text.replaceAll('œ', 'oe').replaceAll('Œ', 'oe').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}
