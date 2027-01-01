# 1. Cadrage

**En une phrase :** une app mobile qui garde ma musique dans mon téléphone, me laisse la ranger à ma façon et l'écouter hors ligne, dans une interface inspirée des apps de streaming.

## Problème

Les apps de streaming demandent un abonnement ou une connexion, et ne laissent pas ranger librement ses propres morceaux. Les fichiers audio, eux, restent dispersés dans le téléphone.

## Utilisateur

Bryam, pour son usage personnel. Pas de compte, pas d'autres utilisateurs.

## Périmètre

| Dans la V1 | Plus tard (V2) | Hors projet |
|---|---|---|
| Chercher et télécharger dans un catalogue de musique libre | Connexion au serveur Sillon | Extraction depuis YouTube, Spotify, Deezer |
| Importer des fichiers audio du téléphone | Playlists, favoris | Partage public des morceaux |
| Classer : catégories, genre, artiste, album | Lien direct vers un fichier audio | Comptes et réseau social |
| Écouter hors ligne, écran éteint, aléatoire, répétition | Égaliseur, paroles, minuterie | |
| Rechercher dans sa bibliothèque | Version iPhone, publication sur les stores | |
| Régler le poids maximum d'un fichier | | |

## Contraintes

- App autonome : aucun serveur à nous.
- V1 sur Android. Le code reste compatible iPhone, mais cette version attend la V2 : Bryam n'a ni Mac ni iPhone pour la tester.
- iPhone : avec un compte Apple gratuit, l'app expire au bout de 7 jours et il faut un Mac. Sans Mac, il faut le programme développeur payant.
- Le catalogue est la collection « netlabels » d'Internet Archive : des albums diffusés gratuitement par de petits labels, souvent sous licence Creative Commons. On n'y trouve pas les tubes connus.

## C'est réussi quand

1. En mode avion, j'écoute un morceau rangé dans une de mes catégories, écran éteint.
2. Je passe d'une recherche dans le catalogue à un morceau téléchargé et classé en moins d'une minute.
3. J'utilise l'app une semaine sans perdre un morceau ni un classement.

## Glossaire

- **Morceau :** un fichier audio et ses infos (titre, artiste, album, genre, pochette).
- **Bibliothèque :** tous les morceaux présents dans l'app.
- **Catégorie :** une étiquette créée par l'utilisateur (sport, voiture). Un morceau peut en avoir plusieurs, sans ordre.
- **Playlist (V2) :** une liste de morceaux dans un ordre choisi.
- **Catalogue :** la source en ligne de musique libre.
