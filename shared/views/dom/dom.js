/**
 * Crée un élément HTML.
 * Les textes sont ajoutés comme texte, jamais interprétés comme du HTML.
 *
 * @example el('button', { type: 'button', on: { click: save } }, 'Enregistrer')
 * @param {string} tag
 * @param {Record<string, any>} [attributes] Attributs HTML ; « on » reçoit les écouteurs.
 * @param {...(Node|string|number|null|false|undefined|Array)} children
 * @returns {HTMLElement}
 */
export function el(tag, attributes, ...children) {
  return fill(document.createElement(tag), attributes, children);
}

/**
 * Crée un élément SVG. Mêmes paramètres que el().
 * @returns {SVGElement}
 */
export function svg(tag, attributes, ...children) {
  return fill(document.createElementNS('http://www.w3.org/2000/svg', tag), attributes, children);
}

function fill(element, { on = {}, ...attributes } = {}, children) {
  for (const [name, value] of Object.entries(attributes)) {
    if (value === false || value == null) continue;
    element.setAttribute(name, value === true ? '' : value);
  }
  for (const [event, listener] of Object.entries(on)) element.addEventListener(event, listener);
  element.append(...clean(children));
  return element;
}

/**
 * Remplace le contenu d'un élément. Accepte les mêmes enfants que el().
 * @param {Element} container
 * @param {...any} children
 */
export function render(container, ...children) {
  container.replaceChildren(...clean(children));
}

/** Aplatit les listes et retire les enfants absents (condition && élément). */
function clean(children) {
  return children.flat().filter((child) => child !== null && child !== undefined && child !== false);
}
