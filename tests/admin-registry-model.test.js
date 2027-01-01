import assert from 'node:assert/strict';
import test from 'node:test';
import { RegistryModel } from '../apps/admin/js/models/registry-model.js';

const unit = (id, kind, type, name = id) => ({ id, kind, type, name, description: '' });
const model = new RegistryModel({
  units: [
    unit('apps/a', 'app', 'apps'),
    unit('apps/b', 'app', 'apps'),
    unit('views/v', 'component', 'views', 'En-tête'),
    unit('styles/s', 'component', 'styles'),
  ],
  dependencies: [
    { from: 'apps/a', to: 'views/v', via: 'code' },
    { from: 'views/v', to: 'styles/s', via: 'style' },
    { from: 'apps/b', to: 'apps/a', via: 'link' },
  ],
  issues: [],
});
const ids = (units) => units.map(({ id }) => id);

test('donne les relations directes dans les deux sens', () => {
  assert.deepEqual(ids(model.dependenciesOf('apps/a')), ['views/v']);
  assert.deepEqual(ids(model.dependentsOf('apps/a')), ['apps/b']);
});

test('l’impact suit les effets indirects et ignore les liens', () => {
  assert.deepEqual(ids(model.impactOf('styles/s')), ['apps/a', 'views/v']);
});

test('filtre les composants sans tenir compte des accents', () => {
  assert.deepEqual(ids(model.components({ text: 'en-tete' })), ['views/v']);
  assert.deepEqual(ids(model.components({ type: 'styles' })), ['styles/s']);
});

test('classe les relations en trois groupes', () => {
  assert.deepEqual(model.relationsByKind().map(({ relations }) => relations.length), [1, 1, 1]);
});
