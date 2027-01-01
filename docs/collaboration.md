# Travailler à deux

`main` contient toujours une version qui fonctionne.

## Cléda modifie le code

```
git switch main
git pull
git switch -c cleda/ma-modification
# modifications, puis :
npm test
npm run check
git add .
git commit -m "feat(idees): ajoute une date"
git push -u origin cleda/ma-modification
```

Puis demander à Claude Code : « Intègre la branche cleda/ma-modification ».

## Claude modifie le code

Claude travaille sur une branche `claude/…` et ouvre une pull request. Cléda la relit, puis la fusionne.

## Messages de commit

Format [Conventional Commits](https://www.conventionalcommits.org/fr) : `feat` (ajout), `fix` (correction), `docs`, `refactor`, `test`, avec le nom de l'application ou du composant entre parenthèses.

## Versions

Chaque application et composant a sa version [SemVer](https://semver.org/lang/fr/) dans son fichier JSON : correctif, ajout compatible, ou changement incompatible. Avant un changement incompatible, l'écran Dépendances montre ce qui est touché.
