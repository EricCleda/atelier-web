/**
 * Jeux de données complets des applications, pour les sauvegarder et les restaurer.
 * Un jeu : { app, exportedAt, collections: { <collection>: [éléments] } }.
 */
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { collectionsOf, readStoredContract, validate } from './openapi.js';
import { Problem } from './problem.js';

const MAX_LISTED_ERRORS = 5;

/** Applications dont les données sont enregistrées ici, avec le contenu de chaque collection. */
export async function listDatasets(root, store) {
  const folders = (await readdir(path.join(root, 'apps'), { withFileTypes: true })).filter((entry) => entry.isDirectory());
  const datasets = await Promise.all(
    folders.map(async ({ name: appId }) => {
      // Un contrat illisible est déjà signalé parmi les anomalies de l'inventaire.
      const contract = await readStoredContract(root, appId).catch(() => undefined);
      return contract && { id: appId, collections: await Promise.all(collectionsOf(contract).map(({ name }) => describe(store, appId, name))) };
    }),
  );
  return datasets.filter(Boolean);
}

/** count vaut null si le fichier est abîmé : l'application reste listée pour pouvoir être restaurée. */
async function describe(store, appId, name) {
  try {
    return { name, count: (await store.read(appId, name)).length };
  } catch {
    return { name, count: null };
  }
}

export async function exportDataset(root, store, appId) {
  const contract = await requireContract(root, appId);
  const collections = {};
  for (const { name } of collectionsOf(contract)) collections[name] = await store.read(appId, name);
  return { app: appId, exportedAt: new Date().toISOString(), collections };
}

/** Remplace les collections présentes dans le jeu, après les avoir toutes vérifiées. */
export async function importDataset(root, store, appId, dataset) {
  const contract = await requireContract(root, appId);
  if (dataset.app !== appId) {
    throw new Problem(422, 'Mauvais fichier', `Il contient les données de « ${dataset.app} », et non de « ${appId} ».`);
  }
  const known = new Map(collectionsOf(contract).map(({ name, itemSchema }) => [name, itemSchema]));
  const errors = Object.entries(dataset.collections).flatMap(([name, items]) =>
    known.has(name) ? findItemErrors(name, items, known.get(name), contract) : [`collection inconnue : ${name}`],
  );
  if (errors.length > 0) {
    const hidden = errors.length - MAX_LISTED_ERRORS;
    const detail = errors.slice(0, MAX_LISTED_ERRORS).join(' ; ') + (hidden > 0 ? ` ; et ${hidden} autre(s) erreur(s)` : '');
    throw new Problem(422, 'Fichier refusé, rien n’a été modifié', detail);
  }
  await store.replace(appId, dataset.collections);
}

function findItemErrors(name, items, itemSchema, contract) {
  const ids = new Set();
  return items.flatMap((item, index) => {
    const at = `${name}[${index}]`;
    const duplicate = ids.has(item.id);
    ids.add(item.id);
    return [...validate(item, itemSchema, contract, at), ...(duplicate ? [`${at} : id en double`] : [])];
  });
}

async function requireContract(root, appId) {
  const contract = /^[a-z][a-z0-9-]*$/.test(appId) && (await readStoredContract(root, appId));
  if (!contract) throw new Problem(404, 'Aucune donnée locale', `L’application « ${appId} » n’enregistre rien sur ce serveur.`);
  return contract;
}
