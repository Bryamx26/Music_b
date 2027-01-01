# Design : cahier des charges du front

Maquettes : « Music_b, maquettes de l'app », six écrans reliés entre eux. Aperçu : `docs/08-maquettes.png`.

Version 2 du 1er janvier 2027. La première direction (affiche de concert) a été refusée par Bryam. Celle-ci part des deux images qu'il a fournies.

## Intention

**Un appareil de mesure éclairé dans la pénombre.** Fond gris fumé, halos de lumière colorée, chiffres en points lumineux et graduations fines, comme le cadran d'une radio.

Quatre règles tiennent tout le style :

1. **Le cadran est la signature.** Toute position ou quantité sur une échelle se lit avec des graduations et une aiguille : temps du morceau, téléchargement, espace libre. Droit en petit, circulaire dans le lecteur.
2. **Une seule couleur vive pour « maintenant ».** L'aiguille `#DDFB4B` marque ce qui est en cours, et rien d'autre.
3. **Les points sont réservés au chiffre principal de l'écran.** Un seul par écran (deux dans le bilan de l'import).
4. **Une catégorie, une couleur.** Elle remplit sa tuile, puis revient en halo dans le lecteur.

**Les références inspirent, elles ne se copient pas.** On reprend l'ambiance (matière, lumière, graduations). La composition, les contenus et le cadran circulaire autour de la pochette sont propres à l'app.

**À éviter :** couleurs, logo et icônes de Spotify, plus de deux halos forts par écran, chiffres en points sous 84 px, texte blanc sur une tuile claire.

## Couleurs

| Nom | Valeur | Usage |
|---|---|---|
| Fumée | `#55565B` → `#434448` → `#2A2B2E` | Fond, de haut en bas |
| Ombre | `#08080A` à 90 %, fondu | Derrière le chiffre principal |
| Nuit | `#141518` | Texte sur tuile, boutons sombres |
| Barre | `#151517` | Navigation et mini-lecteur |
| Blanc | `#FFFFFF` | Texte, bouton principal |
| Gris | `#D6D7DB` | Texte secondaire |
| Aiguille | `#DDFB4B` | En cours, focus |
| Alerte | `#FFB59C` | Erreur, toujours avec un texte |

**Tuiles** (base, halo, couleur du texte, contraste sur la base)

| Nom | Base | Halo | Texte | Contraste |
|---|---|---|---|---|
| Vert | `#86C70B` | `#C4F04A` | Nuit | 8,9 |
| Orange | `#FF7A45` | `#FFB797` | Nuit | 7,1 |
| Bleu | `#3E5FDC` | `#2B2FA6` | Blanc | 5,4 |
| Rose | `#F48FC4` | `#FFC9E4` | Nuit | 8,3 |
| Jaune | `#F0E04A` | `#FFF8B0` | Nuit | 13,4 |
| Turquoise | `#35C2B4` | `#A5F0E6` | Nuit | 8,3 |

Une nouvelle catégorie prend la couleur la moins utilisée. Genres, artistes et albums prennent une des six couleurs, toujours la même pour un même nom. Deux tuiles voisines peuvent donc se ressembler. « Tous les morceaux » et les tuiles « Sans… » sont neutres : fond `#151517`, texte blanc. Un morceau lancé hors catégorie garde un halo gris.

## Typographie

| Rôle | Réglage |
|---|---|
| Chiffre principal | **Doto** 800, points ronds, de 84 à 104 px. Les deux-points sont dessinés à part |
| Titre d'écran | **Geist** 400, 26 px, lettres légèrement serrées |
| Titre du morceau | Geist 400, 27 px, 2 lignes au plus |
| Texte | Geist 400, 16 à 17 px |
| Secondaire | Geist 400, 14 à 15 px, jamais moins de 14 |

Peu de graisses : la hiérarchie vient de la taille et de la lumière. Les deux polices sont sous licence OFL et livrées dans l'app.

## Espacements et formes

Marges de 16 px, 8 px entre les tuiles. Tuiles : rayon 30. Boutons : pilules ou cercles complets. Contours de 1 px, blanc à 45 %. Bouton important : pilule sombre terminée par un cercle blanc qui porte l'icône.

## Le cadran

