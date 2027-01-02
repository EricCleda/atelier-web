# Règles pour Claude

Ce dépôt est développé à deux, par Cléda et Claude. Un humain doit toujours pouvoir trouver vite où agir.

## Avant de modifier

- Lire `docs/architecture.md` et `docs/collaboration.md`.
- Regarder les derniers commits : les modifications de Cléda sont intentionnelles. Ne pas les annuler ni les réécrire ; en cas de désaccord, le signaler.
- Chercher dans `shared/` avant de créer un composant.

## Code

- HTML, CSS et JavaScript standard. Aucun paquet ni framework sans accord de Cléda.
- Respecter les rôles modèle, vue, contrôleur et service.
- Identifiants en anglais ; commentaires, interface et documentation en français.
- Créer le HTML avec `el()` et `render()` ; ne pas utiliser `innerHTML`.
- Couleurs et espacements : uniquement les variables de `tokens.css`.
- Commenter le pourquoi, pas le quoi. JSDoc sur ce qui est exporté.
- Ne pas mêler une réorganisation à un ajout dans le même commit.

## Recettes (Business Analysis Voracity)

Avant d'ajouter ou de modifier une recette ou une annexe, lire et suivre `docs/recettes-bpmn.md`. Conserver les libellés que Cléda a modifiés ; pour tout libellé changé, donner l'ancienne et la nouvelle version.

## Avant de terminer

1. `npm test` et `npm run check` réussissent.
2. Une règle métier nouvelle ou corrigée a son test.
3. La version de l'application ou du composant modifié est à jour.
4. `CHANGELOG.md` est complété, ainsi que la documentation concernée.
5. Un choix d'architecture a sa fiche dans `docs/decisions/`.

Travailler sur une branche `claude/…`, jamais directement sur `main`.

## Intégrer une branche de Cléda

Lire ses commits, résumer ce qui change, fusionner, puis lancer les vérifications. Si un conflit porte sur le comportement, présenter les deux versions à Cléda au lieu de choisir.
