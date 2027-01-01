# 3. Exigences non fonctionnelles

Les valeurs marquées *(hyp.)* sont des estimations à confirmer.

| Exigence | Valeur cible | Raison |
|---|---|---|
| Utilisateurs | 1, sans compte | Usage personnel |
| Plateformes | Android en V1. iPhone en V2, avec le même code | Ni Mac ni iPhone pour tester |
| Hors ligne | Tout fonctionne en mode avion, sauf UC-01 | But principal de l'app |
| Taille de la bibliothèque | Aucun nombre maximum : la limite est l'espace libre du téléphone | Choix de Bryam |
| Réserve d'espace | Import et téléchargement bloqués s'il resterait moins de 1 Go libre *(hyp.)* | Un téléphone plein devient instable |
| Poids maximum d'un fichier | Réglable : 50, 100, 200 ou 500 Mo. 100 Mo au départ, soit environ 40 min de MP3, 15 min de FLAC ou 9 min de WAV | Un fichier trop lourd est écarté et signalé, l'original n'est pas touché |
| Volume de test | 10 000 morceaux | Sans maximum, il faut une taille de référence pour tester |
| Ouverture de la bibliothèque | Moins de 1 s avec 10 000 morceaux | Confort |
| Recherche locale | Moins de 300 ms | Résultats pendant la frappe |
| Lancement d'un morceau | Moins de 500 ms | Fichier local |
| Lecture écran éteint | 60 min sans coupure | UC-06 |
| Formats | MP3, M4A (AAC), FLAC, WAV *(hyp.)* | Lisibles sur Android et iPhone sans conversion |
| Espace disque | Affiché dans l'app. Import et téléchargement refusés proprement s'il manque de la place | Éviter les fichiers incomplets |
| Fiabilité | Aucune perte après une fermeture brutale | Critère de réussite n° 3 |
| Données personnelles | Aucune collecte. Seules les recherches et les demandes de téléchargement partent vers Internet Archive | Vie privée, RGPD |
| Droits | Seuls les albums avec une licence Creative Commons sont affichés. Artiste et licence visibles pour chaque morceau | Licences Creative Commons |
| Sauvegarde | Le classement est inclus dans la sauvegarde Android, pas les fichiers audio *(hyp.)*. Après une restauration, réimporter un fichier lui rend ses catégories | Les fichiers sont trop lourds |
| Langue | Français | |
| Accessibilité | Contrastes WCAG AA, boutons d'au moins 48 px | Usage en marchant |
| Budget | 0 € sur Android | iPhone durable : programme Apple payant |
| Maintenance | Bryam seul | Garder une pile simple |

**Conséquence :** sans serveur, il n'y a ni API à nous ni backend distant. Les étapes 5 et 7 deviennent l'architecture interne de l'app et le contrat avec le catalogue.
