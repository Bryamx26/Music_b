# 9. Plan de réalisation

Une branche et une pull request par tranche. Bryam fusionne.

Le 1er janvier 2027, Bryam a demandé de terminer l'app sans s'arrêter entre les tranches. Le reste est regroupé en trois lots : **A** (tranches 2 à 4), **B** (5 et 6) et **C** (7). Chaque lot garde son développement, son contrôle QA et sa pull request.

| Tranche | Contenu | UC | Statut |
|---|---|---|---|
| 0. Squelette | Base, thème, import et lecture simples, CI, APK. Teste R1, R2 et R3 | | Livrée |
| 1. Importer et écouter | Choix de la limite, aléatoire, répétition, fin de liste, icône, défauts D3 à D8 et D10 à D13 | 02, 06 | Livrée |
| 2. Ma musique | Genres, artistes, albums, recherche, défauts D15 à D21 | 03 | En cours |
| 3. Catégories | Créer, ranger, couleurs, écran d'une catégorie | 04 | En cours |
| 4. Corriger et supprimer | Feuille d'options, correction, nettoyage | 07 | En cours |
| 5. Réglages | Espace, limite, crédits, aide batterie, onglets | 08 | En cours |
| 6. Catalogue | Recherche, album, téléchargement | 01 | En cours |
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

## Lot A : ranger sa musique (tranches 2, 3 et 4)

Complète UC-03, UC-04 et UC-07. Hors lot : onglets Catalogue et Réglages, téléchargement, sauvegarde Android.

**Parcourir**

1. Étant donné la bibliothèque, alors « Ma musique » propose Catégories, Genres, Artistes et Albums, en tuiles avec leur nombre de morceaux et un trait par morceau (24 au plus). La section choisie est gardée quand je reviens d'un autre écran.
2. Étant donné la section Catégories, alors la première tuile, neutre, est « Tous les morceaux ».
3. Étant donné des morceaux sans genre, sans artiste ou sans album, alors une dernière tuile « Sans genre », « Inconnu » ou « Sans album » les rassemble. Aucun morceau n'est introuvable.
4. Étant donné une tuile ouverte, alors je vois le nom, le nombre, la durée totale et la liste. « Lire » lance la liste, le bouton voisin la lance en aléatoire. Un album suit ses numéros de piste, le reste est trié par titre.
5. Étant donné deux albums du même nom de deux artistes, alors ce sont deux tuiles, et l'artiste est affiché.
6. Étant donné un morceau lancé depuis une liste, alors la file d'écoute est cette liste.
7. Étant donné 10 000 morceaux, alors la bibliothèque s'ouvre en moins d'une seconde et le défilement reste fluide : rien n'est chargé ou dessiné pour toute la bibliothèque à la fois quand ce n'est pas utile.

**Chercher**

8. Étant donné « Été » dans la bibliothèque, quand je tape « ete », alors je le trouve, par titre, artiste ou album, pendant la frappe et en moins de 300 ms.
9. Étant donné plusieurs mots, alors chaque mot doit être trouvé, dans n'importe quel ordre. « % » et « _ » sont cherchés comme des caractères ordinaires.
10. Étant donné aucun résultat, alors l'écran le dit en citant ma recherche. Le bouton retour d'Android ferme d'abord la recherche.

**Catégories**

11. Étant donné un nom et une des six couleurs, quand je crée une catégorie, alors un aperçu de la tuile suit ma saisie, et la couleur la moins utilisée est proposée d'office.
12. Étant donné un nom vide ou déjà pris (« Été » et « ete » sont le même), alors la création est refusée avec la raison, sans perdre ma saisie.
13. Étant donné un morceau, quand je le range dans « Sport » et « Voiture », alors il apparaît dans les deux. Je peux ranger depuis les options d'un morceau, depuis la catégorie (plusieurs morceaux à la fois, avec recherche) et depuis le bilan de l'import, pour les morceaux qui viennent d'être ajoutés.
14. Étant donné une catégorie, alors je peux la renommer, changer sa couleur, en retirer un morceau, la vider ou la supprimer. Vider et supprimer demandent une confirmation. Les morceaux restent toujours dans la bibliothèque.
15. Étant donné une catégorie vide, alors l'écran le dit et propose d'y ajouter des morceaux.
16. Étant donné une lecture lancée depuis une catégorie, alors le lecteur affiche son nom et sa couleur en halo. Hors catégorie, le halo est gris. Renommer, recolorer ou supprimer cette catégorie ne coupe pas la musique.

**Corriger et supprimer**

17. Étant donné un morceau, dans une liste ou dans le lecteur, alors ses options proposent Ranger, Corriger et Supprimer.
18. Étant donné une correction du titre, de l'artiste, de l'album ou du genre, alors les listes, les tuiles et la recherche sont à jour tout de suite, et après un redémarrage. Un titre vide est refusé. Un autre champ vidé devient « Inconnu » ou « Sans… ».
19. Étant donné un artiste corrigé vers un nom déjà présent, à la casse ou aux accents près, alors il rejoint l'artiste existant. Un artiste, un album ou un genre sans morceau disparaît.
20. Étant donné la correction du morceau en cours, alors le lecteur et l'écran verrouillé changent sans couper la musique.
21. Étant donné une suppression confirmée, alors le fichier et sa pochette sont effacés, l'espace est libéré, et le morceau disparaît de partout. L'original, hors de l'app, n'est pas touché.
22. Étant donné la suppression du morceau en cours, alors le suivant prend sa place. S'il était seul, le lecteur se ferme sans erreur. Un morceau supprimé plus loin dans la file n'est jamais joué.
23. Étant donné une coupure pendant une suppression, alors aucun morceau fantôme ni fichier oublié ne reste après un redémarrage.
24. Étant donné un morceau dont le fichier a disparu, alors ses options proposent Réimporter et Supprimer.

