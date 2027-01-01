# Données des applications

Le serveur local (`npm start`) enregistre ici ce que les applications sauvegardent :

```
data/<app>/<collection>.json      par exemple data/idees/ideas.json
```

- **Sauvegarder** : copiez ce dossier. **Restaurer** : remettez la copie en place.
- **Modifier à la main** : possible, le fichier est relu à chaque demande. Gardez un `id` unique par élément. Un fichier au JSON invalide provoque une erreur et n'est jamais écrasé.
- **Git** : seul ce README est versionné. Les données restent sur votre machine.

Pour utiliser un autre dossier et tout savoir sur les API : [docs/api-openapi.md](../docs/api-openapi.md).
