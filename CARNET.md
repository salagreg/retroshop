# Carnet de bord IA

Une ligne par ticket, remplie au fil de l'eau.
Verdict : **accepté** (tel quel), **corrigé** (résultat modifié) ou **rejeté** (jeté), toujours avec la raison.

| Ticket | Outil, modèle, effort | Ce que j'ai demandé | Verdict et raison | Temps estimé → réel | Commit |
|--------|-----------------------|---------------------|-------------------|---------------------|--------|
| T-00 | Claude Code, Opus 5.5, effort bas | Lire l'énoncé, créer le dépôt, rédiger AGENTS.md / CLAUDE.md / CARNET.md | _à compléter après relecture_ | 30 → ? min | _à compléter_ |

## Choix des outils

- **Claude Code (Opus 5.5)** pour les deux membres : agent en terminal capable de lire tout le dépôt, lancer le serveur et les tests, ce qui colle à un projet de reprise de code existant.
- **`node:test`** pour les tests : natif dans Node, aucune dépendance ajoutée à un projet qui n'en a pas.
- **Outil de secours** en cas de quota épuisé : GitHub Copilot dans VS Code (lit les mêmes règles via `AGENTS.md`).
