# Audit — état initial (« avant »)

Ticket **T-01** · mesures du 1er décembre 2026 · commit de référence `78ac78e` (dernier commit de Jean-Michel).

> **Document figé.** Il sert de référence pour la comparaison finale : on ne le modifie plus, même quand un problème est corrigé.
> Le suivi se fait dans `docs/audit/suivi.md` avec les mêmes identifiants (A1, B3, C5…), et le bilan final dans `docs/audit/apres.md`.

## 1. Méthode

- **Poids, requêtes, temps** : `node scripts/mesurer.js`. Le script lance le serveur sur une **copie temporaire** du dépôt (les vraies données ne sont pas touchées), charge chaque page puis toutes les ressources qu'elle référence. Temps = médiane de 5 requêtes, en local : c'est le temps de génération du HTML, pas un temps réseau. Limite : le script ne suit pas les `@import` ni les images appelées depuis le CSS (écart < 1 % avec le poids mesuré par Lighthouse).
- **Qualité front** : Lighthouse 12 (Chrome headless, profil mobile par défaut) sur 3 pages.
- **Anomalies** : lecture de `server.js` et `public/js/scripts.js`, puis **chaque anomalie marquée « vérifiée » a été reproduite** avec `curl` sur une copie isolée. Les autres sont des hypothèses à confirmer par un test.
- Environnement : macOS, Node v26.10.0.

## 2. Mesures de référence

### Code

| Indicateur | Valeur |
|---|---|
| `server.js` | 530 lignes, **un seul fichier** : routage, HTML, données et règles métier mélangés |
| `public/js/scripts.js` | 98 lignes (code Dreamweaver / IE / Netscape 4) |
| CSS | `style.css` 136 lignes + `style2.css` 10 lignes (chargé en cascade par `@import`, correctifs Netscape 4) |
| Dépendances | 0 |
| **Tests automatisés** | **0** (pas de script `npm test`) |
| Fichiers morts servis | `public/old/` (version à frames), `public/img/old/photo_vacances_2003.bmp` (1,4 Mo, accessible publiquement), `OLD/server_v1.js.bak` |
| Poids des images produits | 10 JPEG de **~550 Ko** chacun, en 1000×750 px, affichés en 100×75 à 200×150 |

### Pages

| Page | Requêtes | Poids total | HTML | Temps HTML |
|---|---|---|---|---|
| Accueil | 28 | **2 052 Ko** | 6,3 Ko | 1,1 ms |
| Catalogue | 34 | **5 873 Ko** | 10,4 Ko | 0,5 ms |
| Fiche produit | 25 | 957 Ko | 5,6 Ko | 0,6 ms |
| Recherche (« Souris ») | 25 | 920 Ko | 5,5 Ko | 0,5 ms |
| Panier (vide) | 24 | 387 Ko | 4,9 Ko | 0,5 ms |
| Livre d'or | 24 | 388 Ko | 5,9 Ko | 0,4 ms |
| Commande | 24 | 387 Ko | 5,6 Ko | 0,3 ms |
| Contact | 24 | 387 Ko | 5,2 Ko | 0,3 ms |
| Mentions légales | 24 | 387 Ko | 5,2 Ko | 0,3 ms |
| Admin | 24 | 387 Ko | 5,0 Ko | 0,3 ms |

Chaque page demande `/son/fond.mid`, **qui n'existe pas**, et une vingtaine d'images de navigation.

### Lighthouse (mobile)

| Page | Performance | Accessibilité | Bonnes pratiques | SEO | LCP | TBT | Poids |
|---|---|---|---|---|---|---|---|
| Accueil | 53 | **46** | 82 | 83 | 12,0 s | 1 040 ms | 2 061 Ko |
| Catalogue | 75 | **46** | 82 | 83 | **34,4 s** | 0 ms | 5 883 Ko |
| Livre d'or | 92 | 49 | 82 | 83 | 3,4 s | 0 ms | 397 Ko |

## 3. Problèmes trouvés, classés par gravité

Gravité : **Critique** = faille exploitable, perte d'argent ou de données, ou arrêt du site · **Majeure** = résultat faux visible par le client · **Mineure** = dette, confort ou présentation.

### Critique

