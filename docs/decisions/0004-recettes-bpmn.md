# 4. Une recette décrit le sens, l'application dessine

**Statut** : acceptée

**Contexte** : toutes les recettes doivent se présenter de la même façon, leurs textes rester modifiables, et un schéma pouvoir être révisé sans perdre ces modifications.

**Décision** :

- Une recette est une donnée JSON : éléments, flux, ligne et colonne (les couloirs ont été retirés, voir la [fiche 5](0005-schema-sur-une-page.md)). Le schéma, le texte, le PDF et les fichiers BPMN en sont tous déduits.
- Les textes modifiés sont repérés par identifiant dans `edits`, avec leur version d'origine.
- Le PDF vient de l'impression du navigateur : aucun paquet à ajouter, texte net et sélectionnable.
- Le fichier BPMN 2.0 reste strictement dans la norme. Couleurs et extensions Camunda vont dans un second fichier.
- Les données de cette application sont versionnées, contrairement aux autres. Le serveur local les envoie sur GitHub à la demande, jamais seul.

**Conséquences** : on ne déplace pas un élément à la souris, et un fichier BPMN modifié ailleurs ne peut pas être réimporté. En échange, la présentation est toujours homogène.
