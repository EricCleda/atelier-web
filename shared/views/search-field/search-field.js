import { el } from '../dom/dom.js';

let count = 0;

/**
 * Champ de recherche. Émet « search » avec le texte saisi dans event.detail.
 *
 * @example <search-field label="Rechercher une idée"></search-field>
 */
class SearchField extends HTMLElement {
  connectedCallback() {
    if (this.querySelector('input')) return;
    const id = `search-field-${++count}`;
    const input = el('input', { id, type: 'search', autocomplete: 'off' });
    input.addEventListener('input', () => {
      this.dispatchEvent(new CustomEvent('search', { detail: input.value.trim(), bubbles: true }));
    });
    this.append(el('label', { for: id }, this.getAttribute('label') ?? 'Rechercher'), input);
  }
}

customElements.define('search-field', SearchField);
