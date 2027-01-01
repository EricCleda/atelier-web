/**
 * Routeur fondé sur la partie # de l'adresse : il fonctionne sur tout hébergement statique.
 *
 * @example
 * new HashRouter({ liste: showList, fiche: (id) => showItem(id) }, 'liste').start();
 */
export class HashRouter {
  #routes;
  #fallback;

  /**
   * @param {Record<string, (...parameters: string[]) => void>} routes
   * @param {string} fallback Route utilisée si l'adresse est vide ou inconnue
   */
  constructor(routes, fallback) {
    this.#routes = routes;
    this.#fallback = fallback;
  }

  start() {
    window.addEventListener('hashchange', () => this.#dispatch());
    this.#dispatch();
  }

  #dispatch() {
    const { route, parameters } = parseHash(window.location.hash);
    const known = Object.hasOwn(this.#routes, route);
    this.#routes[known ? route : this.#fallback](...(known ? parameters : []));
  }
}

/**
 * @param {string} hash Par exemple « #/fiche/42 »
 * @returns {{route: string, parameters: string[]}}
 */
export function parseHash(hash) {
  const [route = '', ...parameters] = hash.replace(/^#\/?/, '').split('/').map(decode);
  return { route, parameters };
}

function decode(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}
