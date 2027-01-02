# 3. Données par API REST JSON décrite avec OpenAPI

**Statut** : acceptée

**Contexte** : les données restaient dans le navigateur, liées à un seul profil et difficiles à sauvegarder. Chaque application aurait fini par inventer son propre échange.

**Décision** : chaque application a un contrat `openapi.json`, obligatoire et vérifié par `npm run check`. La page en déduit ses appels ; le serveur local en déduit les API et ce qu'elles acceptent. Les données sont des fichiers JSON dans `data/`, non versionnés (sauf exception, voir la fiche 4). Le tout sans paquet externe, donc avec une partie d'OpenAPI seulement ; ce qui n'est pas pris en charge est signalé.

**Conséquences** : une nouvelle application enregistre ses données sans code serveur, et changer de serveur revient à changer une adresse. En contrepartie, il faut que `npm start` tourne : une publication sur GitHub Pages ne peut plus enregistrer.
