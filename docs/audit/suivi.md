# Suivi des problèmes

Un problème = une ligne, avec l'identifiant de `avant.md` (qui reste figé).
Les nouveaux problèmes découverts en cours de route reçoivent l'identifiant suivant de leur gravité (A8, B12, C10…) et la mention « découvert en T-xx ».

Statut : **à traiter** · **en cours** · **corrigé** · **non traité** (avec la raison) · **infirmé** (hypothèse fausse).

| # | Gravité | Problème | Statut | Ticket | Test qui le prouve | Commit |
|---|---|---|---|---|---|---|
| A1 | Critique | Une URL fait planter le serveur (regex, produit ou panier inconnu) | à traiter — le cas « panier avec un produit inconnu » est corrigé par T-05 ; restent la recherche et l'ajout d'un produit inconnu | T-13 | `panier.test.js` [A2 corrigé] (cas panier) | |
| A2 | Critique | Prix stocké dans le cookie du panier | **corrigé** : prix toujours relu dans le catalogue, ligne d'un produit inconnu retirée | T-05 | `panier.test.js`, `commande.test.js` [A2 corrigé] | |
| A3 | Critique | Remise en cookie, cumulable, total négatif possible | **corrigé** : le cookie garde le code, la remise est retrouvée côté serveur, un seul code à la fois, code inconnu signalé | T-06 | `panier.test.js`, `commande.test.js` [A3 corrigé] | |
| A4 | Critique | XSS stockée (livre d'or, nom des commandes dans l'admin) | à traiter | | | |
| A5 | Critique | XSS réfléchie dans la recherche | à traiter | | | |
| A6 | Critique | Admin : mot de passe en clair et en GET, actions par GET (CSRF) | non traité (mot de passe, décision d'équipe) / à traiter (reste) | | | |
| A7 | Critique | Pertes de commandes : écriture non atomique | hypothèse en partie infirmée (T-03) : 10 commandes simultanées sont toutes enregistrées, le traitement étant synchrone. Reste à étudier : arrêt du processus pendant l'écriture, site hors ligne après un plantage (A1) | T-07 | `commande.test.js` [A7] | |
| B1 | Majeure | Quantités concaténées (1 + 1 = 11) | **corrigé** : quantités converties en entiers ; quantité ajoutée invalide → 1, ligne du cookie invalide retirée | T-08 | `panier.test.js`, `commande.test.js` [B1 corrigé] | |
| B2 | Majeure | Commande sans validation serveur, stock négatif ou texte | **corrigé côté commande** (panier vide, champs obligatoires, e-mail, code postal, stock insuffisant ou non numérique → refus, rien n'est enregistré) / **à traiter côté admin** (stock saisi négatif ou en texte, après le merge de T-16) | T-09 | `commande.test.js` [B2 corrigé] | |
| B3 | Majeure | Dates fausses (mois −1, année 126) | à traiter (caractérisé pour les commandes) | T-17 | `commande.test.js` [B3] | |
| B4 | Majeure | Tri par prix alphabétique | à traiter | | | |
| B5 | Majeure | Prix HT/TTC incohérents, non arrondis, TVA 19,6 % | à traiter (caractérisé : arrondis) | T-10 | `panier.test.js` [B5] | |
| B6 | Majeure | Compteur +1 par fichier (+28 par visite) | à traiter | | | |
| B7 | Majeure | Numéros de commande réutilisés après suppression | à traiter (**hypothèse confirmée** en T-03 : ids 2, 3, 3) | T-11 | `commande.test.js` [B7] | |
| B8 | Majeure | Formulaire de contact vers un script inexistant | à traiter | | | |
| B9 | Majeure | Accents du livre d'or corrompus | à traiter (hypothèse) | | | |
| B10 | Majeure | 404 renvoyées en statut 200 | à traiter | | | |
| B11 | Majeure | Livraison gratuite annoncée à 40 €, appliquée au-dessus de 50 € | à traiter (caractérisé) | T-12 | `panier.test.js` [B11] | |
| C1 | Mineure | `server.js` monolithique, duplications | à traiter | | | |
| C2 | Mineure | Configuration en dur, chemins relatifs au dossier courant | à traiter | | | |
| C3 | Mineure | `url.parse()` déprécié, logs de debug | à traiter | | | |
| C4 | Mineure | Accès disque synchrones à chaque requête | à traiter | | | |
| C5 | Mineure | Images trop lourdes, fichiers morts publics | à traiter | | | |
| C6 | Mineure | Front non responsive, balises obsolètes, scripts IE/Netscape | à traiter | | | |
| C7 | Mineure | Accessibilité 46/100 | à traiter | | | |
| C8 | Mineure | Pas de HTTPS ni d'en-têtes de sécurité | à traiter | | | |
| C9 | Mineure | README obsolète, pas de script de test | à traiter | | | |
