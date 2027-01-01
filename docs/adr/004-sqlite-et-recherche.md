# ADR 004 : SQLite, SQL direct et colonne de recherche
**Contexte :** pas de nombre maximum de morceaux, recherche sans accents pendant la frappe.
**Décision :** SQLite sans ORM. Une colonne `search_text` normalisée, interrogée avec LIKE.
**Écarté :** l'index plein texte FTS5, inutile ici : moins de 2 ms sur PC pour 10 000 morceaux.
**Conséquences :** la colonne est recalculée à chaque correction de titre, d'artiste ou d'album.
