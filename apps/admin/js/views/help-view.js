import { el, render } from '../../../../shared/views/dom/dom.js';

/** Mode d'emploi des descriptions et des sauvegardes. */
export function renderHelp(screen) {
  const code = (text) => el('code', {}, text);
  const steps = (...items) => el('ol', {}, items.map((item) => el('li', {}, item)));
  const points = (...items) => el('ul', {}, items.map((item) => el('li', {}, item)));
  render(
    screen,
    el('h1', {}, 'Aide'),
    el(
      'div',
      { class: 'help' },
      el('p', {}, 'Ces fonctions se trouvent dans l’onglet ', el('a', { href: '#/applications' }, 'Applications'), '. Elles ont besoin du serveur local : lancez ', code('npm start'), '.'),

      el('h2', {}, 'Décrire une application'),
      steps(
        'Cliquez sur « Modifier la description » ou « Ajouter une description ».',
        'Saisissez le texte, 500 caractères au maximum.',
        'Cliquez sur « Enregistrer ».',
      ),
      el('p', {}, 'Le texte est enregistré dans ', code('data/admin/descriptions.json'), ' et remplace à l’écran celui du fichier ', code('app.json'), ', qui n’est pas modifié. « Revenir au texte d’origine » supprime votre version.'),

      el('h2', {}, 'Sauvegarder les données d’une application'),
      el('p', {}, 'Cliquez sur « Sauvegarder ». Le navigateur télécharge un fichier JSON daté, par exemple ', code('idees-2027-01-31.json'), ', qui contient toutes les données de l’application. Gardez-le où vous voulez.'),

      el('h2', {}, 'Restaurer ou charger des données'),
      steps(
        'Cliquez sur « Restaurer un fichier… » en face de la bonne application.',
        'Choisissez un fichier obtenu avec « Sauvegarder ».',
        'Confirmez le remplacement.',
        'Rechargez l’application si elle est déjà ouverte.',
      ),
      points(
        'Les données du fichier remplacent les données actuelles : elles ne s’y ajoutent pas.',
        'Tout le fichier est vérifié avant l’écriture. S’il vient d’une autre application ou contient une erreur, rien n’est modifié.',
        ['Les données remplacées sont gardées à côté, par exemple dans ', code('data/idees/ideas.json.bak'), '. Seules celles d’avant la dernière restauration sont gardées.'],
        'Une sauvegarde peut servir à copier les données vers une autre machine. Taille maximale : 50 Mo.',
      ),

      el('h2', {}, 'En cas de problème'),
      points(
        '« Descriptions et sauvegardes indisponibles » : le serveur local est arrêté, ou la page est publiée sur un hébergement sans serveur, comme GitHub Pages.',
        '« fichier illisible » : le fichier de données est abîmé. Restaurez une sauvegarde pour le remplacer.',
        'Une application sans rubrique « Ses données » n’enregistre rien sur ce serveur.',
      ),
      el('p', {}, 'Les descriptions font partie des données de l’Administration : sauvegardez-la aussi.'),
    ),
  );
}
