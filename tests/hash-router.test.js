import assert from 'node:assert/strict';
import test from 'node:test';
import { parseHash } from '../shared/controllers/hash-router/hash-router.js';

test('sépare la route et ses paramètres', () => {
  assert.deepEqual(parseHash('#/dependances/views%2Fdom'), { route: 'dependances', parameters: ['views/dom'] });
  assert.deepEqual(parseHash(''), { route: '', parameters: [] });
});
