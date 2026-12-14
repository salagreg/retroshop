# Bilan critique de l'usage de l'IA

Outil : Claude Code (Opus 5.5, effort bas) pour les deux membres, avec les mêmes règles (`AGENTS.md`). Les exemples renvoient aux lignes de `CARNET.md` et aux identifiants de l'audit (`docs/audit/avant.md`).

## 1. Ce que l'IA a le mieux fait, et pourquoi

**Construire le filet de sécurité avant de toucher au code.** L'outil de test (T-02) lance le site sur une copie temporaire du dépôt et sur un port libre, sans modifier `server.js`. Tous les tests suivants reposent dessus, et les données de `data/` n'ont jamais été abîmées par un test. L'IA a ensuite écrit des tests de caractérisation qui décrivent les bugs tels quels (`[A2]`), puis les a inversés au moment de la correction (`[A2 corrigé]`). Chaque correction est donc prouvée par un test vu en échec avant.

**Vérifier une hypothèse plutôt que la croire.** L'audit supposait que les commandes perdues (A7) venaient d'accès simultanés. Un test de 10 commandes en même temps l'a infirmé (T-03). Les vraies causes ont été trouvées en relisant le code : écriture non atomique, stock écrit avant la commande, et aucune gestion d'erreur sur les formulaires (T-07).

**Chercher la règle métier dans l'historique.** Pour la livraison gratuite (B11 : 40 € annoncés, plus de 50 € appliqués), l'IA a retrouvé le commit 65e06f1 de 2004, « livraison gratuite a partir de 50 » (T-12). La décision repose sur une trace, pas sur une supposition.

Pourquoi ça a marché : des règles écrites une fois dans `AGENTS.md` (tests d'abord, un ticket par commit, pas d'invention), et des tâches courtes et vérifiables.

## 2. Ses deux erreurs les plus instructives

