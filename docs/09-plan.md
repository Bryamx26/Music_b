# 9. Plan de réalisation

Une branche et une pull request par tranche. Bryam fusionne.

| Tranche | Contenu | UC | Statut |
|---|---|---|---|
| 0. Squelette | Base, thème, import et lecture simples, CI, APK. Teste R1, R2 et R3 | | Livrée |
| 1. Importer et écouter | Choix de la limite, aléatoire, répétition, fin de liste, icône, défauts D3 à D8 et D10 à D13 | 02, 06 | En cours |
| 2. Ma musique | Genres, artistes, albums, recherche | 03 | À faire |
| 3. Catégories | Créer, ranger, couleurs, écran d'une catégorie | 04 | À faire |
| 4. Corriger et supprimer | Feuille d'options, correction, nettoyage | 07 | À faire |
| 5. Réglages | Espace, limite, crédits, aide batterie | 08 | À faire |
| 6. Catalogue | Recherche, album, téléchargement | 01 | À faire |
| 7. Recette | Parcours complets, sauvegarde et restauration, accessibilité, animation du cadran | Toutes | À faire |

## Tranche 0 : ce qu'elle doit montrer

L'écran « Ma musique » liste les morceaux importés, et le lecteur les lit. Ni catégories, ni recherche, ni catalogue.

**Critères d'acceptation**

1. Étant donné un MP3, M4A, FLAC ou WAV choisi sur le téléphone, quand je l'importe, alors il apparaît dans « Ma musique » avec son titre, son artiste et sa durée.
2. Étant donné un fichier sans infos, alors son nom sert de titre et l'artiste est « Inconnu ».
3. Étant donné le même fichier importé deux fois, alors il n'apparaît qu'une fois et le bilan le dit.
4. Étant donné un fichier de plus de 100 Mo, alors il est écarté avec son poids et la limite.
5. Étant donné un import interrompu, quand je relance l'app, alors aucun morceau incomplet n'apparaît et `tmp/` est vide.
6. Étant donné une lecture en cours, quand j'éteins l'écran, alors la musique continue et passe au morceau suivant.
7. Étant donné l'écran verrouillé, alors il affiche le titre, l'artiste et les boutons précédent, pause et suivant.
8. Étant donné un fichier illisible dans la file, alors l'app le signale et passe au suivant.
9. Étant donné une fermeture puis une réouverture, alors les morceaux importés sont toujours là.
10. L'APK ne demande aucune autorisation hors de la liste de `docs/07-securite.md`.

Les critères 6 et 7, ainsi que R1 à R3, ne se vérifient que sur un vrai téléphone : c'est Bryam qui les valide.

## Tranche 1 : importer et écouter

Complète UC-02 et UC-06. Hors tranche : onglets, recherche, catégories, réglages, catalogue, animation du cadran.

**Importer**

1. Étant donné un fichier écarté parce qu'il est trop lourd, alors le bilan propose de choisir la limite (50, 100, 200 ou 500 Mo), et le choix vaut pour les imports suivants, même après un redémarrage.
2. Étant donné une limite abaissée, alors aucun morceau présent n'est supprimé.
3. Étant donné un téléphone presque plein, alors l'import s'arrête avant d'entamer la réserve de 1 Go, garde les morceaux déjà copiés et liste ceux qui restent.
4. Étant donné un M4A en ALAC, qu'Android ne sait pas lire partout, alors il est écarté avec une raison claire.
5. Étant donné une info avec des caractères nuls ou invisibles, alors le fichier est importé et ces caractères sont retirés. S'il ne reste rien de lisible, l'info est traitée comme absente (D3, D5).
6. Étant donné un fichier sans aucun son, alors il est déclaré abîmé (D4).
7. Étant donné un nom avec un point mais sans extension, alors il est gardé en entier (D6).
8. Étant donné deux imports lancés en même temps, alors aucun fichier n'est perdu (D7).
9. Étant donné un fichier perdu pendant que l'app est ouverte, quand je le réimporte, alors son morceau revient sans redémarrage (D8).
10. Étant donné un double appui sur « Importer », alors aucun message d'erreur n'apparaît (D10).

**Écouter**

11. Étant donné l'aléatoire activé, quand je choisis un morceau, alors il joue d'abord, puis chaque autre morceau passe une fois avant toute répétition.
12. Étant donné une lecture en cours, quand j'active ou je coupe l'aléatoire, alors le morceau ne s'interrompt pas. En le coupant, la suite reprend l'ordre de la liste.
13. Étant donné « répéter tout », alors la liste recommence après le dernier morceau, avec un nouveau mélange si l'aléatoire est activé, et sans jouer deux fois de suite le même morceau.
14. Étant donné « répéter un seul », alors le morceau recommence à la fin. Le bouton suivant passe quand même au suivant.
15. Étant donné la fin de la liste sans répétition, alors le lecteur revient au premier morceau, en pause. Appuyer sur lecture relance la liste, aussi depuis l'écran verrouillé.
16. Étant donné un morceau commencé depuis plus de 3 secondes, quand j'appuie sur précédent, alors il reprend au début. Avant 3 secondes, le lecteur passe au précédent.
17. Étant donné l'écran éteint, alors l'aléatoire et les deux répétitions marchent de la même façon.
18. Étant donné une fermeture de l'app, quand je la rouvre, alors aucun morceau n'est chargé (choix de Bryam). L'aléatoire et la répétition gardent leur réglage.
19. Étant donné une liste où tout est illisible, avec une répétition activée, alors la lecture s'arrête avec un message et ne tourne pas sans fin.
20. Étant donné un morceau illisible rechoisi pendant son message, alors le message reste affiché 5 secondes de plus (D13).

**Écrans**

21. Sur un écran de 360 × 640 avec les barres d'Android, tous les contrôles du lecteur sont visibles sans défiler, même avec un titre long (D11).
22. Gris et alerte ont un contraste d'au moins 4,5 partout où ils apparaissent (D12).
23. L'app a son icône, et un APK plus récent s'installe par-dessus le précédent en gardant les morceaux.
