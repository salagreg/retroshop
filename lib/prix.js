'use strict';
// Prix, TVA, frais de port et calcul des totaux (extrait de server.js en T-12).
// Un seul endroit pour ces règles : le calcul du panier, de la commande et le
// bandeau du haut de page lisent les mêmes valeurs.

const TVA = 20;               // taux de TVA en % (B5 : 20 % depuis 2014, plus 19,6)
const FRAIS_PORT = 5.9;
const SEUIL_GRATUIT = 50;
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
function ttc(prixHT) {
  return arrondir(Number(prixHT) * (1 + TVA / 100));
}

function francs(euros) {
  return arrondir(euros * EURO_EN_FRANCS);
}

// B5 : un seul calcul des totaux, pour la page panier ET pour la commande.
// Chaque étape est arrondie au centime.
function calculerTotaux(panier, remise) {
  let sousTotal = 0;
  for (const ligne of panier) {
    sousTotal = arrondir(sousTotal + ligne.prix * ligne.qte);
  }
  const montantRemise = arrondir(sousTotal * remise / 100);
  // B11 : gratuite « a partir de 50 » (commit 65e06f1 de 2004), donc 50 € compris
  const port = sousTotal >= SEUIL_GRATUIT ? 0 : FRAIS_PORT;
  return {
    sousTotal,
    remise,
    port,
    apayer: arrondir(sousTotal - montantRemise + port),
  };
}

module.exports = { TVA, FRAIS_PORT, SEUIL_GRATUIT, arrondir, montant, ttc, francs, calculerTotaux };
