import { Observable } from '../../../../shared/models/observable/observable.js';

/** Mêmes valeurs que dans openapi.json ; un test vérifie qu'elles concordent. */
export const STAGES = ['À étudier', 'En cours', 'Réalisée'];

/**
 * L'état ne change qu'après la réponse de l'API : l'écran montre toujours ce qui
 * est réellement enregistré.
 * @typedef {{id: string, title: string, note: string, stage: string}} Idea
 * @extends {Observable<{ideas: Idea[], query: string}>}
 */
export class IdeasModel extends Observable {
  #api;

  /** @param {import('../../../../shared/services/api/api.js').Api} api */
  constructor(api) {
    super({ ideas: [], query: '' });
    this.#api = api;
  }

  /** Idées correspondant à la recherche. */
  get visibleIdeas() {
    const query = this.state.query.toLowerCase();
    return this.state.ideas.filter(({ title, note }) => `${title} ${note}`.toLowerCase().includes(query));
  }

  /** Lit les idées enregistrées, la plus récente en premier. */
  async load() {
    this.update({ ideas: (await this.#api.call('listIdeas')).toReversed() });
  }

  async add({ title, note = '' }) {
    if (!title.trim()) return;
    const body = { title: title.trim(), note: note.trim(), stage: STAGES[0] };
    const idea = await this.#api.call('createIdea', { body });
    this.update({ ideas: [idea, ...this.state.ideas] });
  }

  async setStage(id, stage) {
    if (!STAGES.includes(stage)) return;
    const updated = await this.#api.call('updateIdea', { params: { id }, body: { stage } });
    this.update({ ideas: this.state.ideas.map((idea) => (idea.id === id ? updated : idea)) });
  }

  async remove(id) {
    await this.#api.call('deleteIdea', { params: { id } });
    this.update({ ideas: this.state.ideas.filter((idea) => idea.id !== id) });
  }

  search(query) {
    this.update({ query });
  }
}
