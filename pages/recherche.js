'use strict';
// Page « Recherche » (extraite de server.js en T-24, refaite en T-26). La recherche se lance
// aussi depuis la barre de l'en-tête (lib/gabarit.js), qui envoie le même formulaire.
const { haut, bas } = require('../lib/gabarit');
const { envoyer } = require('../lib/reponse');
const { echapper } = require('../lib/html');
const { lireProduits } = require('../lib/donnees');
const { grille } = require('../lib/vitrine');

function afficher(req, res, q) {
  const mot = q.mot;
  let h = haut('Recherche', { titreVisible: false });
  h = h + '<h1 class="titre-page">Recherche</h1>\n';
  h = h + '<form class="recherche recherche-page" action="/" method="get" role="search"><input type="hidden" name="page" value="recherche">'
    + '<label class="evitement" for="mot">Rechercher un produit</label>'
    + '<input id="mot" type="search" name="mot" value="' + echapper(mot || '') + '" placeholder="Nom du produit">'
    + '<button type="submit" aria-label="Chercher"><span>Chercher</span></button></form>\n';
  if (mot) {
    // A1 : le mot est cherché tel quel, ses caractères spéciaux ne sont plus interprétés
    const re = new RegExp(mot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const trouves = lireProduits().filter((p) => re.test(p.nom));
    h = h + '<p class="resultats-pour">Résultats pour « <b>' + echapper(mot) + '</b> » : ' + trouves.length + '</p>\n';
    h = h + (trouves.length
      ? grille(trouves, 2)
      : '<p class="vide">Aucun résultat. Essayez un autre mot, ou <a href="/?page=catalogue">parcourez le catalogue</a>.</p>\n');
  }
  h = h + bas();
  envoyer(res, h);
}

module.exports = { afficher };
