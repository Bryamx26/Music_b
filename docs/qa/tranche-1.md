# QA tranche 1

## Passage 1, 1er janvier 2027

**Verdict : refusé** pour un défaut majeur, D14. Il est corrigé depuis : les 8 tests écrits par le QA pour ce défaut passent.

| Critère | Résultat |
|---|---|
| 1 à 4, 7 à 9 Import, limites, espace, ALAC | Conforme |
| 5 Infos avec caractères nuls ou invisibles | Non conforme (D14), corrigé |
| 6 Fichier sans son | Partiel : D15 |
| 10, 18 Double appui, réglages gardés | Conforme |
| 11 à 16 Aléatoire, répétition, fin de liste, précédent | Conforme en simulation, réserves D17 et D19 |
| 17 Écran éteint | Conforme en simulation, réserve D18 |
| 19, 20 Morceaux illisibles | Conforme, réserve D16 |
| 21 Petit écran | Conforme |
| 22 Contrastes | Conforme : gris 4,53 et alerte 7,43 au minimum |
| 23 Icône et mise à jour | Icône présente, mise à jour à essayer sur le téléphone |

| # | Gravité | Défaut | Statut |
|---|---|---|---|
| D14 | Majeur | Un seul caractère nul faisait perdre tout le titre ou l'artiste | Corrigé |
| D15 | Mineur | Un MP3 coupé juste après sa première trame, donc sans son, est ajouté | Corrigé |
| D16 | Mineur | Après 10 morceaux illisibles de suite, la lecture s'arrête même si un morceau lisible suit | Corrigé |
| D17 | Mineur | Aléatoire touché dans les derniers centièmes avant un morceau illisible : silence, et l'app croit lire | Corrigé |
| D18 | Mineur | Si Android gèle l'app pendant plus de 10 morceaux : arrêt possible, ou saut dans la liste | Corrigé |
| D19 | Mineur | Nouveau tour dont le premier morceau a perdu son fichier : un morceau peut passer deux fois de suite | Corrigé |
| D20 | Mineur | Une limite absurde dans la base (1 octet) est acceptée. Impossible depuis l'app | Corrigé |
| D21 | Mineur | Sur un écran de 320 px de large, le choix « 500 » dépasse du panneau | Corrigé |

**Bouton précédent de l'écran verrouillé.** D'après le code d'Android 13 à 16 et de Media3, il reste présent une seule fois, avec la règle des 3 secondes. Sur Android 12 et moins, il passe toujours au morceau précédent.

**Limite connue.** Toucher l'aléatoire dans la dernière seconde d'un morceau peut causer une micro-coupure.

## Essai sur téléphone

La pull request a été fusionnée par Bryam le 1er janvier 2027. Le détail des essais ci-dessous n'a pas été noté.

- Installer par-dessus la version signée : les morceaux sont gardés
- Écran verrouillé : bouton précédent, avant et après 3 secondes
- Aléatoire, puis les deux répétitions, écran éteint
- Aléatoire activé et coupé pendant un morceau : aucune coupure
- Fin de liste, puis lecture depuis l'écran verrouillé
