import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AppDataModel } from '../apps/admin/js/models/app-data-model.js';
import { IdeasModel, STAGES } from '../apps/idees/js/models/ideas-model.js';
import { importBrowserIdeas } from '../apps/idees/js/services/browser-ideas.js';
import { connectApi } from '../shared/services/api/api.js';
import { createStorage } from '../shared/services/storage/storage.js';
import { findContractIssues, readContract } from '../tools/lib/openapi.js';
import { createAtelierServer } from '../tools/lib/server.js';

const root = path.resolve(import.meta.dirname, '..');
const IDEA = { title: 'Agenda', note: '', stage: 'À étudier' };

/** Démarre un vrai serveur sur un dossier de données temporaire. */
async function startServer(t) {
  const dataFolder = await mkdtemp(path.join(tmpdir(), 'atelier-'));
  const server = createAtelierServer({ root, dataFolder }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.closeAllConnections();
    server.close();
    await rm(dataFolder, { recursive: true });
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  return {
    origin,
    dataFolder,
    ideasUrl: `${origin}/api/idees/ideas`,
    ideasFile: path.join(dataFolder, 'idees/ideas.json'),
    connect: () => connectApi(`${origin}/apps/idees/openapi.json`),
  };
}

const send = (url, method, body, type = 'application/json') =>
  fetch(url, { method, headers: { 'Content-Type': type }, body: typeof body === 'string' ? body : JSON.stringify(body) });

test('le modèle Idées enregistre dans le dossier de données', async (t) => {
  const { connect, ideasFile } = await startServer(t);
  const model = new IdeasModel(await connect());
  let changes = 0;
  model.subscribe(() => changes++);

  await model.add({ title: ' Minuteur ' });
  await model.add({ title: 'Agenda' });
  const { id } = model.state.ideas[1];
  await model.setStage(id, 'En cours');

  const reloaded = new IdeasModel(await connect());
  await reloaded.load();
  assert.deepEqual(reloaded.state.ideas, model.state.ideas);
  assert.deepEqual(reloaded.state.ideas.map(({ title }) => title), ['Agenda', 'Minuteur']);
  assert.deepEqual(JSON.parse(await readFile(ideasFile, 'utf8'))[0], { title: 'Minuteur', note: '', stage: 'En cours', id });

  await model.remove(id);
  assert.equal(JSON.parse(await readFile(ideasFile, 'utf8')).length, 1);
  assert.equal(changes, 4);
  await assert.rejects(model.remove(id), /Élément introuvable/);
});

test('les idées gardées dans le navigateur sont transférées une seule fois', async (t) => {
  const { connect } = await startServer(t);
  const api = await connect();
  const values = new Map([['idees:ideas', JSON.stringify([{ ...IDEA, id: '2', title: 'B' }, { ...IDEA, id: '1', title: 'A' }])]]);
  const storage = createStorage('idees', { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) });
  await importBrowserIdeas(storage, api);
  await importBrowserIdeas(storage, api);
  const model = new IdeasModel(api);
  await model.load();
  assert.deepEqual(model.state.ideas.map(({ title }) => title), ['B', 'A']);
});

test('des ajouts simultanés sont tous conservés', async (t) => {
  const { ideasUrl } = await startServer(t);
  await Promise.all(Array.from({ length: 20 }, () => send(ideasUrl, 'POST', IDEA)));
  assert.equal((await (await fetch(ideasUrl)).json()).length, 20);
});

test('refuse ce que le contrat ne prévoit pas', async (t) => {
  const { origin, ideasUrl } = await startServer(t);
  const status = async (...args) => (await send(...args)).status;
  assert.equal(await status(ideasUrl, 'POST', { ...IDEA, title: '  ' }), 422);
  assert.equal(await status(ideasUrl, 'POST', { ...IDEA, stage: 'Autre' }), 422);
  assert.equal(await status(ideasUrl, 'POST', { ...IDEA, id: 'choisi' }), 422);
  assert.equal(await status(ideasUrl, 'POST', { title: 'Sans note' }), 422);
  assert.equal(await status(ideasUrl, 'POST', '{'), 400);
  assert.equal(await status(ideasUrl, 'POST', IDEA, 'text/plain'), 415);
  assert.equal(await status(ideasUrl, 'POST', { ...IDEA, note: 'x'.repeat(1_100_000) }), 413);
  assert.equal(await status(ideasUrl, 'DELETE'), 405);
  assert.equal((await fetch(`${origin}/api/idees/autre`)).status, 404);
  assert.equal((await fetch(`${origin}/api/admin/registry`)).status, 404);
  assert.deepEqual(await (await fetch(ideasUrl)).json(), []);
});

test('refuse un nom de domaine étranger', async (t) => {
  const { ideasUrl } = await startServer(t);
  const call = request(ideasUrl, { headers: { Host: 'exemple.test' } }).end();
  const [response] = await once(call, 'response');
  response.resume();
  assert.equal(response.statusCode, 403);
});

