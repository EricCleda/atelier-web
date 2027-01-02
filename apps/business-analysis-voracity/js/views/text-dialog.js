import { el, render } from '../../../../shared/views/dom/dom.js';

/**
 * Ouvre la fenêtre de modification d'un texte.
 * @param {object} options
 * @param {string|number} options.value
 * @param {string|number} [options.original] Texte d'origine, si le texte a déjà été modifié
 * @param {string} [options.note]
 * @param {(value: string|number) => Promise<void>} options.onSave
 * @param {() => void} options.onClose
 */
export function openTextDialog({ value, original, note, onSave, onClose }) {
  const isNumber = typeof value === 'number';
  const field = isNumber
    ? el('input', { id: 'text-value', type: 'number', min: 0, step: 1, required: true, value })
    : el('textarea', { id: 'text-value', rows: 4, required: true }, value);
  const failure = el('p', { class: 'error', role: 'alert' });
  const saveButton = el('button', {}, 'Enregistrer');

  const submit = async (event) => {
    event.preventDefault();
    const next = isNumber ? field.valueAsNumber : field.value.trim();
    if (next === '') return render(failure, 'Saisissez un texte, ou annulez.');
    saveButton.disabled = true; // un double clic enverrait deux modifications
    try {
      if (next !== value) await onSave(next);
      dialog.close();
    } catch (error) {
      render(failure, error.message);
    }
    saveButton.disabled = false;
  };
  const dialog = el(
    'dialog',
    {
      class: 'text-dialog',
      on: {
        close: () => {
          dialog.remove();
          onClose();
        },
      },
    },
    el(
      'form',
      { on: { submit } },
      el('label', { for: 'text-value' }, isNumber ? 'Durée en minutes' : 'Texte'),
      field,
      note && el('p', { class: 'muted' }, note),
      original !== undefined && el('p', { class: 'muted' }, `Texte d’origine : ${original}`),
      failure,
      el(
        'div',
        { class: 'toolbar' },
        saveButton,
        el('button', { type: 'button', class: 'secondary', on: { click: () => dialog.close() } }, 'Annuler'),
        original !== undefined &&
          el(
            'button',
            { type: 'button', class: 'secondary', on: { click: () => { field.value = original; field.focus(); } } },
            'Reprendre le texte d’origine',
          ),
      ),
    ),
  );
  document.body.append(dialog);
  dialog.showModal();
  field.select();
}
