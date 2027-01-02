# API REST JSON et OpenAPI

Chaque application décrit ses échanges de données dans `apps/<app>/openapi.json`. Ce contrat [OpenAPI 3.1](https://spec.openapis.org/oas/v3.1.0) est lu des deux côtés, sans rien recopier :

```
navigateur                            votre machine, npm start
page ── connectApi(openapi.json) ──►  /api/<app>/…  ──►  data/<app>/<collection>.json
        sait quelle adresse appeler   sait quoi accepter
```

## Votre machine est à la fois client et serveur

Une page web ne peut ni recevoir de requêtes ni écrire dans un dossier. C'est donc `npm start`, lancé sur la même machine que le navigateur, qui joue le rôle du serveur : il fournit les pages, expose les API décrites dans les contrats et écrit les données.

```
npm start
```

Il n'y a rien d'autre à configurer pour les applications existantes. Pour vérifier :

1. Ouvrez http://localhost:8080/apps/idees/ et ajoutez une idée.
2. Ouvrez http://localhost:8080/api/idees/ideas : l'idée apparaît en JSON.
3. Ouvrez `data/idees/ideas.json` : c'est le fichier enregistré.

### Réglages

| Réglage | Où | Valeur par défaut |
| --- | --- | --- |
| Port | variable `PORT` | `8080` |
| Dossier des données | variable `DATA_DIR`, absolue ou relative à la racine du dépôt | `data` |
| Adresse de l'API | `servers[0].url` dans `openapi.json` | `../../api/<app>` |

macOS et Linux :

```
PORT=9000 DATA_DIR=/chemin/vers/mes-donnees npm start
```

Windows (PowerShell) :

```
$env:PORT=9000; $env:DATA_DIR="D:\mes-donnees"; npm start
```

## Configurer le contrat d'une application

`npm run new -- app <app> "Nom"` crée une application qui enregistre déjà ses données, avec un contrat d'exemple. Adaptez `openapi.json` :

**1. L'adresse.** Elle est relative au contrat. Écrite exactement ainsi, elle demande au serveur local de fournir l'API et d'enregistrer les données :

```json
"servers": [{ "url": "../../api/mon-app" }]
```

**2. Les chemins.** Une collection `contacts` donne `data/mon-app/contacts.json`. Ne déclarez que les opérations utiles : les autres sont refusées.

| Chemin | Méthode | Effet |
| --- | --- | --- |
| `/contacts` | `get` | liste, du plus ancien au plus récent ; obligatoire, car la sauvegarde s'appuie dessus |
| `/contacts` | `post` | ajoute ; le serveur choisit l'`id` |
| `/contacts/{id}` | `get` | lit un élément |
| `/contacts/{id}` | `put` | crée ou remplace l'élément entier ; l'appelant choisit l'`id` |
| `/contacts/{id}` | `patch` | remplace les champs envoyés, garde les autres |
| `/contacts/{id}` | `delete` | supprime |

**3. Un `operationId` unique par opération.** C'est le nom utilisé dans le code : `listContacts`, `createContact`…

**4. Le schéma des corps** de `post`, `put` et `patch`, et celui des éléments de la liste, qui sert à vérifier une restauration. Le serveur refuse ce qui n'y correspond pas. Gardez `"additionalProperties": false` pour refuser les champs inconnus.

Contraintes appliquées : `type`, `enum`, `required`, `properties`, `additionalProperties`, `items`, `minLength`, `maxLength`, `pattern`, `minimum`, `maximum`, et `$ref` vers le même fichier. `format` et `default` sont de simples indications.

**5. Vérifier.** `npm run check` signale un contrat absent, un `operationId` en double, ou un chemin, une méthode ou un mot-clé que le serveur local ne sait pas appliquer. Le contrat est relu à chaque demande : rechargez la page, sans redémarrer.

Exemple complet : [`apps/idees/openapi.json`](../apps/idees/openapi.json).

## Appeler l'API depuis le code

```js
import { connectApi } from '../../../shared/services/api/api.js';

const api = await connectApi(new URL('../openapi.json', import.meta.url));
await api.call('listIdeas');
await api.call('createIdea', { body: { title: 'Agenda', note: '', stage: 'À étudier' } });
await api.call('updateIdea', { params: { id }, body: { stage: 'En cours' } });
await api.call('deleteIdea', { params: { id } });
```

`main.js` crée `api` et le donne au modèle, qui ne change son état qu'après la réponse. Les paramètres d'adresse de type `?page=2` ne sont pas pris en charge.

## Erreurs

Elles suivent le format Problem Details ([RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)) : `{ "title", "status", "detail" }`. `call()` lève une `Error` dont le message peut être affiché.

| Code | Cause |
| --- | --- |
| 400 | JSON invalide |
| 403 | appel par un autre nom que `localhost` ou `127.0.0.1` |
| 404 | chemin absent du contrat, ou élément supprimé |
| 405 | méthode absente du contrat |
| 413 | corps de plus de 1 Mo (50 Mo pour une restauration) |
| 415 | il manque `Content-Type: application/json` |
| 422 | données contraires au schéma ; `detail` dit lesquelles |
| 500 | fichier de données ou contrat illisible ; voir le terminal |

## Utiliser un autre serveur

Mettez son adresse dans `servers`, par exemple `https://api.exemple.fr/v1`. Le client appelle alors ce serveur, et le serveur local n'enregistre plus rien pour cette application. Ce serveur doit autoriser l'adresse de vos pages (CORS). L'authentification n'est pas prise en charge.

Un chemin peut aussi avoir ses propres `servers`, prioritaires. L'administration s'en sert pour `registry.json`, qui est calculé et non enregistré.

## Sauvegarder et restaurer

L'administration sauvegarde et restaure les données de chaque application : voir son onglet Aide. Elle utilise `/api/admin/datasets/{app}` : `get` lit un jeu de données, `put` le remplace après l'avoir comparé au contrat de l'application. Une collection absente du fichier n'est pas modifiée.

Dans le contrat de l'administration, `"x-service": "datasets"` indique que ces chemins sont traités par `tools/lib/datasets.js` et non enregistrés comme une collection.

## Envoyer les données sur GitHub

Par défaut, Git ignore les données. Pour qu'une application puisse envoyer les siennes : ajoutez `!data/<app>/` dans `.gitignore`, et un chemin `/publication` avec `"x-service": "publication"` dans son contrat (voir celui de `business-analysis-voracity`). `get` dit si des données restent à envoyer ; `post` crée un commit de ce seul dossier et l'envoie sur la branche courante (`tools/lib/publication.js`).

## Limites

- **Une seule machine.** Le serveur n'écoute que sur `127.0.0.1` et n'a pas de mots de passe : il n'est pas fait pour être ouvert au réseau.
- **GitHub Pages** ne sert que des fichiers. Les applications publiées y affichent une erreur au lieu d'enregistrer, sauf si `servers` désigne un vrai serveur.
- **Petits volumes.** Chaque modification réécrit le fichier de la collection.
- Ne lancez pas deux serveurs sur le même dossier de données.
