import { getJson, requestJson } from '../http/http.js';

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

/**
 * @typedef {object} Api
 * @property {(operationId: string, options?: {params?: Record<string, string>, body?: any}) => Promise<any>} call
 */

/**
 * Lit un contrat OpenAPI et permet d'appeler ses opérations par leur operationId.
 * L'adresse de l'API vient de « servers » ; relative, elle part du contrat. Un
 * chemin peut avoir ses propres « servers », prioritaires.
 *
 * @example
 * const api = await connectApi(new URL('../openapi.json', import.meta.url));
 * await api.call('updateIdea', { params: { id }, body: { stage } });
 * @param {string|URL} contractUrl
 * @returns {Promise<Api>}
 */
export async function connectApi(contractUrl) {
  const contract = await getJson(contractUrl);
  const operations = new Map();
  for (const [route, pathItem] of Object.entries(contract.paths)) {
    const [server] = pathItem.servers ?? contract.servers;
    const base = new URL(server.url, contractUrl).href.replace(/\/$/, '');
    for (const method of METHODS) {
      if (pathItem[method]) operations.set(pathItem[method].operationId, { base, route, method: method.toUpperCase() });
    }
  }
  return {
    async call(operationId, { params = {}, body } = {}) {
      const operation = operations.get(operationId);
      if (!operation) throw new Error(`Opération absente du contrat : ${operationId}`);
      const route = operation.route.replace(/\{([^}]+)\}/g, (_, name) => {
        if (params[name] === undefined) throw new Error(`${operationId} : paramètre « ${name} » manquant`);
        return encodeURIComponent(params[name]);
      });
      return requestJson(operation.base + route, { method: operation.method, body });
    },
  };
}
