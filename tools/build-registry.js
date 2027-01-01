/**
 * npm run registry : écrit registry.json.
 * npm run check    : vérifie l'architecture sans rien écrire.
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { scanRepository } from './lib/scan.js';

const root = path.resolve(import.meta.dirname, '..');
const registry = await scanRepository(root);
const summary = `${registry.units.length} unités, ${registry.dependencies.length} dépendances`;

for (const { unit, message } of registry.issues) console.error(`Anomalie dans ${unit} : ${message}`);

if (process.argv.includes('--check')) {
  console.log(`${summary}, ${registry.issues.length} anomalie(s)`);
  if (registry.issues.length > 0) process.exitCode = 1;
} else {
  await writeFile(path.join(root, 'registry.json'), `${JSON.stringify(registry, null, 2)}\n`);
  console.log(`registry.json écrit : ${summary}`);
}
