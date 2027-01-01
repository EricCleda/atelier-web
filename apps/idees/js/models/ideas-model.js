import { Observable } from '../../../../shared/models/observable/observable.js';

export const STAGES = ['À étudier', 'En cours', 'Réalisée'];

/**
 * @typedef {{id: string, title: string, note: string, stage: string}} Idea
 * @extends {Observable<{ideas: Idea[], query: string}>}
 */
export class IdeasModel extends Observable {
  #storage;

  /** @param {{load: Function, save: Function}} storage */
  constructor(storage) {
    super({ ideas: storage.load('ideas', []), query: '' });
    this.#storage = storage;
  }

  /** Idées correspondant à la recherche. */
  get visibleIdeas() {
    const query = this.state.query.toLowerCase();
    return this.state.ideas.filter(({ title, note }) => `${title} ${note}`.toLowerCase().includes(query));
  }

  add({ title, note = '' }) {
    if (!title.trim()) return;
    const idea = { id: crypto.randomUUID(), title: title.trim(), note: note.trim(), stage: STAGES[0] };
    this.#save([idea, ...this.state.ideas]);
  }

  setStage(id, stage) {
    if (!STAGES.includes(stage)) return;
    this.#save(this.state.ideas.map((idea) => (idea.id === id ? { ...idea, stage } : idea)));
  }

  remove(id) {
    this.#save(this.state.ideas.filter((idea) => idea.id !== id));
  }

  search(query) {
    this.update({ query });
  }

  #save(ideas) {
    this.#storage.save('ideas', ideas);
    this.update({ ideas });
  }
}
