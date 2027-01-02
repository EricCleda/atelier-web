# Données des applications

Le serveur local (`npm start`) enregistre ici ce que les applications sauvegardent :

```
data/<app>/<collection>.json      par exemple data/idees/ideas.json
```

- **Sauvegarder et restaurer une application** : onglet Applications de l'administration. Une restauration garde l'ancien fichier sous le nom `<collection>.json.bak`.
- **Tout sauvegarder** : copiez ce dossier. **Tout restaurer** : remettez la copie en place.
- **Modifier à la main** : possible, le fichier est relu à chaque demande. Gardez un `id` unique par élément. Un fichier au JSON invalide provoque une erreur et n'est jamais écrasé.
- **Git** : seuls ce README et `business-analysis-voracity/` (les recettes) sont versionnés. Les autres données restent sur votre machine.

Pour utiliser un autre dossier et tout savoir sur les API : [docs/api-openapi.md](../docs/api-openapi.md).
