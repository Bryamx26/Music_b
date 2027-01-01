# ADR 005 : copier les fichiers et les ranger en dernier
**Contexte :** aucun morceau ne doit être perdu ni incomplet.
**Décision :** l'app copie le fichier dans son dossier privé, en passant par `tmp/`. Il n'entre dans la bibliothèque qu'une fois complet et vérifié.
**Conséquences :** un fichier importé occupe deux fois sa place tant que l'original n'est pas supprimé. L'app le rappelle à la fin de l'import.
