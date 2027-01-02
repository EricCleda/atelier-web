/**
 * npm run textes [-- <version>] : compare les textes des recettes et annexes avec
 * une version Git (HEAD par défaut), et signale ceux que l'utilisateur avait modifiés.
 */
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { compareTexts } from '../apps/business-analysis-voracity/js/models/texts.js';

const root = path.resolve(import.meta.dirname, '..');
const version = process.argv[2] ?? 'HEAD';
let changes = 0;

for (const file of ['recipes', 'annexes'].map((name) => `data/business-analysis-voracity/${name}.json`)) {
  const before = JSON.parse(execFileSync('git', ['show', `${version}:${file}`], { cwd: root, encoding: 'utf8' }));
  const after = JSON.parse(await readFile(path.join(root, file), 'utf8'));
  for (const item of before) {
    const next = after.find(({ id }) => id === item.id);
    if (!next) {
      changes++;
      console.log(`\n${item.title} (${item.id}) : supprimé`);
      continue;
    }
    for (const change of compareTexts(item, next)) {
      changes++;
      console.log(`\n${item.title} > ${change.path}${change.editedByUser ? '  [MODIFIÉ PAR L’UTILISATEUR]' : ''}`);
      console.log(`  avant : ${change.before}`);
      console.log(`  après : ${change.after ?? '(retiré)'}`);
    }
  }
}
console.log(`\n${changes} texte(s) changé(s) ou retiré(s) depuis ${version}`);
