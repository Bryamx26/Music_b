# 6. Technologies

Versions relevées le 1er janvier 2027 sur le registre npm.

| Besoin | Choix | Raison | Écarté |
|---|---|---|---|
| App Android, iPhone plus tard | Expo SDK 58, React Native 0.88, React 19.3 | Proche de React, un seul code | Flutter, natif. SDK 59 encore en préversion |
| Langage | TypeScript, mode strict | Erreurs trouvées avant le téléphone | JavaScript |
| Navigation | Expo Router | Fourni avec Expo | |
| Lecture, écran verrouillé | expo-audio 58 | Listes, suivant / précédent, libre (MIT) | Track Player 5 : licence payante en usage commercial |
| Base de données | SQLite (expo-sqlite), SQL direct | Hors ligne, fiable, sans serveur | Drizzle : une couche de plus pour 7 tables |
| Fichiers et téléchargement | expo-file-system | Progression et espace libre inclus | |
| Choix des fichiers | expo-document-picker | Sélecteur d'Android, sans permission de stockage | Scan de tout le téléphone |
| Infos des morceaux | music-metadata | MP3, M4A, FLAC, WAV, toujours maintenu | @missingcore/audio-metadata : plus mis à jour depuis 2024 |
| Longues listes | FlashList 2 | Fluide avec 10 000 lignes | |
| État du lecteur | Zustand | Très petit, partagé entre les écrans | Redux |
| Catalogue | API publique d'Internet Archive | Sans compte ni clé, poids et empreinte connus d'avance | Jamendo : ses conditions interdisent l'accès hors ligne (ADR 006) |
| Tests | Jest, Testing Library, SQLite réel dans Node | Presque tout se teste sans téléphone | |
| Fabrication de l'APK | GitHub Actions | Automatique à chaque version | Android Studio sur PC, EAS Build |
| Polices | Geist (`@expo-google-fonts`) et Doto à points ronds (`assets/fonts`), licence OFL | Texte fin et chiffres en points, voir `design.md` | |
| Dessin des cadrans et des halos | react-native-svg 15 (MIT) | Tracés et dégradés radiaux | Skia : plus puissant, mais plus lourd |

## Base de données

Le MPD est dans `src/data/schema.sql`, testé avec 10 000 morceaux sur PC : recherche en moins de 2 ms, liste complète en 24 ms. Un téléphone sera plus lent, mais la cible est de 300 ms et 1 s.

## Cache

Aucun. Tout est déjà local, et les mesures montrent qu'il n'apporterait rien. Les résultats du catalogue restent en mémoire le temps de la recherche.

## Risques à lever en premier (tranche 0, sur ton téléphone)

| # | Risque | Si ça échoue |
|---|---|---|
| R1 | Lecture de 60 min écran éteint, avec passage au morceau suivant et titre à jour | Track Player 5, gratuit en usage personnel |
| R2 | music-metadata lit les infos d'un fichier de 100 Mo sans saturer la mémoire | Lire seulement le début du fichier, ou changer de bibliothèque |
| R3 | Certains fabricants Android coupent les apps en arrière-plan | Guider vers le réglage de batterie |

Expo Go ne suffit pas pour tester l'écran verrouillé : il faut installer un APK.

Décisions détaillées : `docs/adr/`.
