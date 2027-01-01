/**
 * Stockage JSON propre à une application.
 * @param {string} namespace Identifiant de l'application
 * @param {Pick<Storage, 'getItem'|'setItem'>} [backend]
 */
export function createStorage(namespace, backend = globalThis.localStorage) {
  const fullKey = (key) => `${namespace}:${key}`;
  return {
    /** Renvoie la valeur enregistrée, ou « fallback » si elle est absente ou illisible. */
    load(key, fallback) {
      try {
        return JSON.parse(backend.getItem(fullKey(key))) ?? fallback;
      } catch {
        return fallback;
      }
    },
    save(key, value) {
      backend.setItem(fullKey(key), JSON.stringify(value));
    },
  };
}
