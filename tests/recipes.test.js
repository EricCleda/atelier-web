import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { CookbookModel } from '../apps/business-analysis-voracity/js/models/cookbook-model.js';
import { layoutRecipe, wrap } from '../apps/business-analysis-voracity/js/models/layout.js';
import { findRecipeIssues, formatMinutes, LANES, laneNames, nextSteps } from '../apps/business-analysis-voracity/js/models/recipe.js';
import { compareTexts, listTexts, setText } from '../apps/business-analysis-voracity/js/models/texts.js';
import { exportBpmn } from '../apps/business-analysis-voracity/js/services/bpmn-export.js';
import { connectApi } from '../shared/services/api/api.js';
import { readContract, validate } from '../tools/lib/openapi.js';
import { createAtelierServer } from '../tools/lib/server.js';

const root = path.resolve(import.meta.dirname, '..');
const APP = 'business-analysis-voracity';
const readData = async (name) => JSON.parse(await readFile(path.join(root, 'data', APP, `${name}.json`), 'utf8'));
const recipes = await readData('recipes');
const annexes = await readData('annexes');

/** Recette minimale, indépendante du contenu du recueil. */
const SAMPLE = {
  id: 'essai', title: 'Essai <1> & "2"', summary: 'Résumé', edits: [],
  times: { preparation: 1, cooking: 2, rest: 3 }, equipment: [], tips: [],
  ingredients: [{ id: 'eau', quantity: '1 l', name: 'eau' }],
  nodes: [
    { id: 'debut', type: 'start', lane: 'work', column: 0, label: 'Soif' },
    { id: 'boucle', type: 'merge', lane: 'work', column: 1 },
    { id: 'verser', type: 'task', lane: 'work', column: 2, label: 'Verser', details: 'Versez.', ingredients: ['eau'] },
    { id: 'attendre', type: 'timer', lane: 'work', column: 3, label: 'Attendre', minutes: 90 },
    { id: 'encore-soif', type: 'decision', lane: 'work', column: 4, label: 'Encore ?' },
    { id: 'fin', type: 'end', lane: 'table', column: 5, label: 'Servi' },
  ],
  flows: [
    { id: 'a', from: 'debut', to: 'boucle' }, { id: 'b', from: 'boucle', to: 'verser' }, { id: 'c', from: 'verser', to: 'attendre' },
    { id: 'd', from: 'attendre', to: 'encore-soif' }, { id: 'oui', from: 'encore-soif', to: 'boucle', label: 'Oui' },
    { id: 'non', from: 'encore-soif', to: 'fin', label: 'Non' },
  ],
};

test('chaque recette du recueil respecte les conventions', async (t) => {
  const contract = await readContract(root, APP);
  for (const recipe of recipes) {
    await t.test(recipe.title, () => {
      assert.deepEqual(validate(recipe, contract.components.schemas.Recipe, contract), []);
      assert.deepEqual(findRecipeIssues(recipe), []);
      assert.equal(layoutRecipe(recipe).crossings, 0, 'une flèche traverse un élément');
      const texts = listTexts(recipe);
      for (const { path: edited } of recipe.edits) assert.ok(texts.has(edited), `edits cite un texte absent : ${edited}`);
    });
  }
  for (const annex of annexes) assert.deepEqual(validate(annex, contract.components.schemas.Annex, contract), []);
  const names = annexes.find(({ id }) => id === 'postes').entries.map(({ id }) => id);
  assert.deepEqual(names, LANES);
});

test('signale une recette qui s’écarte des conventions', () => {
  assert.deepEqual(findRecipeIssues(SAMPLE), []);
  const broken = structuredClone(SAMPLE);
  broken.nodes[3].column = 2;
  broken.nodes[2].ingredients = [];
  delete broken.flows[4].label;
  const issues = findRecipeIssues(broken).join('\n');
  assert.match(issues, /case déjà prise/);
  assert.match(issues, /« eau » n’est utilisé/);
  assert.match(issues, /réponses nommées/);
});

test('garde le texte d’origine des textes modifiés', () => {
  const once = setText(SAMPLE, 'nodes.verser.label', 'Servir');
  const twice = setText(once, 'nodes.verser.label', 'Remplir');
  assert.equal(SAMPLE.nodes[2].label, 'Verser');
  assert.deepEqual(twice.edits, [{ path: 'nodes.verser.label', original: 'Verser' }]);
  assert.deepEqual(setText(twice, 'nodes.verser.label', 'Verser').edits, []);
  assert.throws(() => setText(SAMPLE, 'nodes.absent.label', 'x'), /introuvable/);
});

test('compare deux versions et distingue les textes de l’utilisateur', () => {
  const before = setText(SAMPLE, 'nodes.verser.label', 'Servir');
  const after = structuredClone(before);
  after.nodes[2].label = 'Remplir';
  after.flows.pop();
  after.nodes[2].column = 9;
  assert.deepEqual(compareTexts(before, after), [
    { path: 'nodes.verser.label', before: 'Servir', after: 'Remplir', editedByUser: true },
    { path: 'flows.non.label', before: 'Non', after: undefined, editedByUser: false },
  ]);
});

