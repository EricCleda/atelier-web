/**
 * Inventaire des applications et composants. Aucune dépendance au navigateur.
 * @typedef {import('../../../../tools/lib/scan.js').Registry} Registry
 * @typedef {import('../../../../tools/lib/scan.js').Unit} Unit
 */
export class RegistryModel {
  #units;
  #dependencies;
  #issues;

  /** @param {Registry} registry */
  constructor({ units, dependencies, issues }) {
    this.#units = new Map(units.map((unit) => [unit.id, unit]));
    this.#dependencies = dependencies;
    this.#issues = issues;
  }

  get units() {
    return [...this.#units.values()];
  }

  get apps() {
    return this.units.filter((unit) => unit.kind === 'app');
  }

  get issues() {
    return this.#issues;
  }

  /** @param {string} id */
  find(id) {
    return this.#units.get(id);
  }

  /**
   * @param {{type?: string, text?: string}} [filter]
   * @returns {Unit[]}
   */
  components({ type = '', text = '' } = {}) {
    const query = normalize(text);
    return this.units.filter(
      (unit) =>
        unit.kind === 'component' &&
        (!type || unit.type === type) &&
        normalize(`${unit.id} ${unit.name} ${unit.description}`).includes(query),
    );
  }

  /** Unités dont « id » a directement besoin. */
  dependenciesOf(id) {
    return this.#neighbours(id, 'from', 'to');
  }

  /** Unités qui ont directement besoin de « id ». */
  dependentsOf(id) {
    return this.#neighbours(id, 'to', 'from');
  }

  /**
   * Unités qu'une modification de « id » peut toucher, directement ou non.
   * Les simples liens de navigation sont ignorés.
   */
  impactOf(id) {
    const reached = new Set();
    const queue = [id];
    while (queue.length > 0) {
      const current = queue.shift();
      for (const { from, to, via } of this.#dependencies) {
        if (to !== current || via === 'link' || from === id || reached.has(from)) continue;
        reached.add(from);
        queue.push(from);
      }
    }
    return this.units.filter((unit) => reached.has(unit.id));
  }

  /**
   * Relations regroupées selon la nature de leurs deux extrémités.
   * @returns {{key: string, relations: {from: Unit, to: Unit, via: string}[]}[]}
   */
  relationsByKind() {
    const relations = this.#dependencies.map(({ from, to, via }) => ({
      from: this.find(from),
      to: this.find(to),
      via,
    }));
    return [
      ['app', 'app'],
      ['app', 'component'],
      ['component', 'component'],
    ].map(([source, target]) => ({
      key: `${source}-${target}`,
      relations: relations.filter(({ from, to }) => from.kind === source && to.kind === target),
    }));
  }

  #neighbours(id, side, otherSide) {
    return this.#dependencies
      .filter((dependency) => dependency[side] === id)
      .map((dependency) => this.find(dependency[otherSide]));
  }
}

/** Minuscules et sans accents, pour comparer des textes. */
function normalize(text) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}
