# 2. Les dépendances sont lues dans le code

**Statut** : acceptée

**Contexte** : une liste de dépendances tenue à la main finit par ne plus correspondre au code.

**Décision** : un outil analyse les fichiers et produit `registry.json`, que l'administration affiche. Ce fichier n'est pas versionné.

**Conséquences** : l'inventaire suit toujours le code et ne crée pas de conflit de fusion. Les chemins dynamiques doivent être déclarés avec `dependsOn`.
