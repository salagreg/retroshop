'use strict';
// Calcul et affichage des prix (extrait de server.js en T-24 ; règles de B5, T-10).
const TVA = 20;                 // taux de TVA en % (B5 : 20 % depuis 2014, plus 19,6)
const EURO_EN_FRANCS = 6.55957;

// B5 : tous les montants sont arrondis au centime (EPSILON corrige les cas
// comme 1.005, stocké en 1.00499999... par l'ordinateur)
function arrondir(montant) {
  return Math.round((montant + Number.EPSILON) * 100) / 100;
}

// B5 : affichage d'un montant à la française : 29.9 -> "29,90"
function montant(nombre) {
  return arrondir(nombre).toFixed(2).replace('.', ',');
}

// prix TTC arrondi au centime, à partir du prix HT du catalogue (stocké en texte)
function ttc(prixHt) {
  return arrondir(Number(prixHt) * (1 + TVA / 100));
}

function francs(euros) {
  return arrondir(euros * EURO_EN_FRANCS);
}

module.exports = { TVA, arrondir, montant, ttc, francs };