test('n’écrase jamais un fichier de données abîmé', async (t) => {
  const { ideasUrl, ideasFile } = await startServer(t);
  t.mock.method(console, 'error', () => {});
  await mkdir(path.dirname(ideasFile));
  await writeFile(ideasFile, '[{');
  assert.equal((await send(ideasUrl, 'POST', IDEA)).status, 500);
  assert.equal(await readFile(ideasFile, 'utf8'), '[{');
});

test('l’administration lit l’inventaire par son contrat', async (t) => {
  const { origin } = await startServer(t);
  const api = await connectApi(`${origin}/apps/admin/openapi.json`);
  assert.ok((await api.call('getRegistry')).units.length > 0);
});

test('les avancements du modèle et du contrat concordent', async () => {
  const contract = await readContract(root, 'idees');
  assert.deepEqual(contract.components.schemas.Idea.properties.stage.enum, STAGES);
});

test('le modèle de nouvelle application fournit un contrat valide', async () => {
  const template = await readFile(path.join(root, 'templates/app/openapi.json'), 'utf8');
  const contract = JSON.parse(template.replaceAll('{{id}}', 'essai'));
  assert.deepEqual(findContractIssues(contract, 'essai'), []);
});

test('signale ce que le serveur local ne sait pas appliquer', async () => {
  const contract = await readContract(root, 'idees');
  contract.components.schemas.Idea.properties.title.minItems = 1;
  contract.paths['/ideas'].put = { operationId: 'listIdeas' };
  const issues = findContractIssues(contract, 'idees').join('\n');
  assert.match(issues, /minItems/);
  assert.match(issues, /PUT \/ideas/);
  delete contract.paths['/ideas'].get;
  assert.match(findContractIssues(contract, 'idees').join('\n'), /GET \/ideas doit décrire/);
  assert.match(issues, /en double/);
});

test('la description d’une application se modifie, se remplace et se rétablit', async (t) => {
  const { origin, dataFolder } = await startServer(t);
  const model = new AppDataModel(await connectApi(`${origin}/apps/admin/openapi.json`));
  await model.saveDescription('idees', ' Premier texte ');
  await model.saveDescription('idees', 'Second texte');
  assert.equal(model.descriptionOf('idees'), 'Second texte');
  const file = JSON.parse(await readFile(path.join(dataFolder, 'admin/descriptions.json'), 'utf8'));
  assert.deepEqual(file, [{ text: 'Second texte', id: 'idees' }]);
  await assert.rejects(model.saveDescription('idees', '  '), /Données refusées/);
  await model.resetDescription('idees');
  assert.equal(model.descriptionOf('idees'), undefined);
});

test('sauvegarde puis restaure les données d’une application', async (t) => {
  const { origin, ideasUrl, ideasFile } = await startServer(t);
  const model = new AppDataModel(await connectApi(`${origin}/apps/admin/openapi.json`));
  await send(ideasUrl, 'POST', IDEA);
  const dataset = await model.exportDataset('idees');
  assert.equal(dataset.collections.ideas[0].title, 'Agenda');

  // Un fichier abîmé reste listé, peut être remplacé et est gardé en .bak.
  await writeFile(ideasFile, '[{');
  await model.load();
  assert.deepEqual(model.datasetOf('idees').collections, [{ name: 'ideas', count: null }]);
  await model.importDataset('idees', dataset);
  assert.deepEqual(await (await fetch(ideasUrl)).json(), dataset.collections.ideas);
  assert.equal(model.datasetOf('idees').collections[0].count, 1);
  assert.equal(await readFile(`${ideasFile}.bak`, 'utf8'), '[{');
});

test('une restauration douteuse ne modifie rien', async (t) => {
  const { origin, ideasUrl } = await startServer(t);
  const model = new AppDataModel(await connectApi(`${origin}/apps/admin/openapi.json`));
  await send(ideasUrl, 'POST', IDEA);
  const before = await (await fetch(ideasUrl)).json();
  const item = { ...IDEA, id: 'a' };
  const dataset = (collections, app = 'idees') => ({ app, collections });
  await assert.rejects(model.importDataset('idees', dataset({ ideas: [] }, 'admin')), /Mauvais fichier/);
  await assert.rejects(model.importDataset('idees', dataset({ ideas: [item, { ...item, id: 'b', stage: 'Autre' }] })), /ideas\[1\]/);
  await assert.rejects(model.importDataset('idees', dataset({ ideas: [item, item] })), /id en double/);
  await assert.rejects(model.importDataset('idees', dataset({ ideas: [], '../x': [] })), /collection inconnue/);
  await assert.rejects(model.importDataset('idees', { autre: 1 }), /Données refusées/);
  await assert.rejects(model.importDataset('absente', dataset({}, 'absente')), /Aucune donnée locale/);
  assert.deepEqual(await (await fetch(ideasUrl)).json(), before);
});
