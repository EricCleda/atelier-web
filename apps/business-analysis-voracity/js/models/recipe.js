/**
 * Conventions communes à toutes les recettes. Voir docs/recettes-bpmn.md.
 *
 * @typedef {object} RecipeNode
 * @property {string} id
 * @property {'start'|'task'|'timer'|'decision'|'merge'|'parallel'|'end'} type
 * @property {string} lane      Un des LANES
 * @property {number} column    Colonne de la grille, à partir de 0
 * @property {number} [row]     Rang dans le couloir, 0 par défaut
 * @property {string} [label]
 * @property {string} [details] Explication de la présentation textuelle
 * @property {number} [minutes] Durée d'une attente
 * @property {string[]} [ingredients]
 *
 * @typedef {{id: string, from: string, to: string, label?: string}} Flow
 * @typedef {{id: string, quantity: string, name: string}} Ingredient
 * @typedef {{id: string, title: string, summary: string, servings: string, difficulty: string,
 *   times: {preparation: number, cooking: number, rest: number}, equipment: {id: string, text: string}[],
 *   ingredients: Ingredient[], nodes: RecipeNode[], flows: Flow[], tips: {id: string, text: string}[],
 *   edits: import('./texts.js').Edit[]}} Recipe
 */

/** Couloirs, de haut en bas. Leurs noms sont dans l'annexe LANES_ANNEX. */
export const LANES = ['work', 'heat', 'table'];
export const LANES_ANNEX = 'postes';

const LABELLED = ['start', 'task', 'timer', 'decision', 'end'];

/** Numéro de chaque étape : le même dans le schéma, le texte et les exports. */
export function stepNumbers(recipe) {
  return new Map(recipe.nodes.filter(({ type }) => type === 'task').map(({ id }, index) => [id, index + 1]));
}

/** Libellé affiché d'un élément : « 3. Verser le lait » ou « Laisser reposer (30 min) ». */
export function displayLabel(node, numbers) {
  if (node.type === 'task') return `${numbers.get(node.id)}. ${node.label}`;
  if (node.type === 'timer') return `${node.label} (${formatMinutes(node.minutes)})`;
  return node.label ?? '';
}

/** Ingrédients utilisés par une étape. @returns {Ingredient[]} */
export function ingredientsOf(recipe, node) {
  return (node.ingredients ?? []).map((id) => recipe.ingredients.find((ingredient) => ingredient.id === id));
}

/** Noms des couloirs, lus dans les annexes. @returns {Record<string, string>} */
export function laneNames(annexes) {
  const entries = annexes.find(({ id }) => id === LANES_ANNEX)?.entries ?? [];
  return Object.fromEntries(LANES.map((lane) => [lane, entries.find(({ id }) => id === lane)?.term ?? lane]));
}

export function formatMinutes(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`;
}

/** Éléments directement atteints depuis un élément, en traversant jonctions et parallélismes. */
export function nextSteps(recipe, id, visited = new Set()) {
  if (visited.has(id)) return [];
  visited.add(id);
  const node = recipe.nodes.find((candidate) => candidate.id === id);
  if (!['merge', 'parallel'].includes(node.type)) return [node];
  return recipe.flows.filter(({ from }) => from === id).flatMap(({ to }) => nextSteps(recipe, to, visited));
}

/**
 * Vérifie qu'une recette respecte les conventions du recueil.
 * @param {Recipe} recipe
 * @returns {string[]} Messages d'anomalie
 */
export function findRecipeIssues(recipe) {
  const issues = [];
  const check = (valid, message) => valid || issues.push(message);
  const nodes = new Map(recipe.nodes.map((node) => [node.id, node]));

  for (const list of ['nodes', 'flows', 'ingredients', 'equipment', 'tips']) {
    const ids = recipe[list].map(({ id }) => id);
    check(new Set(ids).size === ids.length, `identifiants en double dans « ${list} »`);
  }
  for (const type of ['start', 'end']) {
    check(recipe.nodes.filter((node) => node.type === type).length === 1, `il faut exactement un élément « ${type} »`);
  }
  for (const { id, from, to } of recipe.flows) check(nodes.has(from) && nodes.has(to), `flux « ${id} » vers un élément inconnu`);
  if (issues.length > 0) return issues; // la suite suppose des références correctes

  const cells = new Set();
  for (const node of recipe.nodes) {
    const incoming = recipe.flows.filter(({ to }) => to === node.id);
    const outgoing = recipe.flows.filter(({ from }) => from === node.id);
    const cell = `${node.lane}/${node.row ?? 0}/${node.column}`;
    check(!cells.has(cell), `« ${node.id} » occupe une case déjà prise (${cell})`);
    cells.add(cell);

    check(LABELLED.includes(node.type) === Boolean(node.label), `« ${node.id} » : libellé ${node.label ? 'inutile' : 'manquant'}`);
    check(node.type !== 'task' || node.details, `l’étape « ${node.id} » n’a pas d’explication`);
    check((node.type === 'timer') === (node.minutes !== undefined), `« ${node.id} » : seule une attente a une durée, et toujours`);
    check(node.type === 'start' ? incoming.length === 0 : incoming.length > 0, `« ${node.id} » : entrées incorrectes`);
    check(node.type === 'end' ? outgoing.length === 0 : outgoing.length > 0, `« ${node.id} » : sorties incorrectes`);

    if (node.type === 'decision') {
      check(outgoing.length > 1 && outgoing.every(({ label }) => label), `la question « ${node.id} » doit avoir au moins deux réponses nommées`);
      check(incoming.length === 1, `la question « ${node.id} » doit être précédée d’une jonction`);
    } else if (node.type === 'merge') {
      check(incoming.length > 1 && outgoing.length === 1, `la jonction « ${node.id} » doit réunir plusieurs chemins`);
    } else if (node.type === 'parallel') {
      check((incoming.length > 1) !== (outgoing.length > 1), `« ${node.id} » doit ouvrir ou fermer un parallélisme, pas les deux`);
    } else {
      // Plusieurs flux sur une étape sont permis par BPMN, mais leur sens échappe aux débutants.
      check(incoming.length <= 1 && outgoing.length <= 1, `« ${node.id} » : réunissez ou séparez les chemins avec un losange`);
    }
    for (const id of node.ingredients ?? []) {
      check(node.type === 'task' && recipe.ingredients.some((ingredient) => ingredient.id === id), `« ${node.id} » : ingrédient inconnu « ${id} »`);
    }
  }
  for (const { id } of recipe.ingredients) {
    check(recipe.nodes.some((node) => node.ingredients?.includes(id)), `l’ingrédient « ${id} » n’est utilisé par aucune étape`);
  }
  return issues;
}
