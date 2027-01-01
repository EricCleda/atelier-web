/**
 * Crée une application ou un composant à partir d'un modèle.
 *   npm run new -- app minuteur "Minuteur"
 *   npm run new -- views carte-contact "Carte de contact"
 */
import { existsSync } from 'node:fs';
import { cp, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { COMPONENT_TYPES } from './lib/scan.js';

const root = path.resolve(import.meta.dirname, '..');
const [type, id, name = id] = process.argv.slice(2);

if (!['app', ...COMPONENT_TYPES].includes(type) || !/^[a-z][a-z0-9-]*$/.test(id ?? '')) {
  console.error(`Usage : npm run new -- <app|${COMPONENT_TYPES.join('|')}> <identifiant> "Nom affiché"`);
  console.error('L’identifiant contient des minuscules, des chiffres et des tirets.');
  process.exit(1);
}

const folder = type === 'app' ? `apps/${id}` : `shared/${type}/${id}`;
const target = path.join(root, folder);
if (existsSync(target)) {
  console.error(`${folder} existe déjà.`);
  process.exit(1);
}

if (type === 'app') await createApp();
else await createComponent();
console.log(`${folder} créé.`);

async function createApp() {
  await cp(path.join(root, 'templates/app'), target, { recursive: true });
  for (const entry of await readdir(target, { recursive: true })) {
    const file = path.join(target, entry);
    if (!(await stat(file)).isFile()) continue;
    // Le nom est échappé selon les règles du fichier qui le reçoit.
    const safeName = file.endsWith('.json')
      ? JSON.stringify(name).slice(1, -1)
      : name.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
    const content = (await readFile(file, 'utf8')).replaceAll('{{id}}', id).replaceAll('{{name}}', () => safeName);
    await writeFile(file, content);
  }
}

async function createComponent() {
  await mkdir(target, { recursive: true });
  const manifest = { name, description: 'À compléter.', version: '0.1.0' };
  await writeFile(path.join(target, 'component.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  const isStyle = type === 'styles';
  await writeFile(
    path.join(target, `${id}.${isStyle ? 'css' : 'js'}`),
    isStyle ? `/* ${name} */\n` : `/**\n * ${name}\n */\nexport {};\n`,
  );
}
