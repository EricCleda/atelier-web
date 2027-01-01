# Atelier web

Plusieurs applications web dans un seul dépôt, avec des composants partagés et une administration qui montre qui dépend de quoi. HTML, CSS et JavaScript standard, sans framework, compilation ni paquet à installer.

## Démarrer

Il faut [Node.js](https://nodejs.org) 20.11 ou plus récent.

```
npm start
```

Ouvrez ensuite http://localhost:8080/. L'inventaire est recalculé à chaque rechargement de la page.

## Où agir ?

| Je veux changer… | J'ouvre… |
| --- | --- |
| une règle ou un calcul d'une application | `apps/<app>/js/models/` |
| ce qui s'affiche | `apps/<app>/js/views/` et `index.html` |
| la réaction à un clic ou à une saisie | `apps/<app>/js/controllers/` |
| l'apparence d'une application | `apps/<app>/css/` |
| les couleurs et tailles de toutes les applications | `shared/styles/tokens/tokens.css` |
| un élément commun à plusieurs applications | `shared/<famille>/<composant>/` |
| la détection des dépendances | `tools/lib/scan.js` |

## Commandes

| Commande | Effet |
| --- | --- |
| `npm start` | lance le serveur local |
| `npm test` | lance les tests |
| `npm run check` | cherche les fichiers manquants, les boucles et les dépendances interdites |
| `npm run new -- app minuteur "Minuteur"` | crée une application |
| `npm run new -- views carte "Carte"` | crée un composant (`models`, `views`, `controllers`, `services` ou `styles`) |
| `npm run registry` | écrit `registry.json`, utile seulement avec un autre serveur que `npm start` |

## Documentation

- [Architecture](docs/architecture.md)
- [Travailler à deux](docs/collaboration.md)
- [Décisions](docs/decisions/)
- [Historique](CHANGELOG.md)

## Auteurs

Développé à deux par Cléda et Claude. Voir [Travailler à deux](docs/collaboration.md).
