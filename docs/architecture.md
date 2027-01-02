# Architecture

```
apps/<app>/                 une application autonome
  app.json                  nom, description, version, statut
  openapi.json              contrat de l'API : adresse, opérations, schémas
  index.html                structure de la page et composants chargés
  css/
  js/main.js                assemble modèle, vues et contrôleur
  js/models|views|controllers|services/
shared/<famille>/<composant>/
  component.json            nom, description, version
  <composant>.js et/ou .css
templates/app/              point de départ des nouvelles applications
data/<app>/                 données enregistrées, en JSON (non versionnées, sauf les recettes)
tools/                      serveur local et API, inventaire, création
tests/
```

## Rôles

- **Modèle** : données et règles. Ne touche jamais à la page.
- **Vue** : crée le HTML à partir de données reçues. Ne modifie jamais le modèle.
- **Contrôleur** : reçoit les actions et appelle le modèle.
- **Service** : échange avec l'extérieur (HTTP, stockage).
- **Style** : CSS commun.

Cycle : action, contrôleur, modèle, événement `change`, nouvel affichage.

## Données

Toute application lit et enregistre ses données par une API REST JSON décrite dans son `openapi.json`, avec le composant partagé `services/api`. Le serveur local fournit cette API et écrit dans `data/`. Voir [API REST JSON et OpenAPI](api-openapi.md).

Le stockage du navigateur (`services/storage`) ne sert pas aux données ; il reste utilisé pour transférer celles de la version 1 d'Idées.

## Partager du HTML

Un morceau d'interface commun est un élément personnalisé (standard Web Components), par exemple `<app-header>`. La page charge son `.js` et son `.css`, puis utilise la balise.

## Dépendances

`tools/lib/scan.js` lit les `import`, `@import`, `<link>`, `<script>` et `<a>` avec un chemin relatif. Rien n'est à déclarer, sauf une dépendance invisible dans le code (par exemple des données communes) :

```json
"dependsOn": ["apps/idees"]
```

Un chemin construit dynamiquement dans une variable n'est pas détecté : utilisez aussi `dependsOn`.

Règles vérifiées par `npm run check` :

1. Un composant partagé ne dépend jamais d'une application.
2. Les dépendances ne forment pas de boucle (les liens de navigation sont exclus).
3. Chaque chemin relatif mène à un fichier existant.
4. Chaque application a un `openapi.json` que le client et le serveur local savent appliquer.

## Quand partager ?

Gardez le code dans l'application tant qu'une seule l'utilise. Déplacez-le dans `shared/` au deuxième usage réel.
