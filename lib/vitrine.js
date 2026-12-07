'use strict';
// T-26 : éléments de vitrine communs aux pages (carte produit, prix, stock).
const { echapper } = require('./html');
const { montant, ttc } = require('./prix');

const RUBRIQUES = {
  stockage: 'Stockage',
  peripheriques: 'Périphériques',
  reseau: 'Réseau',
  consommables: 'Consommables',
};

function nomRubrique(cat) {
  return Object.hasOwn(RUBRIQUES, cat) ? RUBRIQUES[cat] : '';
}

/** Prix TTC affiché : « 29,88 € ». */
function prix(p) {
  return '<span class="prix">' + montant(ttc(p.prix)) + ' &euro;</span>';
}

/** État du stock : en stock, stock limité (moins de 10) ou rupture. */
function stock(p) {
  const n = Number(p.stock);
  if (!(n > 0)) return '<p class="stock stock-rupture">Rupture de stock</p>';
  if (n < 10) return '<p class="stock stock-faible">Plus que ' + n + ' en stock</p>';
  return '<p class="stock stock-ok">En stock</p>';
}

function image(p, largeur, hauteur, attributs = '') {
  return '<img src="/img/produits/' + echapper(p.image) + '" alt="' + echapper(p.nom) + '" width="' + largeur
    + '" height="' + hauteur + '"' + attributs + '>';
}

/**
 * Carte d'un produit dans une grille (accueil, catalogue, recherche). `niveau` : niveau du titre,
 * qui suit celui de la page (T-31 · C13 : h2 sous le h1 du catalogue, h3 sous les h2 de l'accueil).
 */
function carteProduit(p, niveau = 3) {
  const lien = '/?page=produit&id=' + p.id;
  return '<article class="carte">'
    + '<a class="carte-image" href="' + lien + '" tabindex="-1" aria-hidden="true">' + image(p, 400, 300, ' loading="lazy"') + '</a>'
    + '<p class="carte-rubrique">' + nomRubrique(p.cat) + '</p>'
    + '<h' + niveau + ' class="carte-nom"><a href="' + lien + '">' + echapper(p.nom) + '</a></h' + niveau + '>'
    + '<p class="carte-desc">' + echapper(p.desc) + '</p>'
    + stock(p)
    + '<div class="carte-bas">' + prix(p)
    + (Number(p.stock) > 0
      ? '<a class="bouton bouton-petit" href="/?page=ajout&id=' + p.id + '&qte=1" aria-label="Ajouter ' + echapper(p.nom) + ' au panier">Ajouter</a>'
      : '')
    + '</div></article>';
}

function grille(produits, niveau = 3) {
  return '<div class="grille">' + produits.map((p) => carteProduit(p, niveau)).join('\n') + '</div>\n';
}

module.exports = { RUBRIQUES, nomRubrique, prix, stock, image, carteProduit, grille };
