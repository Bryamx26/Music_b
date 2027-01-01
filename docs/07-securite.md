# 7b. Sécurité

Pas de compte, pas de serveur, pas de rôle : le risque vient des fichiers reçus, du réseau et de la fabrication de l'APK.

## Ce que l'app a le droit de faire

| Autorisation Android | Demandée | Raison |
|---|---|---|
| Internet | Oui | Catalogue (UC-01) |
| Lecture en arrière-plan | Oui | Écran éteint (UC-06) |
| Empêcher la mise en veille du processeur (`WAKE_LOCK`) | Oui | Sans elle, Android peut couper la musique écran éteint (UC-06). Demandée par le lecteur Media3 |
| Stockage, musique, photos | Non | Le sélecteur d'Android donne seulement les fichiers choisis |
| Micro | Non | `expo-audio` l'ajoute par défaut : régler `recordAudioAndroid: false` |
| Permission interne `…DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` | Ajoutée par AndroidX | Propre à l'app : elle empêche les autres apps de lui envoyer des messages internes |
| Contacts, position, appareil photo | Non | Inutile |

La CI échoue si une autorisation hors de cette liste apparaît dans l'APK.

## Menaces principales

| # | Menace | Parade |
|---|---|---|
| 1 | Fichier audio piégé ou abîmé | Format vérifié par le contenu et pas par l'extension, poids limité, lecture des infos avec délai maximum, erreur isolée au fichier |
| 2 | Nom de fichier malveillant (`../../`) | L'app crée ses propres noms. Le nom reçu sert seulement d'affichage |
| 3 | Texte saisi ou reçu utilisé comme commande | Requêtes SQL paramétrées, `%` et `_` neutralisés dans LIKE, caractères spéciaux neutralisés dans la recherche du catalogue |
| 4 | Réponse du catalogue modifiée ou inattendue | HTTPS obligatoire, HTTP bloqué dans Android, réponse validée champ par champ, MD5 contrôlé |
| 5 | Dépendance ou pipeline compromis | Versions verrouillées, analyse des dépendances et des secrets, actions GitHub épinglées par empreinte de commit, droits minimum du jeton |

Le MD5 sert à repérer les doublons et les fichiers incomplets. Il ne prouve pas l'origine d'un fichier : c'est le rôle de HTTPS.

## Clé de signature de l'APK

- Elle est créée une fois, rangée dans les secrets GitHub, et **copiée par Bryam dans un endroit sûr**.
- Sans elle, aucune mise à jour n'est possible : il faudrait désinstaller l'app, donc perdre les morceaux.
- Elle ne va jamais dans le dépôt. L'analyse des secrets le vérifie à chaque envoi.

## Données personnelles

- Aucun compte, aucune statistique, aucun journal envoyé.
- Internet Archive voit l'adresse IP et les recherches, comme pour une visite de son site. Les réglages le disent en une phrase.
- Les journaux de l'app ne contiennent ni recherches ni noms de fichiers dans la version publiée.
- Désinstaller l'app efface tout.

## Sauvegarde

- La sauvegarde automatique d'Android est limitée à 25 Mo par app. Le dossier `music/` doit en être exclu, sinon rien n'est sauvegardé.
- La base pèse environ 4 Mo pour 10 000 morceaux : elle passe largement.
- À tester avant la livraison : sauvegarder, restaurer, réimporter un fichier et retrouver ses catégories.
