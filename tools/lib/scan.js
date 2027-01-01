/**
 * Analyse du dépôt : trouve les applications, les composants et leurs dépendances.
 *
 * Les dépendances sont lues dans le code (import, @import, href, src). Elles ne
 * sont donc jamais recopiées à la main et ne peuvent pas devenir obsolètes.
 */
import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { findContractIssues, readContract } from './openapi.js';

export const COMPONENT_TYPES = ['models', 'views', 'controllers', 'services', 'styles'];

/**
 * @typedef {object} Unit Une application ou un composant.
 * @property {string} id       Chemin court et unique : « apps/idees », « views/dom ».
 * @property {'app'|'component'} kind
 * @property {string} type     « apps » ou l'un des COMPONENT_TYPES.
 * @property {string} path     Dossier, relatif à la racine du dépôt.
 * @property {string} name
 * @property {string} description
 * @property {string} version
 * @property {string} [status]
 *
 * @typedef {object} Dependency
 * @property {string} from
 * @property {string} to
 * @property {'code'|'style'|'link'|'declared'} via
 *
 * @typedef {object} Issue
 * @property {string} unit
 * @property {string} message
 *
 * @typedef {object} Registry
 * @property {Unit[]} units
 * @property {Dependency[]} dependencies
 * @property {Issue[]} issues
 */

/**
 * Extrait les références présentes dans un fichier source.
 * @param {string} source
 * @param {string} extension « .js », « .css » ou « .html »
 * @returns {{target: string, via: Dependency['via']}[]}
 */
