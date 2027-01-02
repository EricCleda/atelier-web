/**
 * API REST JSON : chaque opération décrite dans apps/<app>/openapi.json est
 * disponible sous /api/<app>/ et enregistre ses données avec JsonStore.
 */
import { randomUUID } from 'node:crypto';
import { exportDataset, importDataset, listDatasets } from './datasets.js';
import { bodySchema, readStoredContract, validate } from './openapi.js';
import { Problem } from './problem.js';

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];
const MAX_BODY_BYTES = 1_000_000;
const MAX_DATASET_BYTES = 50_000_000;
const ROUTE = /^\/api\/([a-z][a-z0-9-]*)\/([a-z][a-z0-9-]*)(?:\/([^/]+))?$/;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

/**
 * @param {object} options
 * @param {string} options.root
 * @param {import('./json-store.js').JsonStore} options.store
 * @param {ReturnType<typeof import('./publication.js').createPublication>} options.publication
 * @returns {(request: import('node:http').IncomingMessage, response: import('node:http').ServerResponse, pathname: string) => Promise<void>}
 */
export function createApi({ root, store, publication }) {
  return async (request, response, pathname) => {
    const send = (status, body, { type = 'application/json', ...headers } = {}) => {
      response.writeHead(status, {
        'Cache-Control': 'no-store',
        ...(body !== undefined && { 'Content-Type': `${type}; charset=utf-8` }),
        ...headers,
      });
      response.end(body === undefined ? undefined : JSON.stringify(body));
    };
    try {
      const { status, body, headers } = await handle(request, pathname, { root, store, publication });
      send(status, body, headers);
    } catch (error) {
      if (!(error instanceof Problem)) console.error(error);
      const { status = 500, title = 'Erreur du serveur', detail, headers } = error instanceof Problem ? error : {};
      send(status, { title, status, detail }, { type: 'application/problem+json', ...headers });
    }
  };
}

async function handle(request, pathname, { root, store, publication }) {
  // Un site malveillant peut faire pointer son propre nom de domaine vers cette machine.
  if (!LOCAL_HOST.test(request.headers.host ?? '')) throw new Problem(403, 'Accès réservé à cette machine');

  const [, appId, collection, rawId] = ROUTE.exec(pathname) ?? [];
  const contract = appId && (await readStoredContract(root, appId));
  const pathItem = contract?.paths?.[rawId === undefined ? `/${collection}` : `/${collection}/{id}`];
  if (!pathItem || pathItem.servers) throw new Problem(404, 'API introuvable', `${pathname} n’est décrit dans aucun contrat OpenAPI.`);

  const method = request.method.toLowerCase();
  const operation = METHODS.includes(method) && pathItem[method];
  if (!operation) {
    const allowed = Object.keys(pathItem).filter((key) => METHODS.includes(key));
    throw new Problem(405, 'Méthode non prévue', undefined, { Allow: allowed.join(', ').toUpperCase() });
  }

  const isDataset = pathItem['x-service'] === 'datasets';
  const maxBytes = isDataset ? MAX_DATASET_BYTES : MAX_BODY_BYTES;
  const body = ['post', 'put', 'patch'].includes(method) ? await readBody(request, operation, contract, maxBytes) : undefined;
  const id = rawId === undefined ? undefined : decodeId(rawId);
  if (isDataset) return handleDataset({ method, body, id, root, store });
  if (pathItem['x-service'] === 'publication') {
    return { status: 200, body: await (method === 'get' ? publication.status(appId) : publication.publish(appId)) };
  }
  if (rawId === undefined) {
    if (method === 'get') return { status: 200, body: await store.read(appId, collection) };
    const item = { ...body, id: randomUUID() };
    await store.update(appId, collection, (items) => [...items, item]);
    return { status: 201, body: item, headers: { Location: `${pathname}/${item.id}` } };
  }
  return handleItem({ method, body, id, appId, collection, store });
}

async function handleDataset({ method, body, id, root, store }) {
  if (id === undefined) return { status: 200, body: await listDatasets(root, store) };
  if (method === 'get') return { status: 200, body: await exportDataset(root, store, id) };
  await importDataset(root, store, id, body);
  return { status: 204 };
}

async function handleItem({ method, body, id, appId, collection, store }) {
  const find = (items) => {
    const item = items.find((candidate) => candidate.id === id);
    if (!item) throw new Problem(404, 'Élément introuvable', 'Il a peut-être été supprimé dans une autre fenêtre.');
    return item;
  };
  if (method === 'get') return { status: 200, body: find(await store.read(appId, collection)) };
  if (method === 'delete') {
    await store.update(appId, collection, (items) => {
      const removed = find(items);
      return items.filter((item) => item !== removed);
    });
    return { status: 204 };
  }
  if (method === 'put') {
    // L'appelant choisit l'id : répéter la demande donne le même résultat.
    const item = { ...body, id };
    await store.update(appId, collection, (items) =>
      items.some((known) => known.id === id) ? items.map((known) => (known.id === id ? item : known)) : [...items, item],
    );
    return { status: 200, body: item };
  }
  let updated;
  await store.update(appId, collection, (items) => {
    const current = find(items);
    updated = { ...current, ...body, id };
    return items.map((item) => (item === current ? updated : item));
  });
  return { status: 200, body: updated };
}

function decodeId(rawId) {
  try {
    return decodeURIComponent(rawId);
  } catch {
    throw new Problem(400, 'Adresse invalide');
  }
}

async function readBody(request, operation, contract, maxBytes) {
  // Exiger ce type empêche aussi un autre site d'écrire ici : le navigateur
  // demanderait d'abord une autorisation CORS, que ce serveur n'accorde pas.
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new Problem(415, 'Format non pris en charge', 'Envoyez du JSON (Content-Type: application/json).');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBytes) throw new Problem(413, 'Données trop volumineuses', undefined, { Connection: 'close' });
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Problem(400, 'JSON invalide');
  }
  const errors = validate(body, bodySchema(operation), contract);
  if (body === null || typeof body !== 'object' || Array.isArray(body)) errors.push('corps : un objet est attendu');
  if (errors.length > 0) throw new Problem(422, 'Données refusées', errors.join(' ; '));
  return body;
}
