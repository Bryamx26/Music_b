# 8. Architecture du front

## Routes (Expo Router)

```
src/app/
  _layout.tsx                ouverture de la base, polices, lecteur
  (tabs)/
    _layout.tsx              barre basse : onglets et mini-lecteur
    index.tsx                Ma musique             UC-03
    catalog.tsx              Catalogue              UC-01
    settings.tsx             Réglages               UC-08
  category/[id].tsx          Une catégorie          UC-04
  collection/[type]/[id].tsx Genre, artiste, album  UC-03
  collection/all.tsx         Tous les morceaux      UC-03
  search.tsx                 Recherche              UC-03
  category/new.tsx, [id]/edit.tsx, [id]/add.tsx     UC-04
  catalog/[id].tsx           Un album du catalogue  UC-01
  player.tsx                 Lecteur                UC-06
  import.tsx                 Bilan de l'import      UC-02
  track/[id].tsx             Corriger               UC-07
  credits.tsx                Crédits et licences    UC-08
```

Une route ne contient que l'assemblage. Les écrans sont dans `src/features/`.

## Nom de l'app

```ts
// config/app.ts : le seul endroit où le nom apparaît
export const APP = { name: 'Music_b', androidPackage: 'tech.bryam.musique' } as const;
```

`app.config.ts`, les écrans et le `User-Agent` le lisent ici. Un test échoue si « Music_b » est écrit ailleurs dans le code.

## Où vit chaque donnée

| Donnée | Où | Pourquoi |
|---|---|---|
| Morceaux, catégories, réglages | SQLite, lus par des hooks (`useTracks`, `useCategories`) | Une seule source de vérité |
| File d'écoute, lecture en cours | Zustand, rempli par l'adaptateur audio | Partagé par tous les écrans |
| Téléchargements en cours | Zustand | Visible depuis plusieurs écrans |
| Résultats du catalogue | État de l'écran | Inutile ensuite |
| Saisie d'un formulaire | État local | |

Après une écriture, les dépôts préviennent les hooks, qui relisent la base. Pas de copie de la bibliothèque en mémoire.

## Composants partagés

`src/ui/` : `Dial` (cadran droit, circulaire, anneau), `DotNumber` (chiffre en points), `Backdrop` (fumée et halos), `Tile`, `TrackRow`, `Button`, `Field`, `BottomSheet`, `EmptyState`, `BottomBar` (onglets et mini-lecteur), plus `theme.ts`, qui contient les valeurs de `design.md`. Aucune couleur écrite en dur ailleurs.

Le tracé des graduations est une fonction pure dans `domain/` : position et taille en entrée, tracé SVG en sortie. Elle est donc testable sans téléphone. Seul le cadran se redessine pendant la lecture, pas l'écran entier.

## Erreurs

- Les services rendent un résultat `ok` ou une erreur typée (`TOO_LARGE`, `DUPLICATE`, `NO_SPACE`, `NETWORK`…). Ils ne lancent pas d'exception pour un cas prévu.
- Un seul fichier traduit ces codes en textes.
- Une erreur imprévue affiche un écran « Relancer », sans couper la musique.

## Couverture de la V1

| UC | Données | Contrat | Écran | Test principal |
|---|---|---|---|---|
| 01 Télécharger | MORCEAU, ALBUM | 7a, parties 1 à 3 | Catalogue | Coupure : aucun morceau incomplet |
| 02 Importer | MORCEAU | Sélecteur Android | Bilan de l'import | 10 fichiers, 1 abîmé, 1 trop lourd |
| 03 Parcourir | Toutes | | Ma musique | « ete » trouve « Été » |
| 04 Classer | CATEGORIE | | Catégorie, feuille du bas | Un morceau dans deux catégories |
| 06 Écouter | MORCEAU | expo-audio | Lecteur | Écran éteint, passage au suivant |
| 07 Corriger | MORCEAU | | Corriger | Suppression pendant la lecture |
| 08 Régler | REGLAGE | | Réglages | Limite abaissée, rien n'est supprimé |
