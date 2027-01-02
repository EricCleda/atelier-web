/**
 * Largeur des textes du schéma, calculée sans navigateur : le schéma affiché, le
 * PDF, les fichiers BPMN et les tests ont ainsi exactement les mêmes dimensions.
 *
 * Largeurs en millièmes de la taille du texte, pour Arial et les polices de mêmes
 * proportions (Helvetica, Liberation Sans), choisies car présentes presque partout.
 */
const REGULAR = widths([
  [191, "'"],
  [222, "ijl‘’"],
  [260, "|"],
  [278, " !,./:;I[\\]ftÎÏîï" + '\u00a0'],
  [333, "()-`r·“”"],
  [334, "{}"],
  [355, "\""],
  [389, "*"],
  [400, "°"],
  [469, "^"],
  [500, "Jcksvxyzç"],
  [549, "≈"],
  [556, "#$0123456789?L_abdeghnopqu«»àâäèéêëñôöùûü–€"],
  [584, "+<=>~×"],
  [611, "FTZ"],
  [667, "&ABEKPSVXYÀÂÄÈÉÊË"],
  [722, "CDHNRUwÇÙÛÜ"],
  [778, "GOQÔÖ"],
  [833, "Mm"],
  [834, "½¼¾⅓⅔"],
  [889, "%"],
  [944, "Wœ"],
  [1000, "Œ—…"],
  [1015, "@"],
]);
const BOLD = widths([
  [238, "'"],
  [278, " ,./I\\ijlÎÏîï‘’" + '\u00a0'],
  [280, "|"],
  [333, "!()-:;[]`ft·"],
  [389, "*r{}"],
  [400, "°"],
  [474, "\""],
  [500, "z“”"],
  [549, "≈"],
  [556, "#$0123456789J_aceksvxy«»àâäçèéêë–€"],
  [584, "+<=>^~×"],
  [611, "?FLTZbdghnopquñôöùûü"],
  [667, "EPSVXYÈÉÊË"],
  [722, "&ABCDHKNRUÀÂÄÇÙÛÜ"],
  [778, "GOQwÔÖ"],
  [833, "M"],
  [834, "½¼¾⅓⅔"],
  [889, "%m"],
  [944, "Wœ"],
  [975, "@"],
  [1000, "Œ—…"],
]);
/** Largeur prudente d'un caractère absent des tables. */
const UNKNOWN = 800;

/** @returns {number} Largeur dans l'unité de « size » */
export function measureText(text, size, bold = false) {
  const table = bold ? BOLD : REGULAR;
  return ([...text].reduce((total, character) => total + (table.get(character) ?? UNKNOWN), 0) * size) / 1000;
}

function widths(groups) {
  return new Map(groups.flatMap(([width, characters]) => [...characters].map((character) => [character, width])));
}
