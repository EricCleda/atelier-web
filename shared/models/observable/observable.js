/**
 * Base des modèles (patron Observateur), construite sur le standard EventTarget.
 * @template T
 */
export class Observable extends EventTarget {
  #state;

  /** @param {T} initialState */
  constructor(initialState) {
    super();
    this.#state = initialState;
  }

  /** @returns {T} État courant, à ne pas modifier directement. */
  get state() {
    return this.#state;
  }

  /**
   * Remplace une partie de l'état puis prévient les abonnés.
   * @param {Partial<T>} changes
   */
  update(changes) {
    this.#state = { ...this.#state, ...changes };
    this.dispatchEvent(new Event('change'));
  }

  /**
   * @param {(state: T) => void} listener
   * @returns {() => void} Fonction de désabonnement
   */
  subscribe(listener) {
    const handler = () => listener(this.#state);
    this.addEventListener('change', handler);
    return () => this.removeEventListener('change', handler);
  }
}
