# 5. Architecture

L'app n'a pas de serveur : son « backend » est la partie interne qui gère les fichiers, la base et l'audio.

## Options comparées

| Option | Pour | Contre |
|---|---|---|
| Tout dans les écrans | Rapide au début | Intestable, chaque écran réécrit les mêmes règles |
| **Couches légères + adaptateurs** | Règles testables sur PC, catalogue ou lecteur remplaçables | Quelques dossiers de plus |
| Hexagonale complète | Isolation maximale | Trop lourd pour une app d'une personne |

**Choix : couches légères, avec des adaptateurs seulement pour ce qui vient du dehors** (audio, fichiers, catalogue, lecture des infos). On peut ainsi tester sans téléphone, et brancher Sillon en V2 comme un second catalogue.

```mermaid
flowchart TD
  E[Écrans et composants] --> S[Services]
  S --> D[Domaine : règles pures]
  S --> R[Dépôts SQL] --> B[(SQLite)]
  S --> A[Adaptateurs]
  A --> F[Fichiers du téléphone]
  A --> P[Lecteur audio et écran verrouillé]
  A --> J[Catalogue Internet Archive]
```

## Dossiers

```
config/app.ts     nom et identifiant de l'app
src/
  app/            routes (Expo Router)
  features/       écrans et composants par use case
    catalog/        UC-01
    import/         UC-02
    library/        UC-03, UC-07
    categories/     UC-04
    player/         UC-06
    settings/       UC-08
  services/       enchaînent les étapes d'un use case
  domain/         types, normalisation, file d'écoute, limites, interfaces
  data/           ouverture de la base, migrations, dépôts
  adapters/       audio, files, metadata, catalog
  ui/             composants partagés et thème
tests/
```

## Règles de dépendance

1. `domain` n'importe rien : ni React, ni Expo.
2. Un écran appelle un service, jamais la base ni un adaptateur.
3. Seuls `data` et `adapters` connaissent Expo et SQL.
4. Une seule file d'écoute pour toute l'app.

## Parcours d'un téléchargement (UC-01)

1. L'écran appelle `downloadTrack`.
2. Le service vérifie, avant tout téléchargement : empreinte déjà présente, poids sous la limite, espace libre moins la réserve de 1 Go. Le catalogue fournit le poids et l'empreinte.
3. L'adaptateur télécharge dans `tmp/` et s'arrête si le poids annoncé est dépassé.
4. Le service compare l'empreinte reçue à celle annoncée et lit les infos.
5. Le fichier est déplacé dans `music/`, puis la ligne est écrite dans la base.
6. En cas d'échec, tout est annulé et le fichier temporaire effacé.

Au démarrage, l'app vide `tmp/` et compare dossier et base. Un fichier sans ligne est effacé. Une ligne sans fichier n'est jamais effacée : elle est marquée `missing`. Une fermeture brutale ne laisse donc pas de morceau incomplet, et ne fait pas perdre un classement. L'import (UC-02) suit le même chemin à partir de l'étape 3, avec une copie à la place du téléchargement.