export function extractReferences(source, extension) {
  const find = (text, pattern, via) =>
    [...text.matchAll(pattern)].map((match) => ({ target: match[1], via }));

  if (extension === '.js') {
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    return [
      ...find(code, /\b(?:import|export)\b[^'"`;()]*?\bfrom\s*['"]([^'"]+)['"]/g, 'code'),
      ...find(code, /\bimport\s*['"]([^'"]+)['"]/g, 'code'),
      ...find(code, /\bimport\s*\(\s*['"]([^'"]+)['"]/g, 'code'),
    ];
  }
  if (extension === '.css') {
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '');
    return find(code, /@import\s+(?:url\(\s*)?['"]?([^'")\s;]+)/g, 'style');
  }
  if (extension === '.html') {
    const code = source.replace(/<!--[\s\S]*?-->/g, '');
    return [
      ...find(code, /<link\b[^>]*?\shref=["']([^"']+)["']/gi, 'style'),
      ...find(code, /<script\b[^>]*?\ssrc=["']([^"']+)["']/gi, 'code'),
      ...find(code, /<a\b[^>]*?\shref=["']([^"']+)["']/gi, 'link'),
    ];
  }
  return [];
}

/**
 * Analyse tout le dépôt.
 * @param {string} root Racine du dépôt
 * @returns {Promise<Registry>}
 */
export async function scanRepository(root) {
  const issues = [];
  const units = [
    ...(await readUnits(root, 'apps', 'apps', 'app.json', issues)),
    ...(
      await Promise.all(
        COMPONENT_TYPES.map((type) =>
          readUnits(root, `shared/${type}`, type, 'component.json', issues),
        ),
      )
    ).flat(),
  ];

  const dependencies = new Map();
  for (const unit of units) {
    if (unit.kind === 'app') issues.push(...(await checkContract(root, unit)));
    for (const file of await listFiles(path.join(root, unit.path))) {
      const extension = path.extname(file);
      if (!['.js', '.css', '.html'].includes(extension)) continue;
      const source = await readFile(file, 'utf8');

      for (const { target, via } of extractReferences(source, extension)) {
        if (!target.startsWith('.')) continue; // adresse externe ou ancre
        const resolved = path.resolve(path.dirname(file), target.replace(/[?#].*$/, ''));
        if (!existsSync(resolved)) {
          issues.push({
            unit: unit.id,
            message: `${relative(root, file)} pointe vers un fichier introuvable : ${target}`,
          });
          continue;
        }
        addDependency(dependencies, unit, findOwner(units, relative(root, resolved)), via);
      }
    }
    for (const id of unit.dependsOn) {
      const target = units.find((candidate) => candidate.id === id);
      if (target) addDependency(dependencies, unit, target, 'declared');
      else issues.push({ unit: unit.id, message: `dependsOn cite une unité inconnue : ${id}` });
    }
  }

  const list = [...dependencies.values()].sort(
    (a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to),
  );
  issues.push(...findArchitectureIssues(units, list));
  return { units: units.map(({ dependsOn, ...unit }) => unit), dependencies: list, issues };
}

/**
 * Vérifie les deux règles d'architecture : un composant partagé ne dépend jamais
 * d'une application, et aucune dépendance ne forme de boucle.
 * @param {Pick<Unit, 'id'|'kind'>[]} units
 * @param {Dependency[]} dependencies
 * @returns {Issue[]}
 */
export function findArchitectureIssues(units, dependencies) {
  const kinds = new Map(units.map((unit) => [unit.id, unit.kind]));
  const issues = dependencies
    .filter(({ from, to }) => kinds.get(from) === 'component' && kinds.get(to) === 'app')
    .map(({ from, to }) => ({
      unit: from,
      message: `un composant partagé ne peut pas dépendre d'une application (${to})`,
    }));

  // Un simple lien de navigation n'est pas une dépendance de code : il peut boucler.
  const graph = new Map(units.map((unit) => [unit.id, []]));
  for (const { from, to, via } of dependencies) if (via !== 'link') graph.get(from).push(to);

  const done = new Set();
  const visit = (id, trail) => {
    if (trail.includes(id)) {
      const loop = [...trail.slice(trail.indexOf(id)), id];
      issues.push({ unit: id, message: `dépendance en boucle : ${loop.join(' > ')}` });
      return;
    }
    if (done.has(id)) return;
    for (const next of graph.get(id)) visit(next, [...trail, id]);
    done.add(id);
  };
  for (const id of graph.keys()) visit(id, []);
  return issues;
}

/** Toute application décrit ses échanges de données dans un contrat OpenAPI. */
async function checkContract(root, unit) {
  const appId = path.basename(unit.path);
  try {
    const messages = findContractIssues(await readContract(root, appId), appId);
    return messages.map((message) => ({ unit: unit.id, message: `openapi.json : ${message}` }));
  } catch (error) {
    return [{ unit: unit.id, message: `openapi.json absent ou illisible (${error.message})` }];
  }
}

function addDependency(dependencies, from, to, via) {
  if (!to || to.id === from.id) return;
  const key = `${from.id}|${to.id}`;
  const known = dependencies.get(key);
  // Une dépendance de code l'emporte sur un simple lien entre les deux mêmes unités.
  if (!known || (known.via === 'link' && via !== 'link')) {
    dependencies.set(key, { from: from.id, to: to.id, via });
  }
}

function findOwner(units, file) {
  return units.find((unit) => file === unit.path || file.startsWith(`${unit.path}/`));
}

async function readUnits(root, folder, type, manifestName, issues) {
  const absolute = path.join(root, folder);
  if (!existsSync(absolute)) return [];
  const entries = await readdir(absolute, { withFileTypes: true });
  const units = [];
  for (const entry of entries.filter((item) => item.isDirectory())) {
    const id = `${type}/${entry.name}`;
    let manifest = {};
    try {
      manifest = JSON.parse(await readFile(path.join(absolute, entry.name, manifestName), 'utf8'));
    } catch (error) {
      issues.push({ unit: id, message: `${manifestName} absent ou illisible (${error.message})` });
    }
    units.push({
      id,
      kind: type === 'apps' ? 'app' : 'component',
      type,
      path: `${folder}/${entry.name}`,
      name: manifest.name ?? entry.name,
      description: manifest.description ?? '',
      version: manifest.version ?? '0.0.0',
      ...(manifest.status && { status: manifest.status }),
      dependsOn: manifest.dependsOn ?? [],
    });
  }
  return units.sort((a, b) => a.id.localeCompare(b.id));
}

async function listFiles(folder) {
  const names = await readdir(folder, { recursive: true });
  const files = [];
  for (const name of names) {
    const file = path.join(folder, name);
    if ((await stat(file)).isFile()) files.push(file);
  }
  return files;
}

function relative(root, file) {
  return path.relative(root, file).split(path.sep).join('/');
}
