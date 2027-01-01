# ADR 003 : expo-audio pour la lecture
**Contexte :** il faut une file d'écoute, l'écran éteint et les boutons suivant / précédent sur l'écran verrouillé.
**Décision :** expo-audio 58, qui gère ces points et reste sous licence MIT.
**Écarté :** Track Player 5, gratuit en usage personnel mais payant pour tout usage commercial.
**Conséquences :** l'aléatoire est calculé par l'app (une permutation de la file). À valider sur un vrai téléphone (R1). L'adaptateur audio permet de changer de bibliothèque sans toucher aux écrans.
