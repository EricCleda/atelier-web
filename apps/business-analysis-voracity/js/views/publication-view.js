import { el, render } from '../../../../shared/views/dom/dom.js';

/** Bandeau visible quand des textes ne sont pas encore sur GitHub, ou si l'envoi est impossible. */
export function renderPublication(container, { publication, failure, isSending, onPublish }) {
  const { pending, error } = publication;
  if (error) return render(container, el('p', { class: 'muted' }, error.message));
  if (!pending) return render(container);
  render(
    container,
    el('p', { role: 'status' }, isSending ? 'Envoi sur GitHub…' : 'Des textes enregistrés ici ne sont pas encore sur GitHub.'),
    el('button', { type: 'button', disabled: isSending, on: { click: onPublish } }, 'Envoyer sur GitHub'),
    failure && el('p', { class: 'error', role: 'alert' }, failure.message),
  );
}
