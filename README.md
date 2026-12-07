# MEGASHOP 2000

Boutique en ligne de matériel informatique, en production depuis 2004, reprise et remise en état en 2026 (projet EPSI « Sauver RetroShop »).

Le site est un serveur Node.js sans framework ni dépendance. Les données sont stockées dans des fichiers JSON (`data/`).

## Installation

Il faut **Node.js 22 ou plus récent**. Il n'y a aucune dépendance, donc pas de `npm install`.

```sh
git clone https://github.com/salagreg/retroshop.git
cd retroshop
```

## Lancer le site

```sh
npm start
```

Le site est alors sur http://localhost:8080. Il peut être lancé depuis n'importe quel dossier, par exemple `node chemin/vers/retroshop/server.js`.

Pour changer de port, utiliser la variable `PORT` :

```sh
PORT=3000 npm start
```

Pages : accueil, catalogue (par rubrique, tri par prix), fiche produit, recherche, panier, code promo, commande, livre d'or, contact et mentions légales. L'administration (`/?page=admin`) affiche les commandes et les messages de contact, et permet de modifier le stock.

## Tester

```sh
npm test
```

Les tests utilisent `node:test`, intégré à Node. Chaque test lance le site sur une **copie temporaire** du dépôt et sur un port libre. Les fichiers de `data/` ne sont donc jamais modifiés, et les tests peuvent tourner pendant que le site est ouvert.

Les tests sont aussi lancés par GitHub Actions sur chaque pull request, avec Node 22, 24 et 26.

Les tests marqués `[A2 corrigé]`, `[B5 corrigé]`, etc. prouvent la correction d'un problème de l'audit (`docs/audit/avant.md`).

## Mesurer

```sh
node scripts/mesurer.js
```

Ce script mesure le poids des pages, le nombre de requêtes, les temps de réponse et le compteur de visites, sur une copie temporaire du dépôt. Il faut d'abord arrêter le site s'il tourne sur le port 8080.

## Organisation du code

| Dossier | Contenu |
|---|---|
| `server.js` | Démarrage, aiguillage des pages, panier, commande, administration |
| `pages/` | Une page par fichier : accueil, catalogue, produit, recherche, livre d'or, contact |
| `lib/` | Briques communes : gabarit HTML, prix et totaux, accès aux données, configuration, fichiers statiques, erreurs, formulaires |
| `public/` | CSS, JavaScript et photos des produits |
| `data/` | Produits, commandes, livre d'or, messages de contact, compteur de visites |
| `test/` | Tests automatiques (`test/aide/` : outil de lancement sur une copie) |
| `scripts/` | Mesures avant/après |
| `OLD/` | Notes et ancienne version de 2004, gardées pour l'historique |

## Sauvegardes

Toutes les données sont dans `data/`. Pour sauvegarder le site, copier ce dossier, de préférence site arrêté. Les écritures sont atomiques : un arrêt brutal ne laisse plus de fichier à moitié écrit.

## Limites connues

- **Mot de passe de l'administration** : il est écrit dans `server.js` et présent dans l'historique Git. Il n'a pas été changé, par décision d'équipe. Il faut le changer avant toute mise en ligne.
- **Pas de HTTPS** : le site est fait pour tourner derrière un serveur qui gère le HTTPS. Cela n'a pas été traité, car c'est hors du périmètre d'un projet en local.
- Une modification à la main de `data/produits.json` n'est prise en compte qu'au redémarrage du site.

Le détail est dans `docs/audit/suivi.md`.

## Documentation du projet

| Fichier | Contenu |
|---|---|
| `docs/audit/avant.md` | Audit de départ : mesures et 27 problèmes classés par gravité (figé) |
| `docs/audit/suivi.md` | État de chaque problème : corrigé, en partie, non traité, avec la raison |
| `docs/bilan.md` | Bilan critique de l'usage de l'IA |
| `CARNET.md` | Carnet de bord IA, une ligne par ticket |
| `AGENTS.md`, `CLAUDE.md` | Règles données aux assistants IA |

## Équipe

Grégory Sala (salagreg) et Kilian Carasco (Vador634). Chaque ticket est une issue GitHub, puis une branche et une pull request relue par l'autre membre.

Les commits de Grégory faits avant le 3 décembre 2026 sont signés `jmichel`. Le dépôt d'origine contenait l'identité Git de l'ancien développeur, et elle passait avant celle de Grégory. Ces commits sont reconnaissables à leur date (2026) et à leurs pull requests, ouvertes par salagreg.
