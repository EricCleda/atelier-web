# 5. Un schéma vectoriel sur une page, calculé à partir des textes

**Statut** : acceptée

**Contexte** : le schéma doit être agréable, tenir sur une seule page et rester juste quand un libellé change. Le cuisinier est le seul acteur : les couloirs n'apportaient rien et prenaient de la place.

**Décision** :

- Le schéma est un dessin SVG (du XML vectoriel), recalculé à chaque affichage. Les boîtes s'agrandissent et les libellés passent à la ligne selon leur largeur réelle.
- La largeur des textes vient d'une table des proportions d'Arial (`text-metrics.js`), pas du navigateur : écran, PDF, BPMN et tests ont les mêmes dimensions.
- Pas de couloir ni de participant. La couleur indique la nature de l'étape.
- Les quantités sont des annotations BPMN sous les étapes, et non des objets de données, qui ne montrent qu'un nom.
- Une recette donne seulement la place relative des éléments : ligne, rang, colonne.

**Conséquences** : un schéma trop chargé est réduit, jamais coupé ; les tests signalent quand il devient trop grand. Le fichier BPMN n'est pas la source du dessin : il en est déduit.
