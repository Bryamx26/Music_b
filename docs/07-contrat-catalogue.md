# 7a. Contrat avec le catalogue

L'app n'a pas d'API à elle : ce document remplace `openapi.yaml`. Il décrit ce que l'app demande à Internet Archive (UC-01), sans compte ni clé. Recherche et détail d'un album vérifiés en réel le 1er janvier 2027. Le téléchargement sera vérifié sur le téléphone en tranche 0.

## Interface interne

L'app ne connaît que ces trois fonctions. Un autre catalogue (Sillon en V2) n'aura qu'à les fournir.

```ts
interface Catalog {
  search(text: string, page: number): Promise<{ total: number; albums: CatalogAlbum[] }>
  openAlbum(id: string): Promise<CatalogAlbumDetail>   // morceaux, poids, licence, pochette
  fileUrl(id: string, file: string): string
}
```

## 1. Chercher des albums

`GET https://archive.org/advancedsearch.php`

| Paramètre | Valeur |
|---|---|
| `q` | `collection:netlabels AND mediatype:audio AND (texte)` |
| `fl[]` | `identifier,title,creator,licenseurl,year` |
| `sort[]` | `downloads desc` |
| `rows`, `page` | 30, puis page suivante au défilement |
| `output` | `json` |

- Réponse : `response.numFound` et `response.docs[]`.
- Exemple : « jazz » rend 2 953 albums.
- `licenseurl` peut manquer. Un album sans adresse `creativecommons.org` n'est pas affiché.
- `creator` peut être un texte ou une liste : l'adaptateur accepte les deux.
- Les caractères spéciaux du texte (`+ - : ( ) " * ? /`…) sont neutralisés.
- La recherche part 400 ms après la dernière frappe, à partir de 2 caractères. Une nouvelle recherche annule la précédente.

## 2. Ouvrir un album

`GET https://archive.org/metadata/{identifier}`

| Champ reçu | Usage dans l'app |
|---|---|
| `metadata.title`, `creator`, `date` | Album, artiste, année |
| `metadata.licenseurl` | `license_url` |
| `files[].name` | Adresse du fichier, et `source_id` = `identifier/name` |
| `files[].size` | Poids en octets, reçu en **texte** |
| `files[].length` | Durée, en secondes ou en `mm:ss` |
| `files[].md5` | `content_hash` |
| `files[].title`, `track`, `artist`, `album` | Infos du morceau, parfois absentes |
| `files[].original` | Relie un fichier dérivé à son original |

**Choix du fichier :** un seul par morceau, dans l'ordre MP3, M4A, FLAC, WAV. Les Ogg, ZIP et fichiers techniques sont ignorés, comme les fichiers marqués `private`. Sans titre, le nom du fichier est utilisé.

**Pochette :** l'image JPEG ou PNG de l'album, la plus petite au-dessus de 300 px si l'on peut le savoir, sinon la miniature.

**Genre :** pris dans le fichier audio. Les mots-clés de l'album sont trop irréguliers pour servir de genre.

## 3. Télécharger

`GET https://archive.org/download/{identifier}/{nom encodé}`, en suivant les redirections HTTPS.

- Deux téléchargements à la fois au maximum.
- À la fin, poids et MD5 doivent correspondre à l'étape 2. Sinon, le fichier est effacé.

## Erreurs

| Situation | Comportement | Message |
|---|---|---|
| Pas de réseau | Aucun appel | « Pas de connexion. Ta musique reste disponible. » |
| Plus de 15 s, ou erreur 5xx | 2 nouveaux essais espacés | « Le catalogue ne répond pas. Réessaie dans un moment. » |
| 429 | Respecter `Retry-After` | « Trop de demandes. Reprise dans 30 s. » |
| 404, album vide | Pas de nouvel essai | « Cet album n'est plus disponible. » |
| Coupure | Fichier partiel effacé | « Téléchargement interrompu. » et « Réessayer » |
| MD5 différent | Fichier effacé, 1 nouvel essai | « Fichier reçu incomplet. » |

## Règles de bonne conduite

- Chaque demande s'identifie avec `User-Agent: {nom}/{version}`, comme le demande Internet Archive.
- Pas d'aspiration en masse : uniquement ce que l'utilisateur ouvre ou télécharge.
- Les licences restent consultables dans l'app. Écouter pour soi est permis. Republier un morceau dépend de sa licence.
