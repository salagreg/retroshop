# Audit — état final (« après »)

Ticket **T-28** · mesures du 4 décembre 2026 · commit `91d75ca` (`main` après le merge de T-09 et T-23).
Lighthouse remesuré après T-31, qui corrige les trois constats de T-28 (C11 à C13).
Référence : `docs/audit/avant.md` (figé), détail ligne à ligne dans `docs/audit/suivi.md`.

## 1. Méthode

Mêmes conditions qu'au départ :
- **Poids, requêtes, temps** : `node scripts/mesurer.js`, sur une copie temporaire du dépôt.
- **Qualité front** : Lighthouse 12 (Chrome headless, profil mobile) sur les mêmes 3 pages.
- Environnement : macOS, Node v26.10.0.

Deux différences à connaître :
- **Script de mesure.** La liste de fichiers du comptage de lignes citait `style2.css`, supprimé depuis : elle est maintenant lue sur le disque (T-28). Les mesures de pages ne changent pas.
- **Lighthouse sur l'accueil.** Il a donné 88, 100 et 100 en performance sur trois passages (TBT 460, 60 et 0 ms) : on retient la médiane. Les autres pages ont été mesurées une fois, comme au départ.

## 2. Mesures avant / après

### Pages

| Page | Requêtes avant → après | Poids avant → après | Gain |
|---|---|---|---|
| Accueil | 28 → **8** | 2 052 → **158 Ko** | −92 % |
| Catalogue | 34 → **13** | 5 873 → **278 Ko** | −95 % |
| Fiche produit | 25 → **4** | 957 → **55 Ko** | −94 % |
| Recherche (« Souris ») | 25 → **4** | 920 → **56 Ko** | −94 % |
| Panier, livre d'or, commande, contact, mentions, admin | 24 → **3** | 387 → **30 Ko** | −92 % |

Toutes les pages répondent 200, et aucune ressource n'est en erreur (`fond.mid` était demandé et introuvable sur chaque page). Le temps de génération du HTML reste inférieur à 4 ms.

### Lighthouse (mobile)

| Page | Performance | Accessibilité | Bonnes pratiques | SEO | LCP | TBT |
|---|---|---|---|---|---|---|
| Accueil | 53 → **100** | 46 → **100** | 82 → **100** | 83 → **100** | 12,0 → **1,4 s** | 1 040 → **90 ms** |
| Catalogue | 75 → **100** | 46 → **100** | 82 → **100** | 83 → **100** | 34,4 → **1,5 s** | 0 → **20 ms** |
| Livre d'or | 92 → **100** | 49 → **100** | 82 → **100** | 83 → **100** | 3,4 → **1,1 s** | 0 → **20 ms** |

Avant T-31, la mesure de T-28 donnait 88 à 91 en accessibilité et 96 en bonnes pratiques, à cause de C11 à C13.

### Code et fiabilité

| Indicateur | Avant | Après |
|---|---|---|
| **Tests automatisés** | 0 | **137**, lancés par `npm test` et par GitHub Actions sur chaque PR (Node 22, 24, 26) |
| Structure | `server.js` seul (530 lignes) | `server.js` (531 lignes) + `lib/` (11 fichiers) + `pages/` (6 fichiers) |
| Dépendances | 0 | 0 |
| Compteur pour une visite de l'accueil | +28 | **+1** |
| Fichiers morts servis | `public/old/`, `.bmp` de 1,4 Mo | aucun (un test le vérifie) |
| `public/` | 7,6 Mo | 300 Ko |

`server.js` a autant de lignes qu'au départ. Le découpage (C1, T-24) n'est pas terminé : panier, commande et administration y sont encore. Les corrections de sécurité et de validation y ont ajouté du code.

## 3. Problèmes traités et non traités

| Gravité | Total | Corrigés | En partie | Non traités |
|---|---|---|---|---|
| Critique (A1–A7) | 7 | 6 | 1 : A6 | — |
| Majeure (B1–B11) | 11 | 11 | — | — |
| Mineure (C1–C10) | 10 | 7 (dont C9 avec T-29, PR #64) | 2 : C1, C4 | 1 : C8 |
| Nouveaux (C11–C13, T-28) | 3 | 3 (T-31) | — | — |

Chaque correction est prouvée par un test vu en échec avant le correctif. Les tests sont marqués de l'identifiant du problème (`[A2 corrigé]`).

### Ce qui n'est pas traité, et pourquoi

| # | Ce qui reste | Raison |
|---|---|---|
| A6 | Mot de passe de l'administration en clair dans le code et dans l'historique Git | Décision d'équipe. Les actions passent en POST avec un jeton anti-CSRF et la session expire, mais le mot de passe doit être changé avant toute mise en ligne. |
| C1 | Panier, commande et administration encore dans `server.js` | Découpage fait par petites étapes, sans gêner les correctifs en cours. Il reste un ticket ouvert (T-24). |
| C4 | Lectures synchrones des commandes, du livre d'or et des contacts | Lectures rares, sans effet mesurable en local. Le catalogue, lu à chaque page, est gardé en mémoire. |
| C8 | Pas de HTTPS ni d'en-têtes de sécurité | Hors périmètre d'un projet en local. Le HTTPS se gère par le serveur placé devant le site, à la mise en ligne. |

## 4. Conclusion

Les **18 problèmes critiques et majeurs** sont corrigés et prouvés par des tests, sauf le mot de passe de l'administration, laissé par décision d'équipe. Le site ne plante plus sur une URL piégée, le client ne fixe plus son prix ni sa remise, les commandes ne se perdent plus, et les pages pèsent **13 à 21 fois moins**.

Les trois constats relevés par Lighthouse en T-28 (C11 à C13) ont été corrigés en T-31, avec un test chacun : les 3 pages mesurées obtiennent 100 dans les 4 catégories. Ils montrent qu'un test d'accessibilité maison (T-27) ne remplace pas une mesure complète : il a été écrit avant cette mesure et ne couvrait pas ces cas.