test('coupe les textes, écrit les durées et suit les jonctions', () => {
  assert.deepEqual(wrap('un deux trois', 7.2 * 8), ['un deux', 'trois']);
  assert.deepEqual(wrap('Encore un ?', 7.2 * 9), ['Encore', 'un ?']);
  assert.deepEqual([5, 60, 90, 125].map(formatMinutes), ['5 min', '1 h', '1 h 30', '2 h 05']);
  assert.deepEqual(nextSteps(SAMPLE, 'boucle').map(({ id }) => id), ['verser']);
});

test('l’export standard ne contient que la norme BPMN, l’export Camunda ajoute le reste', () => {
  const names = laneNames(annexes);
  const standard = exportBpmn(SAMPLE, names, 'standard');
  assert.match(standard, /name="Essai &lt;1&gt; &amp; &quot;2&quot;"/);
  assert.match(standard, /<bpmn:manualTask id="Node_verser" name="1. Verser">/);
  assert.match(standard, />PT90M</);
  assert.doesNotMatch(standard, /camunda|zeebe|bioc|color|modeler/);

  const camunda = exportBpmn(SAMPLE, names, 'camunda');
  assert.match(camunda, /isExecutable="true"/);
  assert.match(camunda, /bioc:fill="#[0-9a-f]{6}"/);
  assert.match(camunda, /default="Flow_non"/);
  assert.match(camunda, />=reponse_encore_soif = &quot;oui&quot;</);
});

test('une page ancienne n’efface pas les changements venus d’ailleurs', async (t) => {
  const { connect, file } = await startRepository(t);
  const model = new CookbookModel(await connect());
  await model.load();
  const [recipe] = model.state.recipes;

  const stored = JSON.parse(await readFile(file, 'utf8'));
  stored[0].summary = 'Venu de GitHub';
  await writeFile(file, JSON.stringify(stored));
  await model.editText('recipes', recipe.id, 'title', 'Mon titre');

  const [saved] = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(saved.summary, 'Venu de GitHub');
  assert.equal(saved.title, 'Mon titre');
  await assert.rejects(model.editText('recipes', recipe.id, 'title', 'x'.repeat(61)), /title : 60 caractères/);
});

test('envoie sur GitHub les seules données de l’application', async (t) => {
  const { connect, git, folder } = await startRepository(t);
  const model = new CookbookModel(await connect());
  await model.load();
  assert.equal(model.state.publication.pending, false);

  await writeFile(path.join(folder, 'autre.txt'), 'travail en cours');
  git('add', 'autre.txt');
  await model.editText('annexes', 'postes', 'entries.work.term', 'Établi');
  assert.equal(model.state.publication.pending, true);
  await model.publish();
  assert.equal(model.state.publication.pending, false);
  assert.equal(git('show', '--name-only', '--format=%s', 'origin/essai').trim(), `data(${APP}): enregistre les modifications\n\ndata/${APP}/annexes.json`);
  assert.match(git('status', '--porcelain'), /A {2}autre\.txt/);

  git('remote', 'set-url', 'origin', path.join(folder, 'absent'));
  await model.editText('annexes', 'postes', 'entries.work.term', 'Billot');
  await assert.rejects(model.publish(), /restent enregistrés sur cette machine/);
});

/** Petit dépôt Git complet, avec un faux GitHub dans un dossier voisin. */
async function startRepository(t) {
  const base = await mkdtemp(path.join(tmpdir(), 'recettes-'));
  const folder = path.join(base, 'depot');
  for (const part of [`apps/${APP}/openapi.json`, `data/${APP}`, '.gitignore']) {
    await cp(path.join(root, part), path.join(folder, part), { recursive: true });
  }
  const git = (...args) => execFileSync('git', args, { cwd: folder, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  execFileSync('git', ['init', '-q', '--bare', path.join(base, 'github.git')]);
  git('init', '-q', '-b', 'essai');
  for (const [key, value] of [['user.name', 'Essai'], ['user.email', 'essai@exemple.test'], ['commit.gpgsign', 'false']]) git('config', key, value);
  git('remote', 'add', 'origin', path.join(base, 'github.git'));
  git('add', '.');
  git('commit', '-qm', 'début');
  git('push', '-qu', 'origin', 'essai');

  const server = createAtelierServer({ root: folder, dataFolder: path.join(folder, 'data') }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.closeAllConnections();
    server.close();
    await rm(base, { recursive: true });
  });
  const connect = () => connectApi(`http://127.0.0.1:${server.address().port}/apps/${APP}/openapi.json`);
  return { connect, git, folder, file: path.join(folder, 'data', APP, 'recipes.json') };
}
