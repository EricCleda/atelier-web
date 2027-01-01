import assert from 'node:assert/strict';
import test from 'node:test';
import { IdeasModel } from '../apps/idees/js/models/ideas-model.js';

// L'enregistrement réel est vérifié dans api.test.js.
const fakeApi = { call: async (operationId, { body }) => ({ ...body, id: crypto.randomUUID() }) };

test('refuse une idée sans titre et filtre par texte', async () => {
  const model = new IdeasModel(fakeApi);
  await model.add({ title: '  ' });
  await model.add({ title: 'Agenda', note: 'rendez-vous' });
  assert.equal(model.state.ideas.length, 1);
  model.search('RENDEZ');
  assert.equal(model.visibleIdeas.length, 1);
  model.search('autre');
  assert.equal(model.visibleIdeas.length, 0);
});

test('ne change rien à l’écran si l’enregistrement échoue', async () => {
  const model = new IdeasModel({ call: () => Promise.reject(new Error('refusé')) });
  await assert.rejects(model.add({ title: 'Agenda' }), /refusé/);
  assert.deepEqual(model.state.ideas, []);
});
