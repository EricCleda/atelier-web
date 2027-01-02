/**
 * Conventions communes à toutes les recettes. Voir docs/recettes-bpmn.md.
 *
 * @typedef {object} RecipeNode
 * @property {string} id
 * @property {'start'|'task'|'decision'|'parallel'|'end'} type
 * @property {number} line      Ligne du schéma, à partir de 0
 * @property {number} row       Rang dans la ligne, pour les chemins menés de front
 * @property {number} column    Colonne dans la ligne, à partir de 0
 * @property {'prepare'|'mix'|'cook'|'rest'|'assemble'} [activity] Nature d'une étape, qui donne sa couleur
 * @property {string} [label]
 * @property {string} [note]    Précision affichée sous le libellé : durée, température, manière
 * @property {string} [details] Explication de la présentation textuelle
 * @property {Supply[]} [supplies] Ce que l'étape utilise, toujours avec une quantité
 *
 * @typedef {{id: string, ingredient: string}|{id: string, quantity: string, name: string}} Supply
 * @typedef {{id: string, from: string, to: string, label?: string}} Flow
 * @typedef {{id: string, group?: string, quantity: string, measure?: string, name: string}} Ingredient
 * @typedef {{id: string, title: string, summary: string, servings: string, difficulty?: string,
 *   times?: {preparation: number, cooking: number, rest: number}, equipment: {id: string, text: string}[],
 *   groups: {id: string, title: string}[], ingredients: Ingredient[], nodes: RecipeNode[], flows: Flow[],
 *   tips: {id: string, text: string}[], edits: import('./texts.js').Edit[]}} Recipe
 *
 * @typedef {{text: string, path: string, bold?: boolean}} Segment Morceau de texte et chemin du texte à modifier
 */

const LABELLED = ['start', 'task', 'decision', 'end'];

/** Quantités suivies de « de » : 150 g de farine, 1 c. à soupe d'huile, mais 4 œufs. */
const UNIT = /(?:^|[\s\d])(?:mg|g|kg|ml|cl|dl|l|c\. à (?:soupe|café)|(?:pincée|sachet|gousse|tranche|feuille|branche|botte|verre|tasse|louche|boîte|poignée)s?)$/i;
const ELISION = /^(?:[aeiouyœæàâéèêëîïôû]|h(?!aricot|areng|omard|oumous|achis))/i;

/** Numéro de chaque étape : le même dans le schéma, le texte et les exports. */
export function stepNumbers(recipe) {
  return new Map(recipe.nodes.filter(({ type }) => type === 'task').map(({ id }, index) => [id, index + 1]));
}

/**
 * Ce qu'une étape utilise, prêt à afficher : « 150 g » « de farine » « (≈ 15 c. à soupe) ».
 * @returns {Segment[][]} Une ligne par élément utilisé
 */
export function supplyLines(recipe, node) {
  return (node.supplies ?? []).map((supply) => {
    if (!supply.ingredient) {
      const path = `nodes.${node.id}.supplies.${supply.id}`;
      return [
        { text: supply.quantity, path: `${path}.quantity`, bold: true },
        { text: ` ${supply.name}`, path: `${path}.name` },
      ];
    }
    return ingredientLine(recipe.ingredients.find(({ id }) => id === supply.ingredient));
  });
}

/** @param {Ingredient} ingredient @returns {Segment[]} */
function ingredientLine({ id, quantity, measure, name }) {
  const path = (property) => `ingredients.${id}.${property}`;
  // « 2 petites (250 g) » + « pommes » se lit mieux « 2 petites pommes (250 g) ».
  const [, amount, aside] = /^(.*?)(?:\s*\((.*)\))?$/.exec(quantity);
  if (!/^[\d½⅓⅔¼¾]/.test(amount)) {
    return [{ text: name, path: path('name') }, { text: ` : ${quantity}`, path: path('quantity'), bold: true }];
  }
  const link = UNIT.test(amount) ? (ELISION.test(name) ? 'd’' : 'de ') : '';
  return [
    { text: amount, path: path('quantity'), bold: true },
    { text: ` ${link}${name}`, path: path('name') },
    ...(aside ? [{ text: ` (${aside})`, path: path('quantity') }] : []),
    ...(measure ? [{ text: ` (${measure.replace(/^environ /, '≈ ')})`, path: path('measure') }] : []),
  ];
}

