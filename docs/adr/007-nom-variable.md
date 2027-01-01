# ADR 007 : nom variable, identifiant fixe
**Contexte :** le nom « Music_b » est provisoire.
**Décision :** le nom visible vient d'un seul fichier, `config/app.ts`. L'identifiant Android est fixé dès maintenant : `tech.bryam.musique`, d'après le domaine de Bryam.
**Conséquences :** renommer l'app demande une ligne à changer et une nouvelle version. Changer l'identifiant créerait une autre app, sans les morceaux de la première : il ne doit donc contenir ni « Music_b » ni un futur nom.