- **Droit :** 52 graduations de 11 px, qui montent jusqu'à 32 px autour de l'aiguille. Blanc à 80 % avant, 34 % après.
- **Circulaire :** 120 graduations autour de la pochette. On tourne le doigt autour du cadran pour avancer. Le lecteur d'écran le présente comme un réglage, par pas de 5 secondes.
- **Petit anneau :** 36 graduations, pour le mini-lecteur et les téléchargements.
- **Tuile de catégorie :** un trait par morceau, sa hauteur suit la durée (24 premiers morceaux). Dans l'écran de la catégorie, 42 au plus.

Dessin avec `react-native-svg`, recalculé au maximum 4 fois par seconde pendant la lecture.

## Écrans

| Écran | UC | Contenu | Action principale |
|---|---|---|---|
| Ma musique | UC-03, UC-04, UC-06 | Morceau en cours, puis tuiles par catégorie, genre, artiste ou album | Lecture / pause |
| Une catégorie | UC-03, UC-04, UC-06 | Nom, nombre, durées, liste | Lire la catégorie |
| Lecteur | UC-06 | Cadran, pochette, titre, temps, contrôles | Lecture / pause |
| Options d'un morceau (feuille du bas) | UC-04, UC-07 | Ranger, corriger, supprimer | Ranger |
| Corriger un morceau | UC-07 | Titre, artiste, album, genre | Enregistrer |
| Créer ou modifier une catégorie | UC-04 | Nom, couleur, aperçu de la tuile en direct | Créer |
| Catalogue | UC-01 | Recherche, albums, morceaux avec poids | Télécharger |
| Bilan de l'import | UC-02, UC-04 | Ajoutés, écartés avec raison, rangement | Terminer |
| Réglages | UC-08 | Espace libre, poids maximum, crédits, aide batterie | Choisir la limite |

**Navigation :** une barre flottante en bas avec trois onglets et le mini-lecteur. Sur « Ma musique », le mini-lecteur disparaît, car le morceau en cours est déjà en haut. Il revient quand on fait défiler la page. Ni barre ni mini-lecteur dans le lecteur et le bilan. Le bouton retour d'Android ferme d'abord les feuilles, puis le lecteur.

## Composants et états

| Composant | États à prévoir |
|---|---|
| Tuile | Normale, pressée (halo plus fort), vide (« Aucun morceau ») |
| Ligne de morceau | Normale, en lecture (titre couleur aiguille), pressée, fichier absent (grisé, « Réimporter ») |
| Téléchargement | À télécharger avec poids, en attente, en cours (anneau et %), ajouté, trop lourd, échec avec Réessayer |
| Bouton | Normal, pressé, focus (contour aiguille de 2 px), désactivé avec raison |
| Lecteur | Chargement, lecture, pause, erreur et passage au suivant |

**États d'écran**
- **Ma musique vide :** cadran éteint, « Ajoute ta première musique », puis « Importer » et « Ouvrir le catalogue ».
- **Rien en cours :** le chiffre principal devient le nombre de morceaux de la bibliothèque.
- **Recherche sans résultat :** « Rien pour “xyz” dans ta musique », puis « Chercher dans le catalogue ».
- **Chargement :** rien avant 300 ms, puis des tuiles grises. Pas de roue.
- **Hors ligne dans le catalogue :** message et accès à « Ma musique ».

## Adapté à tes usages

- **Sport et marche :** lecture à 88 px, suivant et précédent à 60 px, en bas à portée de pouce.
- **Transport :** tout sauf le catalogue marche sans réseau.
- **Voiture, passager :** temps et titre lisibles de loin.
- **Maison :** option pour garder l'écran allumé dans le lecteur, prévue en V2.

## Mouvement

- L'aiguille avance avec la musique. C'est le seul mouvement permanent.
- À l'ouverture du lecteur, le cadran droit s'enroule en cercle en 350 ms.
- Si Android demande de réduire les animations, l'aiguille avance par pas et l'ouverture est immédiate.

## Accessibilité

Contrastes WCAG AA (4,5 au minimum) : le gris et l'alerte ne s'utilisent pas sur un halo fort. Zones tactiles de 48 px au moins (la zone peut dépasser le dessin du bouton), libellés pour le lecteur d'écran sur chaque icône et chaque cadran, jamais d'information donnée par la couleur seule, textes agrandis jusqu'à 200 % sans perte (le chiffre principal ne grandit pas).

## Ton

Tutoiement, phrases courtes, verbes précis : « Télécharger », « Ranger », « Terminer ». Une erreur dit ce qui s'est passé et quoi faire, sans s'excuser : « 412 Mo, ta limite est de 100 Mo ».
