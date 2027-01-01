# 2. Use cases

**Acteurs :** l'Auditeur (Bryam), le Catalogue libre (Internet Archive, système externe) et le Système du téléphone (écran verrouillé, écouteurs, appels).

![Diagramme de use cases](02-use-cases.png)

```plantuml
@startuml
left to right direction
actor Auditeur
actor "Catalogue libre" as Catalogue
actor "Système du téléphone" as OS
rectangle "App musique" {
  usecase "UC-01 Télécharger depuis le catalogue" as UC01
  usecase "UC-02 Importer des fichiers" as UC02
  usecase "UC-03 Parcourir et rechercher" as UC03
  usecase "UC-04 Classer par catégories" as UC04
  usecase "UC-05 Gérer ses playlists (V2)" as UC05
  usecase "UC-06 Écouter" as UC06
  usecase "UC-07 Corriger ou supprimer un morceau" as UC07
  usecase "UC-08 Régler l'app" as UC08
}
Auditeur --> UC01
Auditeur --> UC02
Auditeur --> UC03
Auditeur --> UC04
Auditeur --> UC05
Auditeur --> UC06
Auditeur --> UC07
Auditeur --> UC08
UC01 --> Catalogue
UC06 --> OS
@enduml
```

### UC-01 Télécharger depuis le catalogue (indispensable)
- **Précondition :** être connecté à Internet.
- **Scénario :** 1. Saisir un titre, un artiste ou un style. 2. Voir les albums trouvés. 3. Ouvrir un album : morceaux, poids et licence. 4. Télécharger un morceau ou tout l'album. 5. Suivre la progression. 6. Les morceaux arrivent dans la bibliothèque avec leurs infos, leur pochette et leur licence.
- **Erreurs :** pas de connexion, catalogue indisponible, aucun résultat, fichier trop lourd, espace insuffisant, téléchargement coupé, morceau déjà présent, album sans licence claire (non affiché).
- **Acceptation**
  - Étant donné un morceau téléchargeable, quand je le télécharge, alors il se lit en mode avion.
  - Étant donné une coupure réseau en cours de route, alors aucun morceau incomplet n'apparaît et je peux réessayer.
  - Étant donné un morceau plus lourd que la limite, alors il n'est pas téléchargeable et l'écran affiche son poids et un accès à la limite.
  - Étant donné un album de 8 morceaux dont 2 déjà présents, quand je télécharge l'album, alors 6 sont téléchargés.

### UC-02 Importer des fichiers (indispensable)
- **Scénario :** 1. Toucher « Importer ». 2. Choisir un ou plusieurs fichiers. 3. L'app les copie et lit leurs infos. 4. Elle affiche un bilan.
- **Erreurs :** fichier trop lourd, format non pris en charge, fichier abîmé, doublon, espace insuffisant, infos absentes.
- **Acceptation**
  - Étant donné 5 fichiers dont 1 au-dessus du poids maximum, quand je les importe, alors 4 sont ajoutés et le cinquième est écarté, avec son nom, son poids et la limite affichés.
  - Étant donné un téléphone presque plein, alors l'import s'arrête avant d'entamer la réserve, garde les morceaux déjà copiés et liste ceux qui restent.
  - Étant donné 10 fichiers dont 1 abîmé, quand je les importe, alors 9 sont ajoutés et le dixième est signalé par son nom.
  - Étant donné un fichier sans infos, alors son nom sert de titre et l'artiste est « Inconnu ».
  - Étant donné un fichier importé, quand je supprime l'original, alors le morceau se lit toujours.

### UC-03 Parcourir et rechercher (indispensable)
- **Scénario :** 1. Ouvrir la bibliothèque. 2. Filtrer par catégorie, genre, artiste ou album, ou taper une recherche. 3. Ouvrir ou lancer un morceau.
- **Erreurs :** bibliothèque vide, aucun résultat.
- **Acceptation**
  - Étant donné « Été » dans la bibliothèque, quand je tape « ete », alors je le trouve.
  - Étant donné une bibliothèque vide, alors l'écran propose d'importer ou de télécharger.

### UC-04 Classer par catégories (indispensable)
- **Scénario :** 1. Créer une catégorie avec un nom et une couleur. 2. Y ajouter un ou plusieurs morceaux. 3. La renommer, la vider ou la supprimer.
- **Erreurs :** nom vide, nom déjà pris.
- **Acceptation**
  - Étant donné un morceau, quand je l'ajoute à « Sport » et à « Voiture », alors il apparaît dans les deux.
  - Étant donné une catégorie supprimée, alors ses morceaux restent dans la bibliothèque.

### UC-05 Gérer ses playlists (reporté en V2)
- **Scénario :** 1. Créer une playlist. 2. Ajouter des morceaux. 3. Changer l'ordre. 4. Retirer un morceau, renommer ou supprimer la playlist.
- **Erreurs :** nom vide, playlist vide lancée en lecture.
- **Acceptation**
  - Étant donné un ordre modifié, quand je relance l'app, alors l'ordre est conservé.
  - Étant donné une playlist supprimée, alors ses morceaux restent dans la bibliothèque.

### UC-06 Écouter (indispensable)
- **Scénario :** 1. Lancer un morceau, une catégorie, un genre, un artiste ou un album. 2. Lire, mettre en pause, avancer, passer au suivant ou au précédent. 3. Activer l'aléatoire ou la répétition (tout, un seul). 4. Éteindre l'écran et garder les contrôles sur l'écran verrouillé.
- **Erreurs :** fichier manquant ou illisible, appel entrant, écouteurs débranchés.
- **Acceptation**
  - Étant donné une lecture en cours, quand j'éteins l'écran, alors la musique continue et passe au morceau suivant.
  - Étant donné un appel entrant ou des écouteurs débranchés, alors la lecture se met en pause.
  - Étant donné l'aléatoire, alors chaque morceau passe une fois avant toute répétition.
  - Étant donné un fichier illisible, alors l'app le signale et passe au suivant.
  - Étant donné la fin de la liste sans répétition, alors le lecteur revient au premier morceau, en pause.
  - Étant donné une réouverture de l'app, alors aucun morceau n'est chargé.

### UC-07 Corriger ou supprimer un morceau (indispensable)
- **Scénario :** 1. Ouvrir le menu d'un morceau. 2. Corriger titre, artiste, album ou genre, ou supprimer après confirmation.
- **Erreurs :** titre vide, morceau en cours de lecture.
- **Acceptation**
  - Étant donné un morceau supprimé, alors son fichier est effacé, l'espace est libéré et il disparaît de ses catégories.
  - Étant donné la suppression du morceau en cours, alors la lecture passe au suivant sans planter.

### UC-08 Régler l'app (indispensable)
- **Scénario :** 1. Ouvrir les réglages. 2. Voir l'espace utilisé par l'app et l'espace libre. 3. Choisir le poids maximum d'un fichier : 50, 100, 200 ou 500 Mo.
- **Erreurs :** réglage illisible (retour à 100 Mo).
- **Acceptation**
  - Étant donné une limite passée de 100 à 200 Mo, quand j'importe un fichier de 150 Mo, alors il est accepté.
  - Étant donné une limite abaissée, alors aucun morceau déjà présent n'est supprimé.
