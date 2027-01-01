import assert from 'node:assert/strict';
import test from 'node:test';
import { IdeasModel } from '../apps/idees/js/models/ideas-model.js';
import { createStorage } from '../shared/services/storage/storage.js';

function memoryStorage() {
  const values = new Map();
  return createStorage('test', {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  });
}

test('ajoute, fait avancer, enregistre et supprime une idée', () => {
  const storage = memoryStorage();
  const model = new IdeasModel(storage);
  let changes = 0;
  model.subscribe(() => changes++);

  model.add({ title: ' Minuteur ' });
  const [{ id }] = model.state.ideas;
  model.setStage(id, 'En cours');
  assert.deepEqual(new IdeasModel(storage).state.ideas, [{ id, title: 'Minuteur', note: '', stage: 'En cours' }]);

  model.remove(id);
  assert.equal(model.state.ideas.length, 0);
  assert.equal(changes, 3);
});

test('refuse une idée sans titre et filtre par texte', () => {
  const model = new IdeasModel(memoryStorage());
  model.add({ title: '  ' });
  model.add({ title: 'Agenda', note: 'rendez-vous' });
  model.search('RENDEZ');
  assert.equal(model.visibleIdeas.length, 1);
  model.search('autre');
  assert.equal(model.visibleIdeas.length, 0);
});