**Écrans et reste**

25. Le mini-lecteur est visible sur tous les écrans de liste, et sur « Ma musique » dès que le morceau en cours sort de l'écran en défilant.
26. Tous ces écrans sont utilisables en 360 × 640 et avec des textes à 200 %, et respectent `design.md` et les contrastes.
27. Les défauts D15 à D21 sont corrigés (`docs/qa/tranche-1.md`).

## Lot B : réglages et catalogue (tranches 5 et 6)

Complète UC-08 et UC-01. Hors lot : sauvegarde Android, animation du cadran.

**Navigation et réglages**

1. Étant donné l'app ouverte, alors la barre du bas a trois onglets, Ma musique, Catalogue et Réglages, sous le mini-lecteur. Chaque onglet garde sa place et sa saisie. Depuis Catalogue ou Réglages, le retour d'Android mène à Ma musique.
2. Étant donné les réglages, alors je vois l'espace libre du téléphone, l'espace total et la place prise par ma musique, à jour après un import, un téléchargement ou une suppression.
3. Étant donné une limite choisie, alors elle vaut tout de suite pour l'import et le catalogue. La baisser ne supprime rien.
4. Étant donné des morceaux du catalogue, alors « Crédits et licences » les liste avec titre, artiste et licence, et ouvre la page de la licence ou de l'album dans le navigateur. Sans morceau, l'écran le dit.
5. Étant donné « La musique se coupe écran éteint ? », alors l'app explique quoi faire en quelques phrases et ouvre les réglages Android de l'app.
6. Étant donné les réglages, alors ils donnent la version de l'app et disent, en une phrase, ce qu'Internet Archive voit quand on utilise le catalogue.

**Chercher dans le catalogue**

7. Étant donné le catalogue sans recherche, alors il propose six styles à toucher : Ambient, Jazz, Électro, Rock, Hip-hop, Classique.
8. Étant donné au moins 2 caractères, alors la recherche part 400 ms après la dernière frappe. Une nouvelle recherche remplace la précédente : une réponse en retard ne s'affiche jamais.
9. Étant donné des résultats, alors je vois leur nombre, puis les albums avec titre, artiste, année et pochette. La suite se charge en défilant, sans doublon.
10. Étant donné un album sans licence Creative Commons, alors il n'apparaît pas.
11. Étant donné une recherche vide de résultat dans « Ma musique », alors je peux la relancer dans le catalogue, déjà remplie.

**Ouvrir et télécharger**

12. Étant donné un album ouvert, alors je vois sa pochette, son titre, son artiste, son année, sa licence, et ses morceaux avec leur durée et leur poids. Un seul fichier par morceau, dans l'ordre MP3, M4A, FLAC, WAV.
13. Étant donné un morceau déjà dans ma musique, alors il est marqué comme tel, même s'il vient d'un import. S'il est trop lourd, l'écran donne son poids, ma limite, et un accès direct au choix de la limite.
14. Étant donné « Télécharger l'album », alors seuls les morceaux absents et permis sont téléchargés, deux à la fois, et le bouton annonce leur poids total.
15. Étant donné un téléchargement, alors je vois sa progression, je peux l'annuler, quitter l'écran et y revenir, et écouter de la musique pendant ce temps.
16. Étant donné un téléchargement fini, alors le morceau est dans « Ma musique » avec titre, artiste, album, numéro, pochette et licence, se lit en mode avion, et ses options (Ranger, Corriger, Supprimer) sont disponibles.
17. Étant donné une coupure, une annulation ou un fichier dont le poids ou l'empreinte ne correspond pas, alors aucun morceau incomplet n'apparaît, rien ne reste dans `tmp/`, et je peux réessayer.
18. Étant donné une fermeture de l'app pendant un téléchargement, alors rien d'incomplet ne reste au redémarrage.
19. Étant donné un téléphone presque plein, alors le téléchargement est refusé avant de commencer, en comptant ceux déjà en cours.
20. Étant donné les erreurs du tableau de `docs/07-contrat-catalogue.md`, alors chacune a le comportement et le message prévus. Une réponse inattendue ne fait jamais planter l'app.
21. Étant donné un morceau du catalogue supprimé, alors je peux le télécharger à nouveau.

**Sécurité et écrans**

22. Toutes les demandes sont en HTTPS, avec le `User-Agent` de l'app. Aucun nom reçu ne sert de chemin de fichier. L'APK ne demande aucune nouvelle autorisation.
23. Hors ligne, le catalogue dit « Pas de connexion. Ta musique reste disponible. » et tout le reste de l'app marche.
24. Tous ces écrans sont utilisables en 360 × 640 et avec des textes à 200 %, et respectent `design.md` et les contrastes.
