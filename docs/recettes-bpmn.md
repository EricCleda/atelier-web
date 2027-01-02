# Recettes : conventions et mode d'emploi

Business Analysis Voracity présente chaque recette deux fois, avec les mêmes textes : un schéma BPMN et un texte. Les données sont dans `data/business-analysis-voracity/` : `recipes.json` et `annexes.json`. Elles sont versionnées, donc visibles par tous si le dépôt est public.

## Utiliser

- **Modifier un texte** : « Modifier les textes », puis cliquer dessus, dans le schéma ou dans la page. Les intitulés fixes (« Ingrédients », « Étapes »…) et la difficulté ne se modifient pas ainsi.
- **Envoyer sur GitHub** : un bandeau apparaît dès qu'un texte n'y est pas encore. Le bouton crée un commit des seules données de l'application, puis l'envoie sur la branche courante, avec votre identité Git.
- **PDF** : « Exporter en PDF » ouvre la fenêtre d'impression ; choisir « Enregistrer au format PDF ». La première page, en paysage, contient tout le schéma et sa légende ; le texte suit.
- **BPMN 2.0** : fichier conforme à la norme, lisible par les outils BPMN.
- **Camunda** : fichier pour Camunda 8 (Modeler 5), avec les couleurs du recueil, hors norme. Les étapes y sont des « user tasks ». À une question, la réponse qui avance est suivie par défaut ; pour une autre, l'étape précédente doit fixer la variable `reponse_<question>` à l'identifiant du flux. Camunda Modeler peut signaler qu'une étape n'a pas de formulaire : c'est une suggestion, à suivre seulement pour exécuter la recette.

## Ajouter une recette

Donnez la recette à Claude, sous n'importe quelle forme : « Ajoute cette recette au recueil ». Il suit les conventions ci-dessous.

## Conventions

**Plan du texte**, toujours le même et produit par l'application : l'essentiel, ingrédients, matériel, étapes, à savoir.

**Point de vue** : celui du cuisinier, seul acteur. Ni couloir ni participant.

**Quantités** : toute étape qui utilise un ingrédient l'affiche avec sa quantité, dans `supplies` :

- `{ "id": "farine", "ingredient": "farine" }` reprend la quantité, le nom et la mesure à la cuillère de la liste des ingrédients. L'application écrit « 150 g de farine ».
- `{ "id": "pate", "quantity": "Toute", "name": "la pâte" }` pour une préparation intermédiaire, une fraction ou un accessoire.

Chaque ingrédient est repris par une seule étape. S'il sert deux fois (sucre de la pâte, sucre des fruits), en faire deux ingrédients.

**Éléments** (`nodes`), rangés dans l'ordre de lecture du texte :

| `type` | Emploi | Libellé |
| --- | --- | --- |
| `start` | un seul, en premier | l'envie ou le besoin : « Envie de crêpes » |
| `task` | une action ou une attente, numérotée automatiquement | verbe à l'infinitif + complément : « Verser le lait en fouettant » |
| `decision` | choix ou boucle | question fermée, terminée par « ? » ; chaque flux sortant a sa réponse |
| `parallel` | ouvre ou ferme des actions menées de front | aucun |
| `end` | un seul, en dernier | le résultat : « Crêpes servies » |

**Nature d'une étape** (`activity`), qui donne sa couleur : `prepare` (préparer), `mix` (mélanger), `cook` (cuire), `rest` (laisser reposer, refroidir), `assemble` (assembler et servir).

- `note`, facultative, précise l'étape sous son libellé : durée, température, manière (« 6 à 8 min, feu moyen-vif »).
- Libellés courts : 60 caractères au maximum, 40 de préférence ; réponses : « Oui », « Non » ou 20 caractères au maximum.
- `details` explique chaque étape en une à trois phrases, à l'impératif (« Versez… »), avec le repère qui dit que c'est réussi.
- De 5 à 16 étapes. Au-delà, regrouper.
- Une étape n'a qu'une sortie : on sépare avec un losange. Une boucle revient directement à l'étape à refaire.
- Ingrédients : nom sans article ni quantité ; quantité à part ; équivalent à la cuillère dans `measure`. `groups` les répartit en plusieurs tableaux (« Pâte », « Fruits caramélisés »).
- Mesures : g, cl, c. à café, c. à soupe, °C. Ne rien inventer : si une quantité ou une durée manque, la demander. `times` et `difficulty` sont facultatifs : les omettre si la recette ne les donne pas.
- Un geste technique nouveau est ajouté à l'annexe `gestes`, plutôt qu'expliqué dans chaque recette.

**Position** : chaque élément a une ligne (`line`), une colonne (`column`) et un rang dans la ligne (`row`, pour les actions menées de front), à partir de 0. Une case ne contient qu'un élément. Viser 7 ou 8 colonnes par ligne et deux lignes. Tout le reste (tailles, retours à la ligne, flèches, couleurs) est calculé à partir des textes, et donc identique partout.

**Identifiants** : minuscules, chiffres et tirets, parlants et stables. Ne jamais les renommer ni les réutiliser : ils rattachent les textes modifiés à leur élément. `id` est le dernier champ de la recette, comme l'écrit le serveur.

`npm test` vérifie ces règles (sauf le style) sur toutes les recettes, qu'aucune flèche ne traverse un élément et que le schéma reste lisible sur une page.

## Modifier un schéma sans perdre les textes de l'utilisateur

`edits` liste les textes modifiés dans l'application, avec leur version d'origine. Pour toute modification d'une recette ou d'une annexe :

1. Récupérer la dernière version (`git pull`). Si des textes n'ont pas encore été envoyés depuis la machine de l'utilisateur, lui demander de le faire d'abord.
2. Garder les identifiants, `edits` et les textes qui y figurent.
3. Ne changer un texte de l'utilisateur que s'il n'est plus pertinent, par exemple si l'étape n'a plus le même sens. Retirer alors son entrée de `edits`.
4. Lancer `npm run textes` et donner à l'utilisateur **chaque libellé changé ou retiré, avec l'ancienne et la nouvelle version**, en distinguant ceux qu'il avait modifiés.
5. `npm test`, `npm run check`, puis regarder le schéma obtenu.
