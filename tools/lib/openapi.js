/**
 * Lecture et vérification des contrats OpenAPI (apps/<app>/openapi.json).
 *
 * Seule une partie d'OpenAPI 3.1 est prise en charge, sans paquet externe. Ce qui
 * ne l'est pas est signalé par « npm run check » plutôt qu'ignoré en silence.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace'];
const COLLECTION_PATH = /^\/([a-z][a-z0-9-]*)$/;
/** Services du serveur local désignés par « x-service », avec leurs méthodes. */
const SERVICES = {
  datasets: { collection: ['get'], item: ['get', 'put'] },
  publication: { collection: ['get', 'post'], item: [] },
};
const ITEM_PATH = /^\/([a-z][a-z0-9-]*)\/\{id\}$/;

/** Contraintes appliquées par validate(). */
const CONSTRAINTS = [
  '$ref', 'type', 'enum', 'required', 'properties', 'additionalProperties', 'items',
  'minLength', 'maxLength', 'pattern', 'minimum', 'maximum',
];
/** Mots-clés purement descriptifs, sans effet sur la validation. */
const ANNOTATIONS = ['title', 'description', 'default', 'examples', 'format', 'readOnly'];

/** @param {string} root @param {string} appId Nom du dossier de l'application */
export async function readContract(root, appId) {
  return JSON.parse(await readFile(path.join(root, 'apps', appId, 'openapi.json'), 'utf8'));
}

/** Vrai si le serveur local doit fournir cette API et enregistrer ses données. */
export function isStoredLocally(contract, appId) {
  return contract.servers?.[0]?.url === `../../api/${appId}`;
}

