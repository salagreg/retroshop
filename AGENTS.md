# AGENTS.md — Règles du projet RetroShop

Fichier d'instructions **commun à tous les agents IA** (Claude Code, Codex, Copilot…).
Source unique de vérité : toute règle vit ici, `CLAUDE.md` ne fait que l'importer.

## 1. Contexte

- Projet EPSI DEVE561 « Coder avec l'IA », **sujet 3 · Sauver RetroShop** (niveau outstanding, jugé sur la démarche).
- Groupe : Grégory Sala (`salagreg`) et Kilian Carasco (`Vador634`). Outil IA : Claude Code pour les deux, GitHub Copilot (VS Code) en secours.
- On hérite de **MEGASHOP 2000**, un e-commerce Node.js en production depuis 2004, sans dépendance, sans test.
- Objectif : **le sauver sans le casser**. On évalue la capacité à encadrer, corriger et mesurer l'IA, pas la quantité de code.

## 2. Mission — ordre imposé

1. **Mesurer** l'état initial (taille du code, poids des pages, temps de chargement, nombre de tests) → `docs/audit/avant.md`.
2. **Filet de sécurité** : tests de caractérisation qui décrivent le comportement *actuel*, bugs compris, **avant** toute modification.
3. **Corriger** anomalies et failles : **une par ticket, chacune prouvée par un test** qui échoue avant et passe après.
4. **Assainir** : structure, duplications, configuration, gestion des données.
5. **Moderniser le front** : poids, performances, lisibilité, mobile, accessibilité de base.
6. **Remesurer** et comparer → rapport d'audit avant/après.

Ne jamais sauter une étape : pas de correction sans test de caractérisation sur la zone concernée.

## 3. Contraintes non négociables

- **Pas de réécriture depuis zéro.** On fait évoluer le code existant, commit après commit. L'historique d'origine est conservé (pas de `rebase`, `reset --hard` ni `push --force` sur `main`).
- **Le site fonctionne à chaque commit** : `npm start` démarre et `npm test` passe.
- Toute nouvelle dépendance ou tout changement d'outillage est **justifié dans `CARNET.md`**. Préférer ce que Node fournit nativement.
- Mieux vaut un audit rigoureux et hiérarchisé qu'une liste de corrections non vérifiées.

## 4. Stack et commandes

- Node.js ≥ 22 (développé avec Node 26), **sans framework**. Serveur : `server.js` (module `http` natif).
- Structure (découpage de `server.js` en cours, T-24) :
  - `server.js` : démarrage, routage et pages pas encore extraites (accueil, catalogue, produit, panier, commande, admin, recherche) ;
  - `lib/` : briques communes (`gabarit`, `reponse`, `erreurs`, `html`, `formulaire`, `statique`, `compteur`, `donnees`, `prix`) ;
  - `pages/` : une page par fichier, exportant des fonctions `(req, res, q)` déclarées dans la table `PAGES` de `server.js`.
- Données : fichiers JSON dans `data/` (produits, commandes, livre d'or, compteur).
- Tests : **`node:test` + `node:assert`** (natifs, zéro dépendance), dans `test/`, fichiers `*.test.js`.
- Commandes :
  - `npm start` — lance le site sur http://localhost:8080 (depuis la racine du dépôt).
  - `npm test` — lance `node --test`.
- Les tests ne doivent **jamais modifier `data/` du dépôt** : ils démarrent le site avec `demarrerServeur()`
  (`test/aide/serveur.js`), qui le lance sur une copie temporaire et un port libre, puis `arreter()` en fin de test.

## 5. Règles de travail avec l'IA — « l'IA propose, l'humain valide »

1. **Aucun code qu'on ne sait pas expliquer.** L'IA explique chaque modification non triviale ; si l'explication n'est pas claire, on simplifie.
2. **Aucun commit sans relecture ni test.** L'IA montre le diff et lance `npm test` ; l'humain relit puis valide le commit.
3. **Petites étapes** : un ticket → un plan → une modification → des tests → un commit.
4. **L'IA ne commit, ne pousse et ne merge jamais sans accord explicite** de l'humain dans la conversation.
5. Avant de coder, l'IA **présente un plan court** et attend la validation. Si le ticket est trop gros, elle propose de le découper.
6. **Pas d'invention** : si l'IA n'est pas sûre d'un comportement, elle le vérifie (lecture du code, test, lancement du serveur) au lieu de supposer.
7. **Aucun secret ni donnée personnelle** dans un prompt, un commit ou un log. Les données de `data/` sont fictives mais traitées comme réelles.
8. Après chaque ticket, l'IA **propose la ligne à ajouter dans `CARNET.md`** (l'humain la complète et la valide).

## 6. Workflow Git

- Un ticket = **une issue GitHub `T-xx`** → une branche → une PR relue par l'autre membre → merge sur `main`.
- Branches : `type/T-xx-description-courte` (ex. `fix/T-07-xss-livre-or`).
- **Conventional Commits en français** :
  - `type(portée): description` — impératif, minuscule, sans point final, ≤ 72 caractères.
  - **La portée est obligatoire** : elle dit quelle partie du site est touchée.
  - Types : `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
  - Portées : `catalogue`, `panier`, `commande`, `livre-or`, `contact`, `recherche`, `admin`, `compteur`,
    `serveur`, `data`, `config`, `front`, `css`, `test`, `outil`, `audit`, `carnet`, `ia`, `git`, `readme`, `github`.
    Ajouter une portée ici avant de l'utiliser.
  - Exemples : `fix(livre-or): echappe le html des messages`, `test(panier): caracterise le calcul des frais de port`.
  - Pied : `Refs #12` / `Closes #12`.
  - Un commit = un sujet.
- Chaque commit de correction contient **le test qui prouve la correction**.
- Une GitHub Action (`.github/workflows/tests.yml`) lance `npm test` sur chaque PR (Node 22, 24 et 26) : **ne pas merger une PR dont la vérification est rouge**, y compris après une résolution de conflit.
- Ne jamais committer : `.DS_Store`, `node_modules/`, `.env`, fichiers de mesure bruts volumineux.

## 7. Conventions de code

- Conserver le style existant tant que la zone n'est pas assainie ; un refactoring est un ticket à part, jamais mélangé à une correction.
- Code nouveau : `const`/`let`, `'use strict'`, fonctions courtes, pas de dépendance cachée au répertoire courant.
- Échapper **toute** donnée utilisateur injectée dans du HTML.
- Messages d'erreur clairs côté utilisateur, détails techniques uniquement dans les logs serveur.

## 8. Documentation à maintenir

- `CARNET.md` — une ligne par ticket : outil/modèle/effort, demande, verdict (accepté / corrigé / rejeté) et raison, temps estimé → réel, commit.
- `docs/audit/` — mesures avant/après et problèmes classés par gravité (critique, majeure, mineure) :
  - `avant.md` est **figé** : ne jamais le modifier, c'est la référence de la comparaison finale ;
  - `suivi.md` est mis à jour **à chaque ticket** (statut, ticket, test, commit) avec les identifiants de `avant.md` ;
    tout nouveau problème découvert y est ajouté, rien n'est jamais supprimé ;
  - `apres.md` est rédigé à l'étape 6 avec `node scripts/mesurer.js` et Lighthouse, dans les mêmes conditions.
- `README.md` — installer, lancer, tester.
- `docs/bilan.md` — bilan critique (1 à 2 pages), rédigé en fin de projet à partir du carnet.