| # | Problème | Preuve | Statut |
|---|---|---|---|
| A1 | **Une simple URL fait planter le serveur entier** : `/?page=recherche&mot=(` (expression régulière invalide), `/?page=ajout&id=999` (produit inexistant) et un panier contenant un id inconnu. Le processus s'arrête et le site est hors ligne pour tous les clients. | `SyntaxError` / `TypeError … reading 'prix'` / `'nom'`, serveur injoignable ensuite | vérifiée |
| A2 | **Prix stocké dans le cookie du client** (`id:qte:prix`) : le client fixe son propre prix. Panier `1:2:0.01` → total à payer de 5,92 €. | `curl -b 'panier=1:2:0.01'` | vérifiée |
| A3 | **Remise stockée dans un cookie, cumulable sans limite** : `NOEL10` saisi 3 fois donne 30 %. Un cookie `remise=150` donne un **total négatif** (−8,90 €). | `curl` | vérifiée |
| A4 | **XSS stockée dans le livre d'or** : un `<script>` posté est réaffiché tel quel à chaque visiteur. Le nom des commandes est aussi injecté sans échappement dans l'admin (`<b>DUPONT</b>` déjà présent dans les données). | `curl` POST puis GET | vérifiée |
| A5 | **XSS réfléchie dans la recherche** : le terme recherché est réinjecté sans échappement. | `curl` | vérifiée |
| A6 | **Administration non sécurisée** : mot de passe en clair dans le code et passé **dans l'URL en GET** (historique du navigateur, logs), suppression de commandes et modification de stock par simple lien GET (CSRF), lien caché « . » en pied de page. *Le mot de passe n'est volontairement pas traité (décision d'équipe) ; il reste dans l'historique Git.* | lecture + `curl` | vérifiée |
| A7 | **Pertes de commandes** (NOTES : « 2 fois en octobre ») : `commandes.json` est réécrit entièrement à chaque commande, sans écriture atomique ni sauvegarde. Un plantage (cf. A1) pendant l'écriture ou deux commandes simultanées peuvent écraser ou corrompre le fichier. | lecture du code | hypothèse |

### Majeure

| # | Problème | Preuve | Statut |
|---|---|---|---|
| B1 | **Quantités concaténées comme du texte** : ajouter 1 article déjà présent en quantité 1 donne une quantité de **11**. | cookie `1:11:…` | vérifiée |
| B2 | **Commande sans contrôle côté serveur** : un panier vide et des champs vides créent quand même une commande. Le stock peut devenir négatif ou du texte (`"stock":"abc"` via l'admin). | `curl` | vérifiée |
| B3 | **Date de commande fausse** : `1/11/126` pour le 1er décembre 2026 (`getMonth()` commence à 0, `getYear()` renvoie 126). Même bug dans le livre d'or et dans la date affichée en JS. | `curl` | vérifiée |
| B4 | **Tri par prix faux** : les prix sont des chaînes, le tri est alphabétique (`21.40, 23.80, 2.98, 29.78…`). | `curl` | vérifiée |
| B5 | **Prix incohérents** : la recherche affiche le prix **HT**, le catalogue le **TTC**. Les montants ne sont pas arrondis (`29.780399999999997 €`). La TVA est toujours à 19,6 % (20 % depuis 2014). | `curl` | vérifiée |
| B6 | **Compteur de visites faux** : +1 par **fichier** demandé, soit **+28 pour une seule visite** de l'accueil. Il est écrit sur disque à chaque requête. | `scripts/mesurer.js` | vérifiée |
| B7 | **Numéros de commande** = nombre de commandes + 1 : après une suppression dans l'admin, le numéro suivant **réutilise un numéro existant**. | lecture du code | hypothèse |
| B8 | **Formulaire de contact mort** : il poste vers `/cgi-bin/formmail.pl`, qui n'existe pas. | lecture + NOTES | vérifiée |
| B9 | **Accents du livre d'or** : pages servies en ISO-8859-1, mais le serveur décode les formulaires en UTF-8. Les accents envoyés par un navigateur en ISO-8859-1 sont corrompus. | NOTES + lecture | hypothèse |
| B10 | **Erreurs 404 renvoyées avec le statut 200** (pages inconnues, fichiers absents comme `fond.mid`). | `curl` | vérifiée |
| B11 | **Promesse commerciale fausse** : le bandeau annonce la livraison gratuite « dès 40 € », mais le code applique le seuil à 50 € (et strictement au-dessus). | lecture | vérifiée |

### Mineure (dette et front)

| # | Problème |
|---|---|
| C1 | `server.js` monolithique : HTML construit par concaténation, blocs dupliqués (calcul du total ×2, rendu produit ×3, page 404 ×2), variables `TVA` et `tva` en double. |
| C2 | Configuration en dur (port, TVA, frais, seuil, codes promo) ; chemins `data/` relatifs au dossier courant (le site plante s'il n'est pas lancé depuis sa racine). |
| C3 | `url.parse()` déprécié (avertissement Node DEP0169) ; logs de debug laissés (`DEBUG panier`). |
| C4 | Lectures et écritures disque synchrones à chaque requête (le panier relit `produits.json` à chaque ligne). |
| C5 | Images de 550 Ko affichées en vignette (6 Mo pour le catalogue) ; `.bmp` de 1,4 Mo publiquement accessible ; `public/old/` (ancienne version à frames) toujours en ligne ; `style2.css` importé en cascade (requête bloquante supplémentaire) pour Netscape 4. |
| C6 | Front des années 2000 : mise en page en tableaux de 780 px fixes (illisible sur mobile), `<FONT>`, `<MARQUEE>`, `<BLINK>`, `<BGSOUND>`, script de texte défilant permanent (TBT 1 s), clic droit bloqué, code pour IE et Netscape 4. |
| C7 | Accessibilité 46/100 : menu en images sans `alt`, aucun `<label>` de formulaire, contraste (jaune sur bleu, gris sur bleu foncé), pas de `lang` ni de doctype. |
| C8 | Aucun HTTPS, aucun en-tête de sécurité (hors périmètre local, à noter pour un déploiement). |
| C9 | README obsolète (« voir avec Jean-Michel », « optimisé IE6 ») ; `package.json` sans script de test. |

## 4. Priorités proposées

1. **Filet de sécurité** (étape 2) : tests de caractérisation sur le calcul du panier, les remises, les frais de port, la commande et le rendu des pages.
2. **Critiques** dans cet ordre : A1 (disponibilité), A2 et A3 (argent), A4 et A5 (XSS), A7 (données), puis A6 hors mot de passe.
3. **Majeures** : B1, B2, B3, B4, B5, B6 en priorité, car elles touchent directement les commandes.
4. **Assainissement et front** ensuite, mesurés avec le même script pour le rapport « après ».
