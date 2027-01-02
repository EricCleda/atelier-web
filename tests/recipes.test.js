import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { CookbookModel } from '../apps/business-analysis-voracity/js/models/cookbook-model.js';
import { layoutRecipe, wrap } from '../apps/business-analysis-voracity/js/models/layout.js';
import { findRecipeIssues, formatMinutes, nextSteps, supplyLines } from '../apps/business-analysis-voracity/js/models/recipe.js';
import { measureText } from '../apps/business-analysis-voracity/js/models/text-metrics.js';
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
  id: 'essai', title: 'Essai <1> & "2"', summary: 'Résumé', servings: '1 verre', edits: [], equipment: [], tips: [], groups: [],
  ingredients: [{ id: 'eau', quantity: '1 l', name: 'eau' }],
  nodes: [
    { id: 'debut', type: 'start', line: 0, row: 0, column: 0, label: 'Soif' },
    { id: 'verser', type: 'task', line: 0, row: 0, column: 1, activity: 'mix', label: 'Verser', note: 'sans déborder', details: 'Versez.', supplies: [{ id: 'eau', ingredient: 'eau' }] },
    { id: 'attendre', type: 'task', line: 0, row: 0, column: 2, activity: 'rest', label: 'Attendre', note: '5 min', details: 'Attendez.' },
    { id: 'encore-soif', type: 'decision', line: 0, row: 0, column: 3, label: 'Encore ?' },
    { id: 'fin', type: 'end', line: 1, row: 0, column: 0, label: 'Servi' },
  ],
  flows: [
    { id: 'a', from: 'debut', to: 'verser' }, { id: 'b', from: 'verser', to: 'attendre' }, { id: 'c', from: 'attendre', to: 'encore-soif' },
    { id: 'oui', from: 'encore-soif', to: 'verser', label: 'Oui' }, { id: 'non', from: 'encore-soif', to: 'fin', label: 'Non' },
  ],
};
const plain = (lines) => lines.map((segments) => segments.map(({ text }) => text).join(''));

test('chaque recette du recueil respecte les conventions', async (t) => {
  const contract = await readContract(root, APP);
  for (const recipe of recipes) {
    await t.test(recipe.title, () => {
      assert.deepEqual(validate(recipe, contract.components.schemas.Recipe, contract), []);
      assert.deepEqual(findRecipeIssues(recipe), []);
      const layout = layoutRecipe(recipe);
      assert.equal(layout.crossings, 0, 'une flèche ou un libellé recouvre autre chose');
      // Au-delà, le schéma serait réduit au point de devenir difficile à lire sur sa page A4.
      assert.ok(layout.width <= 1290 && layout.height <= 860, `schéma trop grand : ${layout.width} x ${layout.height}`);
      const texts = listTexts(recipe);
      for (const { path: edited } of recipe.edits) assert.ok(texts.has(edited), `edits cite un texte absent : ${edited}`);
    });
  }
  for (const annex of annexes) assert.deepEqual(validate(annex, contract.components.schemas.Annex, contract), []);
});

test('signale une recette qui s’écarte des conventions', () => {
  assert.deepEqual(findRecipeIssues(SAMPLE), []);
  const broken = structuredClone(SAMPLE);
  broken.nodes[3].column = 2;
  broken.nodes[1].supplies = [{ id: 'glace', quantity: '2' }];
  delete broken.flows[4].label;
  const issues = findRecipeIssues(broken).join('\n');
  assert.match(issues, /case déjà prise/);
  assert.match(issues, /« glace » doit citer un ingrédient, ou donner une quantité/);
  assert.match(issues, /« eau » doit être utilisé par une seule étape/);
  assert.match(issues, /réponses nommées/);
});

test('garde le texte d’origine des textes modifiés', () => {
  const once = setText(SAMPLE, 'nodes.verser.label', 'Servir');
  const twice = setText(once, 'nodes.verser.label', 'Remplir');
  assert.equal(SAMPLE.nodes[1].label, 'Verser');
  assert.deepEqual(twice.edits, [{ path: 'nodes.verser.label', original: 'Verser' }]);
  assert.deepEqual(setText(twice, 'nodes.verser.label', 'Verser').edits, []);
  assert.throws(() => setText(SAMPLE, 'nodes.absent.label', 'x'), /introuvable/);
});

