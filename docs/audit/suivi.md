# Suivi des problèmes

Un problème = une ligne, avec l'identifiant de `avant.md` (qui reste figé).
Les nouveaux problèmes découverts en cours de route reçoivent l'identifiant suivant de leur gravité (A8, B12, C10…) et la mention « découvert en T-xx ».

Statut : **à traiter** · **en cours** · **corrigé** · **non traité** (avec la raison) · **infirmé** (hypothèse fausse).

| # | Gravité | Problème | Statut | Ticket | Test qui le prouve | Commit |
|---|---|---|---|---|---|---|
| A1 | Critique | Une URL fait planter le serveur (regex, produit ou panier inconnu) | **corrigé** : URL piégées et erreurs des pages GET (T-13), traitements POST `valider`, `livredor_ajout`, `contact_envoi` et admin (T-07) → page 500, site toujours en ligne | T-13, T-07 | `test/erreurs.test.js`, `test/recherche.test.js`, `test/robustesse.test.js` | 79e6a93 |
| A2 | Critique | Prix stocké dans le cookie du panier | **corrigé** : prix toujours relu dans le catalogue, ligne d'un produit inconnu retirée | T-05 | `panier.test.js`, `commande.test.js` [A2 corrigé] | |
| A3 | Critique | Remise en cookie, cumulable, total négatif possible | **corrigé** : le cookie garde le code, la remise est retrouvée côté serveur, un seul code à la fois, code inconnu signalé | T-06 | `panier.test.js`, `commande.test.js` [A3 corrigé] | |
| A4 | Critique | XSS stockée (livre d'or, nom des commandes dans l'admin) | corrigé | T-14 | `test/livredor.test.js`, `test/admin.test.js` | ce9fd81 |
| A5 | Critique | XSS réfléchie dans la recherche | corrigé | T-15 | `test/recherche.test.js` | b1e0e73 |
| A6 | Critique | Admin : mot de passe en clair et en GET, actions par GET (CSRF) | corrigé (GET, CSRF) / non traité (mot de passe en clair, décision d'équipe) | T-16 | `test/admin.test.js` | 7dfea8f |
| A7 | Critique | Pertes de commandes : écriture non atomique | **corrigé** : accès concurrents écartés par test (T-03) ; écriture atomique des JSON (fichier temporaire puis renommage) ; commande enregistrée avant le stock ; erreurs des formulaires POST → page 500 au lieu d'arrêter le site. Non traité : `data/compteur.txt` (Kilian, `lib/compteur.js`), sans enjeu pour les commandes | T-03, T-07 | `donnees.test.js`, `robustesse.test.js`, `commande.test.js` [A7] | |
| B1 | Majeure | Quantités concaténées (1 + 1 = 11) | **corrigé** : quantités converties en entiers ; quantité ajoutée invalide → 1, ligne du cookie invalide retirée | T-08 | `panier.test.js`, `commande.test.js` [B1 corrigé] | |
| B2 | Majeure | Commande sans validation serveur, stock négatif ou texte | **corrigé** : commande vérifiée avant tout enregistrement (panier vide, champs, e-mail, code postal, stock), refus en 400 avec formulaire pré-rempli et échappé (T-09) ; stock de l'admin limité aux entiers ≥ 0, saisie invalide signalée (T-09 (2)) | T-09 | `commande.test.js`, `admin.test.js` [B2 corrigé] | |
| B3 | Majeure | Dates fausses (mois −1, année 126) | corrigé | T-17 | `test/dates.test.js`, `test/livredor.test.js`, `test/commande.test.js` [B3] | 59cc0ba |
| B4 | Majeure | Tri par prix alphabétique | corrigé | T-18 | `test/pages.test.js` | 5b5fed7 |
| B5 | Majeure | Prix HT/TTC incohérents, non arrondis, TVA 19,6 % | **corrigé** : TVA 20 %, prix TTC partout (recherche comprise), montants arrondis au centime et affichés avec une virgule ; calcul des totaux unique (`calculerTotaux()`) | T-10 | `prix.test.js`, `panier.test.js`, `commande.test.js` [B5 corrigé] | |
| B6 | Majeure | Compteur +1 par fichier (+28 par visite) | corrigé | T-19 | `test/compteur.test.js` | 95c870d |
| B7 | Majeure | Numéros de commande réutilisés après suppression | **corrigé** : numéro = plus grand numéro existant + 1 (`prochainNumero()`) ; limite connue : si la **dernière** commande est supprimée, son numéro peut être redonné | T-11 | `commande.test.js` [B7 corrigé] | |
| B8 | Majeure | Formulaire de contact vers un script inexistant | corrigé | T-20 | `test/contact.test.js` | 93bc658 |
| B9 | Majeure | Accents du livre d'or corrompus | corrigé | T-21 | `test/livredor.test.js` | 6cd220d |
| B10 | Majeure | 404 renvoyées en statut 200 | corrigé | T-22 | `test/erreurs.test.js` | 6765c54 |
| B11 | Majeure | Livraison gratuite annoncée à 40 €, appliquée au-dessus de 50 € | **corrigé** : seuil de 50 € (choix de 2004, commit 65e06f1), 50 € compris (« à partir de ») ; le bandeau lit la même valeur que le calcul (`lib/prix.js`) | T-12 | `calcul.test.js`, `panier.test.js` [B11 corrigé] | |
| C1 | Mineure | `server.js` monolithique, duplications | en cours : gabarit, réponses, erreurs, statiques, compteur, données, prix ; pages accueil, catalogue, produit, recherche, livre d'or, contact sorties dans `pages/` / reste : panier, commande, admin, mentions (après T-07, T-11, T-12) | T-24 | `test/serveur.test.js` + comparaison du HTML avec main | cf2475d |
| C2 | Mineure | Configuration en dur, chemins relatifs au dossier courant | **corrigé** : port et dossiers réunis dans `lib/config.js` ; chemins calculés depuis l'emplacement du code, le site marche lancé de n'importe quel dossier ; port réglable par `PORT` (8080 par défaut) | T-23 | `configuration.test.js` [C2 corrigé] | |
| C3 | Mineure | `url.parse()` déprécié, logs de debug | corrigé | T-24 | `test/serveur.test.js` | 3f03c6e |
| C4 | Mineure | Accès disque synchrones à chaque requête | **corrigé en partie** : produits gardés en mémoire (relus seulement après écriture par le site), fichiers statiques envoyés par morceaux sans bloquer ; restent synchrones les lectures rares (commandes, livre d'or, contacts) et les écritures. Limite : une modification à la main de `produits.json` n'est vue qu'au redémarrage | T-23 | `configuration.test.js` [C4 corrigé] | |
| C5 | Mineure | Images trop lourdes, fichiers morts publics | **corrigé** : photos produits 1000 × 750 → 400 × 300 (~550 Ko → ≤ 25 Ko) ; `.bmp` de 1,4 Mo et `public/old/` supprimés ; bannière (358 Ko) et 20 GIF supprimés une fois inutilisés par le front de T-26 ; un test vérifie que chaque fichier de `public/` est utilisé. Avec T-26 : catalogue 5 873 → 278 Ko, page simple 387 → 30 Ko et 24 → 3 requêtes | T-25 | `images.test.js` | |
| C6 | Mineure | Front non responsive, balises obsolètes, scripts IE/Netscape | **corrigé** : HTML actuel (doctype, lang, viewport, UTF-8), mise en page responsive sans tableau fixe, plus de `<MARQUEE>`/`<BLINK>`/`<BGSOUND>` ni de scripts IE/Netscape ; requêtes : accueil 28 → 8, catalogue 34 → 13. Poids encore dominé par les photos (C5) | T-26 | `front.test.js` | 02f9f29 |
| C7 | Mineure | Accessibilité 46/100 | **corrigé** : `lang` et doctype (T-26), menu en texte, `alt` sur toutes les images, `<label>` sur tous les champs, contrastes WCAG AA (4,5:1) ; vérifié automatiquement sur toutes les pages. Score Lighthouse remesuré en T-28 : 46 → 88 à 91 | T-27 | `accessibilite.test.js` | 440b50a |
| C8 | Mineure | Pas de HTTPS ni d'en-têtes de sécurité | à traiter | | | |
| C9 | Mineure | README obsolète, pas de script de test | à traiter | | | |
| C10 | Mineure | Sessions admin sans expiration ni limite (en mémoire jusqu'au redémarrage) — découvert en T-16, relecture de #33 | corrigé | T-30 | `test/admin.test.js` | 87e04d1 |
| C11 | Mineure | Bouton de recherche sans nom accessible sur mobile (le CSS masque son texte) — découvert en T-28 (Lighthouse) | **corrigé** : `aria-label` sur les 2 boutons de recherche (en-tête et page Recherche) | T-31 | `accessibilite.test.js` [C11] | |
| C12 | Mineure | `/favicon.ico` en 404, erreur dans la console du navigateur — découvert en T-28 (Lighthouse) | **corrigé** : icône `/favicon.svg` déclarée sur chaque page | T-31 | `accessibilite.test.js` [C12 corrigé] | |
| C13 | Mineure | Lien « Administration » du pied repéré par la couleur seule ; titres du catalogue dans le désordre (h1 puis h3) — découvert en T-28 (Lighthouse) | **corrigé** : liens du pied et du fil d'Ariane soulignés ; titres des cartes en h2 sous le h1 (catalogue, recherche) | T-31 | `accessibilite.test.js` [C13 corrigé] | |
