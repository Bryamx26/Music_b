# QA tranche 0

## Passage 1, 1er janvier 2027

**Verdict : refusé** (1 défaut bloquant, 1 majeur)

| Critère | Résultat |
|---|---|
| 1 Import | Conforme sur PC, réserves D3 et D4 |
| 2 Sans infos | Partiel : D5, D6 |
| 3 Doublon | Conforme, réserve D7 |
| 4 Plus de 100 Mo | Conforme |
| 5 Import interrompu | Conforme, 12 situations testées |
| 6 Écran éteint | Non vérifié, demande un téléphone |
| 7 Écran verrouillé | Non vérifié, demande un téléphone |
| 8 Fichier illisible | Partiel : D2, D9 |
| 9 Réouverture | Conforme, réserve D8 |
| 10 Autorisations | Non conforme : D1 |

| # | Gravité | Défaut | Statut |
|---|---|---|---|
| D1 | Bloquant | `WAKE_LOCK`, demandée par Media3, n'est pas dans la liste | Corrigé |
| D2 | Majeur | Un morceau sauté écran éteint n'est jamais signalé : le message expire sans avoir été vu | Corrigé |
| D3 | Mineur | Un fichier dont une info commence par un caractère nul est refusé | Tranche 1 |
| D4 | Mineur | Un FLAC coupé avant le son est ajouté au lieu d'être déclaré abîmé | Tranche 1 |
| D5 | Mineur | Des infos faites de caractères invisibles donnent une ligne sans titre | Tranche 1 |
| D6 | Mineur | « Vol. 3 - Live », sans extension, devient « Vol » | Tranche 1 |
| D7 | Mineur | Deux imports simultanés du même fichier : la règle doit vivre dans le service, pas dans l'écran | Tranche 1 |
| D8 | Mineur | Un fichier perdu pendant que l'app est ouverte n'est réimportable qu'après un redémarrage | Tranche 1 |
| D9 | Mineur | Deux fichiers illisibles de suite : seul le second est annoncé | Corrigé |
| D10 | Mineur | Double appui sur « Importer » : un message d'erreur reste affiché | Tranche 1 |
| D11 | Mineur | Sur un écran de 360 × 640, le bouton lecture sort de l'écran | Tranche 1 |
| D12 | Mineur | Contraste trop faible du gris (4,0) et de l'alerte (3,7) sur un halo | Tranche 1 |
| D13 | Mineur | Rechoisir un morceau illisible pendant son message ne relance pas les 5 secondes de lecture | Tranche 1 |

**À observer sur le téléphone :** titre à jour sur l'écran verrouillé, passage d'un fichier illisible écran éteint, app balayée des applications récentes, bouton lecture de la notification en fin de liste.

## Passage 2, 1er janvier 2027

**Verdict : accepté**, pour ce qui se vérifie sans téléphone.

- D1, D2 et D9 sont corrigés, avec 7 nouveaux tests. Quatre d'entre eux échouent sur l'ancien code.
- Un nouveau défaut mineur : D13.
- 162 tests passent. Parmi eux, 11 marquent les défauts mineurs encore ouverts.
- Restent à vérifier sur un téléphone : critères 6 et 7, risques R1 à R3.

## Essai sur téléphone, 1er janvier 2027

Fait par Bryam avec l'APK `musique-0.1.0-01f0aaa`.

| Point | Résultat |
|---|---|
| Importer et lire un morceau | Conforme |
| Critère 6 : écran éteint, passage au morceau suivant | Conforme |
| Critère 7 : écran verrouillé, titre et boutons | Conforme |
| R1 : une heure écran éteint sans coupure | Conforme |
| R2 : import d'un fichier de 50 à 100 Mo | Conforme, temps non noté |
| Écouteurs débranchés : pause | Conforme |
| Réouverture de l'app : morceaux conservés | Non confirmé |

Le point non confirmé est repris dans l'essai de la tranche 1.

**Décision :** les défauts mineurs D3 à D8 et D10 à D13 sont corrigés dans la tranche 1.