test('compare deux versions et distingue les textes de l’utilisateur', () => {
  const before = setText(SAMPLE, 'nodes.verser.label', 'Servir');
  const after = structuredClone(before);
  after.nodes[1].label = 'Remplir';
  after.flows.pop();
  after.nodes[2].column = 9;
  assert.deepEqual(compareTexts(before, after), [
    { path: 'nodes.verser.label', before: 'Servir', after: 'Remplir', editedByUser: true },
    { path: 'flows.non.label', before: 'Non', after: undefined, editedByUser: false },
  ]);
});

test('affiche chaque ingrédient avec sa quantité, en bon français', () => {
  const line = (ingredient) => {
    const recipe = { ingredients: [{ id: 'x', ...ingredient }] };
    return plain(supplyLines(recipe, { id: 'n', supplies: [{ id: 'x', ingredient: 'x' }] }))[0];
  };
  assert.equal(line({ quantity: '150 g', measure: 'environ 15 c. à soupe', name: 'farine' }), '150 g de farine (≈ 15 c. à soupe)');
  assert.equal(line({ quantity: '1 c. à soupe', name: 'huile' }), '1 c. à soupe d’huile');
  assert.equal(line({ quantity: '200 g', name: 'haricots' }), '200 g de haricots');
  assert.equal(line({ quantity: '4', name: 'œufs' }), '4 œufs');
  assert.equal(line({ quantity: '2 petites (250 g)', name: 'pommes' }), '2 petites pommes (250 g)');
  assert.equal(line({ quantity: 'selon l’envie', name: 'garniture' }), 'garniture : selon l’envie');
});

test('le schéma s’adapte à la longueur des libellés', () => {
  const long = 'Verser très lentement toute l’eau dans le plus grand verre';
  const before = layoutRecipe(SAMPLE);
  const after = layoutRecipe(setText(SAMPLE, 'nodes.verser.label', long));
  const box = after.shapes.get('verser');
  const { title } = after.texts.get('verser');
  assert.ok(box.height > before.shapes.get('verser').height);
  assert.equal(plain(title.map(({ segments }) => segments)).join(' ').replaceAll('\u00a0', ' '), long);
  for (const { width } of title) assert.ok(width <= box.width - 38, 'le texte dépasse de sa boîte');
  assert.equal(after.crossings, 0);
});

test('coupe les textes, écrit les durées et suit les parallélismes', () => {
  const lines = (text, width) => plain(wrap([{ text, path: 'x' }], width, 12).map(({ segments }) => segments));
  assert.deepEqual(lines('un deux trois', measureText('un deux ', 12)), ['un deux', 'trois']);
  assert.deepEqual(lines('Encore un ?', measureText('Encore un', 12)), ['Encore', 'un\u00a0?']);
  assert.deepEqual([5, 60, 90, 125].map(formatMinutes), ['5 min', '1 h', '1 h 30', '2 h 05']);
  assert.deepEqual(nextSteps(recipes.find(({ id }) => id === 'crepes-sucrees'), 'ouvrir-preparation').map(({ id }) => id), ['melanger', 'fondre']);
});

test('l’export standard ne contient que la norme BPMN, l’export Camunda ajoute le reste', () => {
  const standard = exportBpmn(SAMPLE, 'standard');
  assert.match(standard, /name="Essai &lt;1&gt; &amp; &quot;2&quot;"/);
  assert.match(standard, /<bpmn:manualTask id="Node_verser" name="1. Verser&#10;sans déborder">/);
  assert.match(standard, /<bpmn:text>1 l d’eau<\/bpmn:text>/);
  assert.doesNotMatch(standard, /bpmn:(lane|participant|collaboration)/);
  assert.doesNotMatch(standard, /camunda|zeebe|bioc|color|modeler/);

  const camunda = exportBpmn(SAMPLE, 'camunda');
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
  await model.editText('annexes', 'mesures', 'entries.cafe.term', 'Établi');
  assert.equal(model.state.publication.pending, true);
  await model.publish();
  assert.equal(model.state.publication.pending, false);
  assert.equal(git('show', '--name-only', '--format=%s', 'origin/essai').trim(), `data(${APP}): enregistre les modifications\n\ndata/${APP}/annexes.json`);
  assert.match(git('status', '--porcelain'), /A {2}autre\.txt/);

  git('remote', 'set-url', 'origin', path.join(folder, 'absent'));
  await model.editText('annexes', 'mesures', 'entries.cafe.term', 'Billot');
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
