# Carnet de bord IA

Une ligne par ticket, remplie au fil de l'eau.
Verdict : **accepté** (tel quel), **corrigé** (résultat modifié) ou **rejeté** (jeté), toujours avec la raison.

| Ticket | Outil, modèle, effort | Ce que j'ai demandé | Verdict et raison | Temps estimé → réel | Commit |
|--------|-----------------------|---------------------|-------------------|---------------------|--------|
| T-00 | Claude Code, Opus 5.5, effort bas | Lire l'énoncé, créer le dépôt, rédiger AGENTS.md / CLAUDE.md / CARNET.md | _à compléter après relecture_ | 30 → ? min | _à compléter_ |
| T-01 | Claude Code, Opus 5.5, effort bas | Mesurer l'état initial et lister les anomalies | Corrigé : mesures faussées par un serveur déjà lancé sur le port 8080 (garde-fou ajouté au script) ; affirmation fausse sur `style2.css` (« jamais chargé ») corrigée après vérification | 45 → 60 min | 0a85641, 987f8cb |
| T-02 | Claude Code, Opus 5.5, effort bas | Outil de test commun : lancer le site sur une copie temporaire et un port libre, sans modifier `server.js` | Accepté : 5 tests verts, données du dépôt intactes, `server.js` non modifié | 30 → 40 min | 147cfc9 |
| T-03 | Claude Code, Opus 5.5, effort bas | Tests de caractérisation du panier, des codes promo, du port et de la commande, bugs compris | Corrigé : 1 attendu deviné par l'IA (`35.68039999999999`) au lieu d'être vérifié, corrigé en `35.6804` après échec du test ; l'hypothèse A7 (accès concurrents) est infirmée par un test | 45 min | 16678b2, 10d1937 |
| T-04 | Claude Code, Opus 5.5, effort bas | Tests de caractérisation des pages, recherche, livre d'or, admin, 404, compteur et contact (comportement actuel, bugs compris) | _à compléter après relecture_ : 26 tests ajoutés, tous verts sur le code d'origine, chacun marqué de l'identifiant de l'audit ; l'hypothèse B9 est confirmée par un test | ? → ? min | 483e6f2…49e54f5 |
| T-05 | Claude Code, Opus 5.5, effort bas | A2 : ne plus faire confiance au prix stocké dans le cookie du panier | Accepté : correctif limité à `lirePanier()` ; les tests de frais de port utilisaient des prix inventés (bug A2) et ont été réécrits avec de vrais produits ; le cas « exactement 50 € » n'est plus atteignable, reporté à T-12 | 30 min | 64fff1e |
| T-13 | Claude Code, Opus 5.5, effort bas | A1 : plus de plantage sur une URL piégée | _à compléter après relecture_ : recherche littérale, produit inconnu géré à l'ajout et dans le panier, filet d'erreurs (page 500) ; 1er test de recherche écrit par l'IA faux (« ( » trouve bien un produit), corrigé avant commit ; le test de l'outil (T-02) provoque son plantage autrement | ? → ? min | 79e6a93 |
| T-14 | Claude Code, Opus 5.5, effort bas | A4 : échapper toute donnée utilisateur (livre d'or, admin) | _à compléter après relecture_ : fonction echapper() appliquée à l'affichage seulement (stockage inchangé) ; étendue au nom de la page de confirmation de commande, même faille | ? → ? min | ce9fd81 |
| T-15 | Claude Code, Opus 5.5, effort bas | A5 : échapper le terme recherché | _à compléter après relecture_ : une ligne, réutilise echapper() de T-14 | ? → ? min | b1e0e73 |
| T-16 | Claude Code, Opus 5.5, effort bas | A6 : actions admin en POST, mot de passe hors de l'URL | _à compléter après relecture_ : session en mémoire + jeton anti-CSRF, crypto natif ; 1re version avec une erreur d'échappement (\n cassé par le script Python de l'IA), détectée par une vérification de syntaxe avant les tests ; mot de passe inchangé (décision d'équipe) | ? → ? min | 7dfea8f |
| T-17 | Claude Code, Opus 5.5, effort bas | B3 : dates jj/mm/aaaa (commande, livre d'or, JS) | _à compléter après relecture_ : anciennes dates corrigées à l'affichage plutôt que de réécrire data/ ; rouge vérifié (4 échecs) en retirant la correction | ? → ? min | 59cc0ba |
| T-18 | Claude Code, Opus 5.5, effort bas | B4 : tri numérique par prix | _à compléter après relecture_ : correction d'une ligne ; type des prix dans data/ laissé à T-23 ; rouge vérifié | ? → ? min | 5b5fed7 |
| T-19 | Claude Code, Opus 5.5, effort bas | B6 : +1 par page vue | _à compléter après relecture_ : définition retenue : page HTML affichée en GET (hors redirections) ; rouge vérifié (2 échecs) | ? → ? min | 95c870d |
| T-20 | Claude Code, Opus 5.5, effort bas | B8 : formulaire de contact fonctionnel | _à compléter après relecture_ : choix « enregistrer » plutôt que « retirer » (garde le contact, e-mail déjà non fonctionnel d'après le code d'origine) ; messages lus dans l'admin ; rouge vérifié (5 échecs) | ? → ? min | 93bc658 |
| T-21 | Claude Code, Opus 5.5, effort bas | B9 : accents du livre d'or | _à compléter après relecture_ : hypothèse prouvée par un test en T-04 avant correction ; décodage ISO-8859-1 étendu aux 4 formulaires POST (même cause) ; rouge vérifié | ? → ? min | 6cd220d |
| T-22 | Claude Code, Opus 5.5, effort bas | B10 : statut 404 pour pages et fichiers inconnus | _à compléter après relecture_ : statut optionnel ajouté à envoyer() ; produit inconnu aussi en 404 ; 1er essai de modification via un script Python de l'IA abandonné (échappement), fait à la main ; rouge vérifié (3 échecs) | ? → ? min | 6765c54 |

## Choix des outils

- **Claude Code (Opus 5.5)** pour les deux membres : agent en terminal capable de lire tout le dépôt, lancer le serveur et les tests, ce qui colle à un projet de reprise de code existant.
- **`node:test`** pour les tests : natif dans Node, aucune dépendance ajoutée à un projet qui n'en a pas.
- **Outil de secours** en cas de quota épuisé : GitHub Copilot dans VS Code (lit les mêmes règles via `AGENTS.md`).
