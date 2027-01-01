# État du projet

- **Mode :** Express
- **Étapes 1 à 8 :** validées le 1er janvier 2027
- **Étape en cours :** 9, lot A (tranches 2 à 4, ranger sa musique). Tranches 0 et 1 livrées, risques R1 et R2 levés
- **En parallèle :** lot B (tranches 5 et 6, réglages et catalogue)
- **Ensuite :** lot C (recette), puis étape 10
- **Maquettes :** `docs/08-maquettes.png`

## Décisions de Bryam

- App autonome, sans serveur. Le lien avec Sillon n'est pas dans la V1.
- Sources : catalogue de musique libre et import de fichiers du téléphone.
- Classement : catégories personnelles, genre, artiste, album. Playlists en V2.
- V1 : lecture écran éteint, recherche, aléatoire et répétition. Favoris en V2.
- Pas de nombre maximum de morceaux : la limite est l'espace du téléphone.
- Poids maximum par fichier réglable dans l'app.
- React Native avec Expo. APK fabriqué par GitHub Actions.
- Matériel : téléphone Android et PC Windows ou Linux. Version iPhone en V2.
- Style « cadran lumineux » : gris fumé, halos, chiffres en points, tuiles de couleur, d'après deux images de Bryam. Thème sombre seulement. L'affiche de concert a été refusée.
- Nom provisoire : Music_b, dans une seule variable.
- Dépôt public `Bryamx26/Music_b`, une pull request par tranche, code en anglais.
- Après le squelette : importer et écouter d'abord.
- À la réouverture, aucun morceau n'est chargé : Bryam choisit.
- Icône : le cadran et son aiguille, sans le nom.
- Usages : marche, transport, sport, voiture comme passager, maison.

## Changement après validation

- Jamendo remplacé par Internet Archive : ses conditions interdisent l'accès hors ligne (ADR 006).

## Point refusé

- Téléchargement depuis YouTube avec ffmpeg, remplacé par l'import de fichiers.

## Hypothèses

- Formats MP3, M4A, FLAC et WAV.
- Réserve de 1 Go d'espace libre. Limite de départ à 100 Mo par fichier.
- Un seul genre par morceau.
- Sauvegarde du classement seulement, pas des fichiers audio.
- Identifiant Android : `tech.bryam.musique`.

## Questions ouvertes

- Aucune. La clé de signature de l'APK est créée et donnée à GitHub, voir `docs/10-exploitation.md`.
