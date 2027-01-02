# Historique

Format [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/).

## [Non publié]

### Ajouté

- Administration : listes des applications et des composants, dépendances et impact d'une modification.
- Application d'exemple « Idées d'applications ».
- Composants partagés : en-tête, champ de recherche, routeur, modèle observable, client HTTP, stockage, styles.
- Outils : serveur local, inventaire, vérification, création d'une application ou d'un composant.
- README : section « Auteurs ».
- API REST JSON du serveur local, décrite par l'`openapi.json` de chaque application, et données enregistrées dans `data/`.
- Composant partagé « Client OpenAPI » 1.1.0 ; « Client HTTP » 1.1.0 sait aussi envoyer des données.
- « Administration » 1.1.0 : modifier la description de chaque application, sauvegarder et restaurer ses données, et consulter l'aide.
- « Business Analysis Voracity » 2.0.0 : recueil de recettes en schémas BPMN et en texte, avec annexes communes, textes modifiables, exports PDF, BPMN 2.0 et Camunda, et envoi des données sur GitHub. Le schéma, vu du cuisinier, tient sur une page et rappelle les quantités à chaque étape. Recettes : crêpes sucrées ; cake sarrasin-amande, pommes et banane caramélisées.
- Serveur local : service `publication`, qui envoie sur GitHub les données d'une application.
- `npm run textes` : textes des recettes changés depuis une version Git.
- Composant partagé « Téléchargement » 1.0.0 ; « Création d'éléments » 1.1.0 crée aussi du SVG ; « Variables de style » 1.2.0 a des couleurs et une police pour les schémas.
- `npm run check` vérifie les contrats OpenAPI.
- Documentation : configurer et utiliser OpenAPI.

### Modifié

- « Idées d'applications » 2.0.0 : enregistre par l'API et non plus dans le navigateur. Les idées déjà présentes sont transférées à la première ouverture. `npm start` est nécessaire.
- « Administration » : lit l'inventaire par son contrat OpenAPI.
- Modèle de nouvelle application : enregistre par l'API.

### Supprimé

- Application « Minuteur », restée à l'état de brouillon.
