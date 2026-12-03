# CLAUDE.md

Toutes les règles du projet sont dans AGENTS.md (source unique, partagée avec les autres outils) :

@AGENTS.md

## Spécifique à Claude Code

- Commencer chaque ticket en mode plan : lire le code concerné, proposer un plan, attendre la validation.
- Répondre en français, de façon concise, une étape à la fois.
- Après une modification : afficher le diff, lancer `npm test`, puis s'arrêter pour relecture humaine.
- Fin de ticket : proposer le message de commit (Conventional Commits) et la ligne de `CARNET.md`.
