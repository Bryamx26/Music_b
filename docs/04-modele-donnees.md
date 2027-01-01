# 4. Modèle de données

## MCD

![MCD](04-mcd.png)

| Association | Entité A | Card. | Entité B | Card. | Sens |
|---|---|---|---|---|---|
| Interpréter | MORCEAU | 0,1 | ARTISTE | 0,n | Sans artiste, l'app affiche « Inconnu » |
| Appartenir | MORCEAU | 0,1 | ALBUM | 0,n | Un morceau peut être hors album |
| Signer | ALBUM | 0,1 | ARTISTE | 0,n | Distingue deux albums de même titre |
| Qualifier | MORCEAU | 0,1 | GENRE | 0,n | Un seul genre principal *(hyp.)* |
| Classer | MORCEAU | 0,n | CATEGORIE | 0,n | Porte la date d'ajout |

## MLD

Le code et la base sont en anglais (ADR 008), les documents en français. Clé primaire en **gras**, clé étrangère avec #.

| MCD | Table | Colonnes |
|---|---|---|
| ARTISTE | `artist` | **id**, name, key |
| GENRE | `genre` | **id**, name, key |
| ALBUM | `album` | **id**, title, key, #artist_id |
| MORCEAU | `track` | **id**, title, track_number, duration_ms, format, size_bytes, file_path, artwork_path, content_hash, source, source_id, license_url, search_text, added_at, missing, #artist_id, #album_id, #genre_id |
| CATEGORIE | `category` | **id**, name, key, color, created_at |
| Classer | `track_category` | **#category_id, #track_id**, added_at |
| REGLAGE | `setting` | **key**, value |

Le MPD est dans `src/data/schema.sql`.

## Choix importants

- **Les fichiers audio ne sont pas dans la base.** Elle garde seulement leur chemin relatif : elle reste légère et survit à un changement de dossier.
- **`content_hash`** (l'empreinte) identifie le contenu : le même fichier importé deux fois sous deux noms est reconnu.
- **`missing`** (absent) marque un morceau dont le fichier a disparu, par exemple après un changement de téléphone. Sa ligne et ses catégories restent ; réimporter le même fichier le réactive.
- **`key`** (la clé) est le nom sans accents ni majuscules : « Été » et « ete » ne créent pas deux catégories.
- **3e forme normale respectée, avec une exception voulue :** `search_text` recopie titre, artiste et album pour chercher vite sans accents. L'app le recalcule à chaque correction (UC-07).
- **Suppressions :** effacer une catégorie ne touche jamais aux morceaux. Effacer un morceau le retire de ses catégories, puis l'app efface le fichier et les artistes, albums ou genres devenus vides.

## Couverture

| Use case | Données |
|---|---|
| UC-01, UC-02 | MORCEAU, ARTISTE, ALBUM, GENRE, REGLAGE |
| UC-03 | Toutes, en lecture |
| UC-04 | CATEGORIE, MORCEAU_CATEGORIE |
| UC-06 | MORCEAU (la file d'écoute reste en mémoire) |
| UC-07 | MORCEAU, ARTISTE, ALBUM, GENRE |
| UC-08 | REGLAGE, somme de `size_bytes` |

En V2, les playlists ajouteront deux tables sans modifier les autres.
