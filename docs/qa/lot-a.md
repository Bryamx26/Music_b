# QA lot A : ranger sa musique

## Passage 1, 1er janvier 2027

**Verdict : accepté**, en simulation. Aucun défaut bloquant ni majeur, 7 mineurs. 149 tests ajoutés, 623 au total.

| Critère | Résultat |
|---|---|
| 1 à 6 Parcourir | Conforme |
| 7 10 000 morceaux | Conforme sur PC, réserve D24 |
| 8, 9 Recherche | Conforme, réserve D28 |
| 10 à 12 | Conforme |
| 13 Ranger | Partiel : D22 |
| 14 à 17 | Conforme, réserve D26 |
| 18 Corriger | Partiel : D23 |
| 19 Artiste existant | Conforme |
| 20, 22 Changer la file pendant la lecture | Conforme en simulation |
| 21 Suppression | Conforme, réserve D25 |
| 23 Coupure pendant une suppression | Conforme |
| 24, 25 | Conforme |
| 26 Petit écran et grand texte | Partiel : D27 |
| 27 Défauts D15 à D21 | Conforme |

| # | Gravité | Défaut | Statut |
|---|---|---|---|
| D22 | Mineur | Bilan de l'import : une catégorie reste non cochée si un des morceaux importés a été supprimé entre-temps | Lot C |
| D23 | Mineur | Un morceau corrigé ne peut pas rejoindre une compilation existante | Lot C |
| D24 | Mineur | Après un défilement complet, chaque changement relit toute la liste | Lot C |
| D25 | Mineur | Une ligne abîmée de la base pourrait faire effacer un autre fichier de l'app. Impossible depuis l'app | Lot C |
| D26 | Mineur | Options d'un morceau : « Corriger » et « Supprimer » sont sous toutes les catégories | Lot C |
| D27 | Mineur | Grand texte : mots coupés sur les tuiles. Consigne de l'écran d'ajout trop pâle | Lot C |
| D28 | Mineur | « coeur » ne trouve pas « Cœur », ni l'apostrophe droite la courbe | Lot C |

**Reste à voir sur le téléphone :** écran verrouillé après une correction ou une suppression, clavier sur les formulaires, fluidité, TalkBack.
