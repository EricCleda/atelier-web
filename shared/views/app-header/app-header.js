import { el } from '../dom/dom.js';

/**
 * En-tête commun. Les liens placés dans l'élément deviennent la navigation.
 *
 * @example
 * <app-header heading="Idées"><a href="../admin/">Administration</a></app-header>
 */
class AppHeader extends HTMLElement {
  connectedCallback() {
    if (this.querySelector('.app-header__title')) return;
    const links = [...this.children];
    this.replaceChildren(
      el('p', { class: 'app-header__title' }, this.getAttribute('heading') ?? document.title),
      el('nav', { class: 'app-header__nav', 'aria-label': 'Navigation principale' }, links),
    );
  }
}

customElements.define('app-header', AppHeader);
