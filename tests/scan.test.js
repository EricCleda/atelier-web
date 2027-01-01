import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { extractReferences, findArchitectureIssues, scanRepository } from '../tools/lib/scan.js';

const targets = (source, extension) => extractReferences(source, extension).map(({ target }) => target);

test('lit toutes les formes d’import JavaScript et ignore les commentaires', () => {
  const source = `
    import { a,
      b } from './a.js';
    import './b.js';
    export * from './c.js';
    const d = await import('./d.js');
    // import './non.js';
    /** @type {import('./non.js').T} */
  `;
  assert.deepEqual(targets(source, '.js').sort(), ['./a.js', './b.js', './c.js', './d.js']);
});

test('lit les références CSS et HTML', () => {
  assert.deepEqual(targets(`@import url('./a.css'); @import "./b.css";`, '.css'), ['./a.css', './b.css']);
  const html = '<link rel="stylesheet" href="../a.css"><script type="module" src="./b.js"></script><!-- <a href="../non/"> --><a href="../c/">C</a>';
  assert.deepEqual(extractReferences(html, '.html'), [
    { target: '../a.css', via: 'style' },
    { target: './b.js', via: 'code' },
    { target: '../c/', via: 'link' },
  ]);
});

test('signale les boucles et les composants qui dépendent d’une application', () => {
  const units = [
    { id: 'apps/a', kind: 'app' },
    { id: 'views/b', kind: 'component' },
    { id: 'views/c', kind: 'component' },
  ];
  const issues = findArchitectureIssues(units, [
    { from: 'views/b', to: 'views/c', via: 'code' },
    { from: 'views/c', to: 'views/b', via: 'code' },
    { from: 'views/b', to: 'apps/a', via: 'code' },
  ]);
  assert.equal(issues.length, 2);
});

test('accepte une boucle de simples liens entre applications', () => {
  const units = [{ id: 'apps/a', kind: 'app' }, { id: 'apps/b', kind: 'app' }];
  const links = [{ from: 'apps/a', to: 'apps/b', via: 'link' }, { from: 'apps/b', to: 'apps/a', via: 'link' }];
  assert.deepEqual(findArchitectureIssues(units, links), []);
});

test('le dépôt respecte ses propres règles', async () => {
  const { issues } = await scanRepository(path.resolve(import.meta.dirname, '..'));
  assert.deepEqual(issues, []);
});
