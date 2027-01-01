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
| D2 | Majeur | Un morceau sauté écran éteint n'est jamais signalé : le message expire sans avoir été vu | En correction |
| D3 | Mineur | Un fichier dont une info commence par un caractère nul est refusé | À décider |
| D4 | Mineur | Un FLAC coupé avant le son est ajouté au lieu d'être déclaré abîmé | À décider |
| D5 | Mineur | Des infos faites de caractères invisibles donnent une ligne sans titre | À décider |
| D6 | Mineur | « Vol. 3 - Live », sans extension, devient « Vol » | À décider |
| D7 | Mineur | Deux imports simultanés du même fichier : la règle doit vivre dans le service, pas dans l'écran | À décider |
| D8 | Mineur | Un fichier perdu pendant que l'app est ouverte n'est réimportable qu'après un redémarrage | À décider |
| D9 | Mineur | Deux fichiers illisibles de suite : seul le second est annoncé | En correction, avec D2 |
| D10 | Mineur | Double appui sur « Importer » : un message d'erreur reste affiché | À décider |
| D11 | Mineur | Sur un écran de 360 × 640, le bouton lecture sort de l'écran | À décider |
| D12 | Mineur | Contraste trop faible du gris (4,0) et de l'alerte (3,7) sur un halo | À décider |

**À observer sur le téléphone :** titre à jour sur l'écran verrouillé, passage d'un fichier illisible écran éteint, app balayée des applications récentes, bouton lecture de la notification en fin de liste.
