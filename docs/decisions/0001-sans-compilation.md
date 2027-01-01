# 1. Ni framework ni compilation

**Statut** : acceptée

**Contexte** : toute personne connaissant les standards du web doit pouvoir modifier le code rapidement.

**Décision** : HTML, CSS, modules JavaScript et Web Components natifs. Les outils n'utilisent que Node.js, sans paquet externe.

**Conséquences** : rien à installer ni à mettre à jour, et le code exécuté est celui qu'on lit. Un serveur local est nécessaire, car les modules ne se chargent pas depuis un fichier ouvert directement.
