# Carnet de bord IA

Une ligne par ticket, remplie au fil de l'eau.
Verdict : **accepté** (tel quel), **corrigé** (résultat modifié) ou **rejeté** (jeté), toujours avec la raison.

| Ticket | Outil, modèle, effort | Ce que j'ai demandé | Verdict et raison | Temps estimé → réel | Commit |
|--------|-----------------------|---------------------|-------------------|---------------------|--------|
| T-00 | Claude Code, Opus 5.5, effort bas | Lire l'énoncé, créer le dépôt, rédiger AGENTS.md / CLAUDE.md / CARNET.md | _à compléter après relecture_ | 30 → ? min | _à compléter_ |
| T-01 | Claude Code, Opus 5.5, effort bas | Mesurer l'état initial et lister les anomalies | Corrigé : mesures faussées par un serveur déjà lancé sur le port 8080 (garde-fou ajouté au script) ; affirmation fausse sur `style2.css` (« jamais chargé ») corrigée après vérification | 45 → 60 min | 0a85641, 987f8cb |
| T-02 | Claude Code, Opus 5.5, effort bas | Outil de test commun : lancer le site sur une copie temporaire et un port libre, sans modifier `server.js` | Accepté : 5 tests verts, données du dépôt intactes, `server.js` non modifié | 30 → 40 min | 147cfc9 |
| T-03 | Claude Code, Opus 5.5, effort bas | Tests de caractérisation du panier, des codes promo, du port et de la commande, bugs compris | Corrigé : 1 attendu deviné par l'IA (`35.68039999999999`) au lieu d'être vérifié, corrigé en `35.6804` après échec du test ; l'hypothèse A7 (accès concurrents) est infirmée par un test | 45 min | 16678b2, 10d1937 |
| T-05 | Claude Code, Opus 5.5, effort bas | A2 : ne plus faire confiance au prix stocké dans le cookie du panier | Accepté : correctif limité à `lirePanier()` ; les tests de frais de port utilisaient des prix inventés (bug A2) et ont été réécrits avec de vrais produits ; le cas « exactement 50 € » n'est plus atteignable, reporté à T-12 | 30 min | 64fff1e |
| T-06 | Claude Code, Opus 5.5, effort bas | A3 : remise cumulable et total négatif via le cookie | Accepté : le cookie ne garde que le code, la remise vient de `CODES_PROMO` ; garde-fou « total jamais négatif » prévu au plan mais abandonné (code mort : remise maximale 10 %) ; `var c` inutilisées laissées pour éviter un conflit avec la pile de Kilian (nettoyage en T-24) | 30 min | 7260cd3 |
| T-08 | Claude Code, Opus 5.5, effort bas | B1 : quantités concaténées (1 + 1 = 11) | Accepté : fonction `quantite()` (entier ≥ 1), utilisée à la lecture du cookie et à l'ajout ; la limite par rapport au stock reste dans T-09 | 20 min | 577459d |
| T-09 | Claude Code, Opus 5.5, effort bas | B2 : vérifier la commande côté serveur (sans la partie admin) | Accepté : `verifierCommande()` appelée avant toute écriture ; en cas de refus, page d'erreur avec lien « retour » plutôt que formulaire pré-rempli (évite de recopier les saisies sans `echapper()`, qui n'existe que dans la pile de Kilian) ; statut 200 gardé (`envoyer()` n'accepte un statut que dans la pile de Kilian) | 30 min | 927093a |

## Choix des outils

- **Claude Code (Opus 5.5)** pour les deux membres : agent en terminal capable de lire tout le dépôt, lancer le serveur et les tests, ce qui colle à un projet de reprise de code existant.
- **`node:test`** pour les tests : natif dans Node, aucune dépendance ajoutée à un projet qui n'en a pas.
- **Outil de secours** en cas de quota épuisé : GitHub Copilot dans VS Code (lit les mêmes règles via `AGENTS.md`).
