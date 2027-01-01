# ADR 006 : Internet Archive à la place de Jamendo
**Contexte :** Jamendo avait été choisi à l'étape 6 sur la base de son API gratuite. La lecture complète de ses conditions (clause 3.3) montre qu'une app ne doit pas offrir d'accès hors ligne au contenu. C'est pourtant le but de celle-ci.
**Décision :** utiliser la collection « netlabels » d'Internet Archive, filtrée sur les licences Creative Commons.
**Conséquences :** ni compte ni clé à protéger. Le poids et l'empreinte MD5 sont connus avant le téléchargement. La recherche rend des albums, pas des morceaux. Les infos sont moins régulières que chez Jamendo. Le catalogue reste derrière une interface, donc remplaçable.