/** Contrat d'une application si ce serveur enregistre ses données, sinon undefined. */
export async function readStoredContract(root, appId) {
  try {
    const contract = await readContract(root, appId);
    return isStoredLocally(contract, appId) ? contract : undefined;
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}

/**
 * Collections enregistrées, avec le schéma de leurs éléments. Sont exclus les
 * chemins confiés à un autre serveur (« servers ») ou à un service (« x-service »).
 * @returns {{name: string, itemSchema: any}[]}
 */
export function collectionsOf(contract) {
  return Object.entries(contract.paths)
    .filter(([route, pathItem]) => COLLECTION_PATH.test(route) && !pathItem.servers && !pathItem['x-service'])
    .map(([route, { get }]) => ({
      name: route.slice(1),
      itemSchema: get?.responses?.['200']?.content?.['application/json']?.schema?.items,
    }));
}

/** Schéma JSON du corps attendu par une opération. */
export function bodySchema(operation) {
  return operation.requestBody?.content?.['application/json']?.schema;
}

/**
 * @param {any} contract
 * @param {string} appId
 * @returns {string[]} Messages d'anomalie
 */
export function findContractIssues(contract, appId) {
  const issues = [];
  if (!/^3\.1\./.test(contract.openapi)) issues.push('la version « openapi » doit être 3.1.x');
  if (!contract.servers?.[0]?.url) issues.push('« servers » doit indiquer l’adresse de l’API');

  const operationIds = new Set();
  const stored = isStoredLocally(contract, appId);
  for (const [route, pathItem] of Object.entries(contract.paths ?? {})) {
    for (const [method, operation] of Object.entries(pathItem)) {
      if (!HTTP_METHODS.includes(method)) continue;
      const label = `${method.toUpperCase()} ${route}`;
      if (!operation.operationId) issues.push(`${label} n’a pas d’operationId`);
      else if (operationIds.has(operation.operationId)) issues.push(`operationId en double : ${operation.operationId}`);
      operationIds.add(operation.operationId);
      if (stored && !pathItem.servers) issues.push(...findStorageIssues(contract, route, method, operation, label));
    }
  }
  if (stored) issues.push(...findCollectionIssues(contract));
  if (operationIds.size === 0) issues.push('aucune opération dans « paths »');
  return issues;
}

function findStorageIssues(contract, route, method, operation, label) {
  const service = contract.paths[route]['x-service'];
  if (service && !Object.hasOwn(SERVICES, service)) return [`${label} : x-service inconnu (${service})`];
  const methods = service ? SERVICES[service] : { collection: ['get', 'post'], item: ['get', 'put', 'patch', 'delete'] };
  const allowed = COLLECTION_PATH.test(route) ? methods.collection : ITEM_PATH.test(route) ? methods.item : [];
  if (!allowed.includes(method)) return [`${label} n’est pas pris en charge par le serveur local`];
  if (!['post', 'put', 'patch'].includes(method)) return [];
  const schema = bodySchema(operation);
  return schema
    ? findSchemaIssues(schema, contract).map((issue) => `${label} : ${issue}`)
    : [`${label} ne décrit pas son corps application/json`];
}

/** Sans la liste et son schéma, une collection échapperait à la sauvegarde ou à la vérification. */
function findCollectionIssues(contract) {
  const collections = collectionsOf(contract);
  const names = collections.map(({ name }) => name);
  const orphans = Object.entries(contract.paths)
    .filter(([route, pathItem]) => ITEM_PATH.test(route) && !pathItem.servers && !pathItem['x-service'])
    .map(([route]) => ITEM_PATH.exec(route)[1])
    .filter((name) => !names.includes(name));
  return [
    ...orphans.map((name) => `/${name}/{id} existe sans /${name}`),
    ...collections.flatMap(({ name, itemSchema }) =>
      itemSchema
        ? findSchemaIssues(itemSchema, contract).map((issue) => `GET /${name} : ${issue}`)
        : [`GET /${name} doit décrire sa réponse 200 : une liste et le schéma de ses éléments`],
    ),
  ];
}

function findSchemaIssues(schema, contract, visited = new Set()) {
  if (visited.has(schema)) return [];
  visited.add(schema);
  const issues = Object.keys(schema)
    .filter((keyword) => !CONSTRAINTS.includes(keyword) && !ANNOTATIONS.includes(keyword))
    .map((keyword) => `mot-clé de schéma non pris en charge : ${keyword}`);
  if (schema.$ref) {
    const target = resolve(schema, contract);
    return target ? [...issues, ...findSchemaIssues(target, contract, visited)] : [...issues, `référence introuvable : ${schema.$ref}`];
  }
  for (const child of [...Object.values(schema.properties ?? {}), schema.items, schema.additionalProperties]) {
    if (child && typeof child === 'object') issues.push(...findSchemaIssues(child, contract, visited));
  }
  return issues;
}

/**
 * Compare une valeur à un schéma du contrat.
 * @returns {string[]} Messages d'erreur ; vide si la valeur est valide
 */
export function validate(value, schema, contract, at = 'corps') {
  if (schema.$ref) return validate(value, resolve(schema, contract), contract, at);
  const types = [schema.type ?? []].flat();
  if (types.length > 0 && !types.some((type) => hasType(value, type))) return [`${at} : type attendu ${types.join(' ou ')}`];

  const errors = [];
  const reject = (failed, message) => failed && errors.push(`${at} : ${message}`);
  reject(schema.enum && !schema.enum.includes(value), `valeur attendue parmi ${schema.enum?.join(', ')}`);

  if (typeof value === 'string') {
    // OpenAPI compte les caractères, et non les unités UTF-16 de String.length.
    const length = [...value].length;
    reject(length < schema.minLength, `${schema.minLength} caractère(s) au minimum`);
    reject(length > schema.maxLength, `${schema.maxLength} caractères au maximum`);
    reject(schema.pattern && !new RegExp(schema.pattern, 'u').test(value), 'format refusé');
  } else if (typeof value === 'number') {
    reject(value < schema.minimum, `minimum ${schema.minimum}`);
    reject(value > schema.maximum, `maximum ${schema.maximum}`);
  } else if (Array.isArray(value)) {
    if (schema.items) value.forEach((item, index) => errors.push(...validate(item, schema.items, contract, `${at}[${index}]`)));
  } else if (value && typeof value === 'object') {
    for (const name of schema.required ?? []) reject(!Object.hasOwn(value, name), `« ${name} » est obligatoire`);
    for (const [name, child] of Object.entries(value)) {
      const known = Object.hasOwn(schema.properties ?? {}, name);
      const childSchema = known ? schema.properties[name] : schema.additionalProperties;
      if (childSchema === false) reject(true, `« ${name} » n’est pas prévu`);
      else if (childSchema && typeof childSchema === 'object') errors.push(...validate(child, childSchema, contract, at === 'corps' ? name : `${at}.${name}`));
    }
  }
  return errors;
}

function hasType(value, type) {
  if (type === 'null') return value === null;
  if (type === 'array') return Array.isArray(value);
  if (type === 'integer') return Number.isInteger(value);
  if (type === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
  return typeof value === type;
}

function resolve({ $ref }, contract) {
  if (!$ref.startsWith('#/')) return undefined;
  return $ref.slice(2).split('/').reduce((node, key) => node?.[key], contract);
}
