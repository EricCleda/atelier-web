import { el, render } from '../../../../shared/views/dom/dom.js';
import { unitLink, unitList } from './unit-link.js';

export function renderApps(screen, { apps, issues, dataError, actions }) {
  render(
    screen,
    el('h1', {}, 'Applications'),
    issues.length > 0 && issuesBlock(issues),
    dataError &&
      el('p', { class: 'error' }, `Descriptions et sauvegardes indisponibles : lancez « npm start ». ${dataError.message}`),
    el('ul', { class: 'app-list' }, apps.map((app) => appRow(app, !dataError, actions))),
    el('p', { class: 'muted' }, 'Pour en ajouter une : ', el('code', {}, 'npm run new -- app identifiant "Nom"')),
  );
}

/** Place le curseur sur la description d'une application, ou sur le bouton qui permet de la modifier. */
export function focusDescription(screen, appId) {
  screen.querySelector(`#description-${appId}`)?.focus();
}

function appRow({ unit, appId, uses, description, isCustomized, dataset, isEditing, notice }, canSave, actions) {
  return el(
    'li',
    { class: 'app-row' },
    el(
      'div',
      {},
      el('h2', {}, unit.name),
      isEditing
        ? descriptionForm({ unit, appId, description, isCustomized }, actions)
        : [
            el('p', { class: 'app-description' }, description || 'Aucune description.'),
            canSave &&
              el(
                'p',
                {},
                el(
                  'button',
                  {
                    type: 'button',
                    class: 'secondary',
                    id: `description-${appId}`,
                    'aria-label': `${description ? 'Modifier' : 'Ajouter'} la description de ${unit.name}`,
                    on: { click: () => actions.edit(appId) },
                  },
                  description ? 'Modifier la description' : 'Ajouter une description',
                ),
              ),
          ],
      el('p', { class: 'muted' }, `Version ${unit.version}${unit.status ? `, ${unit.status}` : ''}`),
      el('a', { class: 'open-link', href: `../../${unit.path}/` }, `Ouvrir ${unit.name}`),
      notice && el('p', { class: notice.failed ? 'error' : 'notice', role: notice.failed ? 'alert' : 'status' }, notice.text),
    ),
    el(
      'div',
      {},
      el('h3', {}, unitLink({ ...unit, name: 'Ce qu’elle utilise' })),
      unitList(uses, 'Aucune dépendance.'),
      dataset && datasetBlock(unit, appId, dataset, actions),
    ),
  );
}

function descriptionForm({ unit, appId, description, isCustomized }, actions) {
  const failure = el('p', { class: 'error', role: 'alert' });
  const buttons = el(
    'div',
    { class: 'actions' },
    el('button', {}, 'Enregistrer'),
    el('button', { type: 'button', class: 'secondary', on: { click: () => actions.cancel(appId) } }, 'Annuler'),
    isCustomized &&
      el(
        'button',
        { type: 'button', class: 'secondary', on: { click: () => attempt(() => actions.reset(appId)) } },
        'Revenir au texte d’origine',
      ),
  );
  const field = el('textarea', { id: `description-${appId}`, name: 'text', rows: 3, maxlength: 500, required: true }, description);
  const attempt = async (action) => {
    for (const button of buttons.children) button.disabled = true;
    const error = await action();
    for (const button of buttons.children) button.disabled = false;
    render(failure, error?.message);
  };
  const submit = (event) => {
    event.preventDefault();
    if (!field.value.trim()) render(failure, 'Saisissez un texte, ou annulez.');
    else attempt(() => actions.save(appId, field.value));
  };
  return el(
    'form',
    { class: 'description-form', on: { submit } },
    el('label', { for: `description-${appId}` }, `Description de ${unit.name}`),
    field,
    failure,
    buttons,
  );
}

function datasetBlock(unit, appId, { collections }, actions) {
  const file = el('input', {
    type: 'file',
    accept: '.json,application/json',
    hidden: true,
    on: { change: (event) => event.target.files[0] && actions.restore(appId, event.target.files[0]) },
  });
  return el(
    'section',
    { class: 'dataset' },
    el('h3', {}, 'Ses données'),
    el('ul', { class: 'unit-list' }, collections.map(({ name, count }) => el('li', {}, el('code', {}, name), ` : ${describeCount(count)}`))),
    el(
      'div',
      { class: 'actions' },
      el(
        'button',
        { type: 'button', class: 'secondary', 'aria-label': `Sauvegarder les données de ${unit.name}`, on: { click: () => actions.backup(appId) } },
        'Sauvegarder',
      ),
      el(
        'button',
        { type: 'button', class: 'secondary', 'aria-label': `Restaurer les données de ${unit.name}`, on: { click: () => file.click() } },
        'Restaurer un fichier…',
      ),
      file,
      el('a', { href: '#/aide' }, 'Aide'),
    ),
  );
}

function describeCount(count) {
  if (count === null) return 'fichier illisible';
  return `${count} élément${count > 1 ? 's' : ''}`;
}

function issuesBlock(issues) {
  return el(
    'section',
    { class: 'issues' },
    el('h2', {}, `${issues.length} anomalie${issues.length > 1 ? 's' : ''} à corriger`),
    el('ul', {}, issues.map(({ unit, message }) => el('li', {}, `${unit} : ${message}`))),
  );
}
