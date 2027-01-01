# 9. Plan de réalisation

Une branche et une pull request par tranche. Bryam fusionne.

| Tranche | Contenu | UC | Statut |
|---|---|---|---|
| 0. Squelette | Base, thème, import et lecture simples, CI, APK. Teste R1, R2 et R3 | | Acceptée, à fusionner |
| 1. Importer et écouter | Bilan complet, limites, lecteur complet, aléatoire, répétition, APK signé avec la vraie clé, défauts D3 à D8 et D10 à D13 | 02, 06 | À faire |
| 2. Ma musique | Genres, artistes, albums, recherche | 03 | À faire |
| 3. Catégories | Créer, ranger, couleurs, écran d'une catégorie | 04 | À faire |
| 4. Corriger et supprimer | Feuille d'options, correction, nettoyage | 07 | À faire |
| 5. Réglages | Espace, limite, crédits, aide batterie | 08 | À faire |
| 6. Catalogue | Recherche, album, téléchargement | 01 | À faire |
| 7. Recette | Parcours complets, sauvegarde et restauration, accessibilité | Toutes | À faire |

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
