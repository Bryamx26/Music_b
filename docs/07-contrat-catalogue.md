# 7a. Contrat avec le catalogue

L'app n'a pas d'API à elle : ce document remplace `openapi.yaml`. Il décrit ce que l'app demande à Internet Archive (UC-01), sans compte ni clé. Recherche, détail d'un album, pochettes et redirection d'un fichier vérifiés en réel le 1er janvier 2027, dans un navigateur. Le téléchargement par l'app reste à vérifier sur le téléphone.

## Interface interne

L'app ne connaît que ces fonctions. Elles rendent un résultat ou un problème typé, sans jamais lancer d'erreur. Un autre catalogue (Sillon en V2) n'aura qu'à les fournir.

```ts
interface Catalog {
  search(text, pageNumber, signal): Promise<Result<CatalogPage, CatalogProblem>>
  openAlbum(albumId, signal): Promise<Result<CatalogAlbumDetails, CatalogProblem>>
  fileUrl(albumId, fileName): string
  cover(albumId): { uri, headers }
  pageUrl(albumId): string
}
```

## 1. Chercher des albums

`GET https://archive.org/advancedsearch.php`

| Paramètre | Valeur |
|---|---|
| `q` | `collection:netlabels AND mediatype:audio AND licenseurl:*creativecommons* AND (texte)` |
| `fl[]` | `identifier,title,creator,licenseurl,year` |
| `sort[]` | `downloads desc` |
| `rows`, `page` | 30, puis page suivante au défilement |
| `output` | `json` |

- Réponse : `response.numFound` et `response.docs[]`.
- Exemple : « jazz » rend 2 551 albums.
- Le filtre sur la licence est fait par le serveur : « ambient » rend 19 711 albums sans lui et 16 866 avec. L'app revérifie chaque réponse : un album sans adresse `creativecommons.org` n'est pas affiché.
- `creator` et `year` manquent parfois. `year` est un nombre.
- Pochette dans la liste : `https://archive.org/services/img/{identifier}`, chargée à l'affichage. Pour un album inconnu, l'adresse mène à une image « notfound ». Si rien n'arrive, l'app dessine la sienne.
- `creator` peut être un texte ou une liste : l'adaptateur accepte les deux.
- Seuls des mots sont envoyés : lettres, chiffres, et une apostrophe à l'intérieur d'un mot. Tous les autres signes deviennent des espaces. Le serveur répond par une erreur à la plupart des signes, même précédés d'un `\`, et à une apostrophe isolée.
- Le serveur ne donne que les 10 000 premiers résultats, soit 333 pages.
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
| `files[].title`, `track`, `artist`, `album` | Infos du morceau, souvent absentes ou répétées dans le titre : affichées telles quelles |
| `files[].original` | Relie un fichier dérivé à son original |

**Choix du fichier :** un seul par morceau, dans l'ordre MP3, M4A, FLAC, WAV. Les Ogg, ZIP et fichiers techniques sont ignorés, comme les fichiers marqués `private`. Sans titre, le nom du fichier est utilisé.

**Pochette :** une image `JPEG` déposée avec l'album (`source` = `original`), de 5 Mo au plus, en préférant un nom qui contient « cover », « front » ou « folder ». Sinon, celle de la liste. Les images `PNG` et `Spectrogram` dérivées d'un morceau sont des graphiques du son, pas des pochettes. La pochette contenue dans le fichier audio passe avant.

**Genre :** pris dans le fichier audio. Les mots-clés de l'album sont trop irréguliers pour servir de genre.

## 3. Télécharger

`GET https://archive.org/download/{identifier}/{nom encodé}`, en suivant les redirections HTTPS. Une redirection vers une adresse sans HTTPS est refusée.

- Deux téléchargements à la fois au maximum.
- À la fin, poids et MD5 doivent correspondre à l'étape 2. Sinon, le fichier est effacé.

## Erreurs

| Situation | Comportement | Message |
|---|---|---|
| Pas de réseau, ou archive.org injoignable | Un appel, qui échoue. Savoir avant d'appeler demanderait une autorisation de plus | « Pas de connexion. Ta musique reste disponible. » |
| Plus de 15 s, ou erreur 5xx | 2 nouveaux essais espacés | « Le catalogue ne répond pas. Réessaie dans un moment. » |
| 429 | Respecter `Retry-After`. Pour un fichier, Android ne le transmet pas : attente de 30 s, 2 fois au plus | « Trop de demandes. Reprise dans 30 s. » |
| 404, album vide | Pas de nouvel essai | « Cet album n'est plus disponible. » |
| Coupure | Fichier partiel effacé | « Téléchargement interrompu. » et « Réessayer » |
| MD5 différent | Fichier effacé, 1 nouvel essai | « Fichier reçu incomplet. » |

## Règles de bonne conduite

- Chaque demande s'identifie avec `User-Agent: {nom}/{version}`, comme le demande Internet Archive.
- Pas d'aspiration en masse : uniquement ce que l'utilisateur ouvre ou télécharge.
- Les licences restent consultables dans l'app. Écouter pour soi est permis. Republier un morceau dépend de sa licence.
