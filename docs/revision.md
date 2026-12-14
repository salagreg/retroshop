# Fiche de révision pour l'oral

Pour Grégory et Kilian. Tout ce qui suit renvoie au dépôt : `docs/audit/` pour les chiffres, `CARNET.md` pour les tickets, `docs/bilan.md` pour le recul sur l'IA.

## 1. Le projet en 30 secondes

On a hérité de MEGASHOP 2000, un site marchand Node.js de 2004, sans dépendance ni test. Le but : le sauver sans le réécrire, avec Claude Code encadré par des règles écrites (`AGENTS.md`). Ordre suivi : mesurer, poser un filet de tests, corriger une anomalie par ticket (prouvée par un test rouge puis vert), assainir, moderniser le front, remesurer.

## 2. Les chiffres à connaître (`docs/audit/apres.md`)

| | Avant | Après |
|---|---|---|
| Tests | 0 | 137, lancés sur chaque PR (Node 22, 24, 26) |
| Poids de l'accueil | 2 052 Ko, 28 requêtes | 158 Ko, 8 requêtes (−92 %) |
| Lighthouse accessibilité | 46 | 100 |
| Lighthouse performance (accueil) | 53 | 100 (médiane de 3 passages) |
| Dépendances | 0 | 0 |
| Problèmes de l'audit | 7 critiques, 11 majeurs, 9 mineurs (4 autres découverts en route) | tous les critiques et majeurs corrigés, sauf le mot de passe admin (A6, décision d'équipe) |

Non traités et assumés : mot de passe admin en clair (A6), HTTPS et en-têtes de sécurité (C8, hors périmètre local), découpage de `server.js` incomplet (C1 : panier, commande et admin y sont encore).

## 3. Les failles critiques et leur correction

- **A1 · plantage par URL** : les URL piégées et les erreurs des pages ne font plus planter le serveur (T-13).
- **A2 · prix dans le cookie du panier** : le prix est toujours relu dans le catalogue côté serveur.
- **A3 · remise cumulable dans le cookie** : le cookie garde le code, la remise est calculée côté serveur, un seul code.
- **A4, A5 · XSS** (livre d'or, admin, recherche) : `echapper()` sur toute donnée utilisateur affichée.
- **A6 · admin en GET** : connexion et actions en POST, session en mémoire (cookie `HttpOnly`, `SameSite=Strict`) et jeton anti-CSRF dans chaque formulaire. Sessions expirées après 30 min d'inactivité (C10, T-30).
- **A7 · commandes perdues** : l'hypothèse des accès simultanés a été testée et écartée (T-03). Vraie cause : écriture non atomique. Correction : écriture dans un fichier `.tmp` puis renommage, qui est atomique sur un même disque.

## 4. Les quatre parties techniques (section 6 du bilan)

**`test/aide/port-libre.js`.** Le serveur écoute sur 8080 écrit en dur. Pour lancer plusieurs serveurs de test sans toucher à `server.js`, ce fichier est préchargé (`node -r`) et remplace `http.Server.prototype.listen` : il appelle l'original avec le port 0 (le système choisit un port libre), puis envoie le port au processus de test par `process.send`. `test/aide/serveur.js` copie le dépôt dans un dossier temporaire, lance le serveur dessus et attend ce message : les tests ne touchent jamais `data/`.

**`dimensionsJpeg()` (`test/images.test.js`).** Un JPEG est une suite de blocs : `FF`, un marqueur, puis une longueur sur 2 octets. La fonction part de l'octet 2 (après `FF D8`, début de fichier), saute de bloc en bloc avec cette longueur, et s'arrête au bloc `C0` à `C3` (en-tête de l'image) : hauteur à +5, largeur à +7. Ça permet de vérifier que les photos font au plus 400 × 300 sans ajouter de dépendance.

**Le cache de `lib/donnees.js` (T-23, C4).** `produits.json` était relu sur le disque à chaque page. Il est maintenant lu une fois et gardé dans une `Map`. Chaque lecture renvoie `structuredClone(...)`, une copie complète : modifier le résultat sans l'écrire ne change pas le cache. Chaque écriture par le site met le cache à jour. Limite : une modification du fichier à la main n'est vue qu'au redémarrage.

**Le CSS de T-26 et le test de contraste de T-27.** Couleurs et mesures en variables dans `:root`, mise en page adaptée sous 1000 et 720 px, animations coupées avec `prefers-reduced-motion`. Le test lit ces variables dans `style.css`, calcule la luminance relative de chaque couleur (formule WCAG : chaque canal linéarisé, puis `0.2126 R + 0.7152 G + 0.0722 B`), puis le rapport `(L1 + 0,05) / (L2 + 0,05)`. Il doit valoir au moins 4,5 (niveau AA) pour les 11 paires texte/fond utilisées.

## 5. Ce qu'on retient du travail avec l'IA

- **Points forts** : le filet de tests posé avant toute correction, l'hypothèse A7 vérifiée au lieu d'être crue, la règle des 50 € retrouvée dans un commit de 2004 (B11, T-12).
- **Erreurs** : `quantite()` supprimée lors d'une résolution de conflit (#46, corrigé par #50), d'où GitHub Actions (#51) ; des résultats de tests écrits de tête (T-03) ; des affirmations fausses (CSS « jamais chargé », numéro réutilisable « sans risque »).
- **Jamais confié à l'IA** : commit, push et merge sans accord ; décisions métier ; mot de passe admin ; modification de `avant.md`.
- **À refaire autrement** : résultats attendus toujours calculés, CI dès le premier jour, moins de PR empilées, temps réel mesuré sur tous les tickets.

## 6. Questions probables

- *Pourquoi ne pas avoir tout réécrit ?* Contrainte du sujet, et c'est le risque principal d'une reprise : on perdrait des règles métier qu'on ne connaît pas. Les tests de caractérisation décrivent le comportement existant avant d'y toucher.
- *Comment savez-vous qu'une correction marche ?* Le test est écrit d'abord, vu en échec, puis la correction le fait passer ; la CI le relance sur chaque PR.
- *Pourquoi le mot de passe admin n'est-il pas changé ?* Décision d'équipe : ne jamais faire passer un secret dans un prompt. C'est documenté comme non traité.
- *Pourquoi `server.js` fait-il toujours 531 lignes ?* Le découpage est partiel pour ne pas gêner les corrections en cours, et les corrections de sécurité y ont ajouté du code.
- *Pourquoi aucune dépendance ?* Le site n'en avait pas : `node:test`, `crypto` et `structuredClone` sont fournis par Node.