export function formatMinutes(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`;
}

/** Éléments directement atteints depuis un élément, en traversant les parallélismes. */
export function nextSteps(recipe, id, visited = new Set()) {
  if (visited.has(id)) return [];
  visited.add(id);
  const node = recipe.nodes.find((candidate) => candidate.id === id);
  if (node.type !== 'parallel') return [node];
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
  const unique = (list, name) => check(new Set(list.map(({ id }) => id)).size === list.length, `identifiants en double dans « ${name} »`);

  for (const list of ['nodes', 'flows', 'groups', 'ingredients', 'equipment', 'tips']) unique(recipe[list], list);
  for (const type of ['start', 'end']) {
    check(recipe.nodes.filter((node) => node.type === type).length === 1, `il faut exactement un élément « ${type} »`);
  }
  for (const { id, from, to } of recipe.flows) check(nodes.has(from) && nodes.has(to), `flux « ${id} » vers un élément inconnu`);
  for (const { id, group } of recipe.ingredients) {
    const known = recipe.groups.length === 0 ? group === undefined : recipe.groups.some((candidate) => candidate.id === group);
    check(known, `l’ingrédient « ${id} » a un groupe inconnu ou manquant`);
  }
  if (issues.length > 0) return issues; // la suite suppose des références correctes

  const cells = new Set();
  for (const node of recipe.nodes) {
    const incoming = recipe.flows.filter(({ to }) => to === node.id);
    const outgoing = recipe.flows.filter(({ from }) => from === node.id);
    const cell = `${node.line}/${node.row}/${node.column}`;
    const isTask = node.type === 'task';
    check(!cells.has(cell), `« ${node.id} » occupe une case déjà prise (${cell})`);
    cells.add(cell);

    check(LABELLED.includes(node.type) === Boolean(node.label), `« ${node.id} » : libellé ${node.label ? 'inutile' : 'manquant'}`);
    check(isTask === Boolean(node.activity), `« ${node.id} » : une étape, et elle seule, a une nature (activity)`);
    check(!isTask || node.details, `l’étape « ${node.id} » n’a pas d’explication`);
    check(isTask || (!node.note && !node.supplies), `« ${node.id} » : seule une étape a une précision et des ingrédients`);
    check(node.type === 'start' ? incoming.length === 0 : incoming.length > 0, `« ${node.id} » : entrées incorrectes`);
    check(node.type === 'end' ? outgoing.length === 0 : outgoing.length > 0, `« ${node.id} » : sorties incorrectes`);

    if (node.type === 'decision') {
      check(outgoing.length > 1 && outgoing.every(({ label }) => label), `la question « ${node.id} » doit avoir au moins deux réponses nommées`);
    } else if (node.type === 'parallel') {
      check((incoming.length > 1) !== (outgoing.length > 1), `« ${node.id} » doit ouvrir ou fermer un parallélisme, pas les deux`);
    } else {
      check(outgoing.length <= 1, `« ${node.id} » : séparez les chemins avec un losange`);
    }
    unique(node.supplies ?? [], `supplies de ${node.id}`);
    for (const { id, ingredient, quantity, name } of node.supplies ?? []) {
      check(ingredient ? !quantity && !name : quantity && name, `« ${node.id} » : « ${id} » doit citer un ingrédient, ou donner une quantité et un nom`);
      check(!ingredient || recipe.ingredients.some((candidate) => candidate.id === ingredient), `« ${node.id} » : ingrédient inconnu « ${ingredient} »`);
    }
  }
  for (const { id } of recipe.ingredients) {
    const uses = recipe.nodes.flatMap(({ supplies = [] }) => supplies).filter(({ ingredient }) => ingredient === id).length;
    // Repris entier dans deux étapes, un ingrédient afficherait deux fois sa quantité totale.
    check(uses === 1, `l’ingrédient « ${id} » doit être utilisé par une seule étape (ici ${uses}) ; sinon, le diviser`);
  }
  return issues;
}
