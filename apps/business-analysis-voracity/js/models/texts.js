/**
 * Textes modifiables d'une recette ou d'une annexe.
 *
 * Chaque texte a un chemin stable, fondé sur les identifiants et non sur les
 * positions : « nodes.cuire.label ». « edits » garde le texte d'origine de chaque
 * texte modifié dans l'application, pour qu'une révision du schéma le respecte.
 *
 * @typedef {{path: string, original: string|number}} Edit
 */

/** Propriétés structurelles : elles ne sont jamais modifiables comme un texte. */
const STRUCTURE = new Set(['id', 'edits', 'type', 'lane', 'activity', 'line', 'row', 'column', 'from', 'to', 'ingredient', 'group', 'symbol', 'order', 'difficulty']);

/** @returns {string|number|undefined} */
export function getText(item, path) {
  return path.split('.').reduce((value, key) => child(value, key), item);
}

/** Copie de « item » avec un texte remplacé ; « edits » est tenu à jour. */
export function setText(item, path, value) {
  const original = getText(item, path);
  if (original === undefined) throw new Error(`Texte introuvable : ${path}. Rechargez la page.`);
  const copy = structuredClone(item);
  const keys = path.split('.');
  const last = keys.pop();
  keys.reduce(child, copy)[last] = value;

  const known = copy.edits.find((edit) => edit.path === path);
  const reference = known ? known.original : original;
  copy.edits = copy.edits.filter((edit) => edit !== known);
  if (value !== reference) copy.edits.push({ path, original: reference });
  return copy;
}

/** @returns {Edit|undefined} */
export function findEdit(item, path) {
  return item.edits.find((edit) => edit.path === path);
}

/** @returns {Map<string, string|number>} Tous les textes, par chemin */
export function listTexts(item) {
  const texts = new Map();
  const visit = (value, path) => {
    if (Array.isArray(value)) {
      // Comparée, une ancienne version peut contenir de simples listes d'identifiants.
      for (const entry of value) if (entry?.id) visit(entry, [...path, entry.id]);
    } else if (value && typeof value === 'object') {
      for (const [key, entry] of Object.entries(value)) if (!STRUCTURE.has(key)) visit(entry, [...path, key]);
    } else if (value !== undefined) {
      texts.set(path.join('.'), value);
    }
  };
  visit(item, []);
  return texts;
}

/**
 * Textes changés ou retirés entre deux versions d'un même élément.
 * @returns {{path: string, before: string|number, after: string|number|undefined, editedByUser: boolean}[]}
 */
export function compareTexts(before, after) {
  const next = listTexts(after);
  return [...listTexts(before)]
    .filter(([path, text]) => next.get(path) !== text)
    .map(([path, text]) => ({ path, before: text, after: next.get(path), editedByUser: findEdit(before, path) !== undefined }));
}

function child(value, key) {
  if (Array.isArray(value)) return value.find((entry) => entry.id === key);
  return value && Object.hasOwn(value, key) ? value[key] : undefined;
}