**Une résolution de conflit qui a cassé `main` (#46, corrigé par #50).** En résolvant un conflit entre deux PR, l'IA a supprimé la fonction `quantite()`. Les tests le détectaient, mais ils n'ont pas été relancés avant le merge. Détection : par Kilian, sur `main`. Leçon : une résolution de conflit est une modification comme une autre. Nous avons ajouté GitHub Actions (#51) : depuis, une PR rouge ne peut plus passer inaperçue.

**Des affirmations sûres d'elles, mais non vérifiées.** En T-03, l'IA a écrit dans un test un résultat de calcul deviné (`35.68039999999999`) au lieu de le calculer : c'est le test lui-même qui a échoué. En T-01, elle a affirmé qu'un fichier CSS n'était « jamais chargé » alors qu'il l'était par `@import`. En T-11, elle a jugé « sans risque » de réutiliser le numéro d'une commande supprimée, alors qu'un client peut l'avoir reçu. Détection : par l'échec d'un test, et par la relecture humaine. Leçon : à partir de T-10, tous les résultats attendus ont été calculés par un script avant d'écrire les tests.

À noter aussi, découvert en fin de projet (T-29) : les commits de Grégory étaient signés `jmichel`, car le dépôt d'origine contenait l'identité Git de l'ancien développeur. Ni l'IA ni nous ne l'avions vérifié au départ.

## 3. Ce que nous avons décidé de ne jamais lui confier

- **Commit, push et merge** : toujours après notre accord explicite, écrit dans `AGENTS.md`.
- **Les décisions métier** : seuil de livraison, TVA à 20 % appliquée aux prix HT, retrait des francs et du chèque, choix de la version du front parmi trois propositions.
- **Le mot de passe de l'administration** : il n'est passé dans aucun prompt pour être changé. Il est laissé en l'état par décision d'équipe, et documenté comme non traité.
- **La référence de départ** : `docs/audit/avant.md` est figé, l'IA ne doit pas le modifier.

## 4. Écart entre le temps estimé et le temps réel

Le temps réel n'a été mesuré que sur les premiers tickets, où il a été dépassé d'environ 30 % : T-01 prévu 45 min, réel 60 min ; T-02 prévu 30 min, réel 40 min. Nous avons ensuite arrêté de le relever pour avancer plus vite. Le carnet ne donne donc que des estimations, et nous ne pouvons pas mesurer l'écart sur l'ensemble du projet : c'est une limite de notre suivi.

## 5. Ce que nous changerions dans notre façon de lui demander les choses

- **Exiger dès le départ que chaque résultat attendu soit calculé ou vérifié**, jamais écrit de tête.
- **Relancer les tests après chaque résolution de conflit**, et mettre en place l'intégration continue dès le premier jour, pas après l'incident.
- **Éviter les piles de PR qui dépendent les unes des autres** : elles ont produit la plupart des conflits. Des tickets plus indépendants, mergés plus vite, auraient suffi.
- **Vérifier l'environnement avant de commencer** : identité Git, serveur déjà lancé sur le port (T-01).
- **Mesurer le temps réel sur tous les tickets**, même grossièrement.

## 6. Parties du dépôt que nous ne savons pas expliquer

_À compléter par chacun, honnêtement, avant l'oral._ Les parties les plus techniques, à relire en priorité :

- `test/aide/port-libre.js` : remplacement de `http.Server.prototype.listen` pour forcer un port libre sans modifier `server.js` ;
- `dimensionsJpeg()` dans `test/images.test.js` : lecture des dimensions dans l'en-tête binaire d'un JPEG ;
- le cache des produits dans `lib/donnees.js` (`structuredClone`, mise à jour à l'écriture) ;
- le CSS du nouveau front (T-26) et le calcul des contrastes du test d'accessibilité (T-27).

### Grégory

Ces quatre parties ont été écrites par l'IA. Je me les suis fait réexpliquer une par une avant l'oral, et je sais maintenant dire ce qu'elles font et pourquoi :
- `port-libre.js` intercepte l'ouverture du port pour donner à chaque test son propre port libre, sans modifier `server.js` ;
- `dimensionsJpeg()` parcourt le fichier bloc par bloc jusqu'à celui qui contient la largeur et la hauteur, ce qui évite une dépendance ;
- le cache lit `produits.json` une seule fois, renvoie une copie à chaque lecture et se met à jour à chaque écriture ;
- les couleurs du front sont des variables CSS, et le test calcule leur contraste avec la formule du W3C (seuil 4,5).

Ce que je ne saurais pas expliquer en détail :
- les constantes de la formule de luminance (`0.03928`, `12.92`, l'exposant `2.4`) : je sais qu'elles viennent de la norme, pas d'où elles sortent ;
- le format JPEG au-delà de ce que lit la fonction : je ne connais pas les autres types de blocs ;
- la mise en page détaillée du CSS de T-26, écrite par Kilian : je connais les choix (couleurs en variables, mise en page adaptée sous 1000 et 720 px), pas chaque règle.

### Kilian

Le CSS de T-26 et le test de contraste de T-27 viennent de mes tickets ; les trois autres parties, je les ai relues en PR puis fait réexpliquer avant l'oral. Je sais dire ce qu'elles font et pourquoi :
- le CSS de T-26 met couleurs, rayons et ombres en variables dans `:root`, adapte la mise en page sous 1000 et 720 px et coupe les animations si l'utilisateur le demande (`prefers-reduced-motion`) ; le choix de la version, parmi les trois proposées par l'IA, est le nôtre ;
- le test de contraste lit les couleurs dans `style.css`, calcule la luminance de chacune puis le rapport `(clair + 0,05) / (foncé + 0,05)`, qui doit atteindre 4,5 pour chaque paire texte/fond utilisée ;
- `port-libre.js` est chargé avant `server.js` (`node -r`) : il demande le port 0, c'est-à-dire un port libre choisi par le système, et renvoie son numéro au test par le canal entre les deux processus (`process.send`) ;
- `dimensionsJpeg()` saute de bloc en bloc grâce à la longueur écrite au début de chacun, jusqu'au bloc d'en-tête de l'image (marqueurs `C0` à `C3`), qui contient la hauteur puis la largeur ;
- le cache garde `produits.json` en mémoire ; `structuredClone` renvoie une copie complète à chaque lecture, pour qu'une modification non enregistrée ne change pas le catalogue.

Ce que je ne saurais pas expliquer en détail :
- les coefficients de la luminance (`0.2126`, `0.7152`, `0.0722`) et la correction gamma : je sais que le vert pèse le plus pour l'œil, pas comment ces valeurs ont été établies ;
- certaines règles décoratives du CSS proposées par l'IA, comme le dégradé conique `--holo` ou les ombres doubles : je sais ce qu'elles affichent, je ne les aurais pas écrites de tête ;
- le fonctionnement interne du canal entre processus de Node, au-delà du message envoyé ;
- les variantes rares du format JPEG que la fonction ne lit pas.
