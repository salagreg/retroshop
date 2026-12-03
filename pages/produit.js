'use strict';
// Page « Fiche produit » (extraite de server.js en T-24, refaite en T-26).
const { haut, bas } = require('../lib/gabarit');
const { envoyer } = require('../lib/reponse');
const { echapper } = require('../lib/html');
const { getProduit } = require('../lib/donnees');
const { nomRubrique, prix, stock, image } = require('../lib/vitrine');

function fiche(p) {
  const rubrique = nomRubrique(p.cat);
  const reference = 'MS2000-' + String(p.id).padStart(4, '0');
  return '<nav class="ariane" aria-label="Fil d\'Ariane"><a href="/">Accueil</a> › <a href="/?page=catalogue">Catalogue</a> › '
    + (rubrique ? '<a href="/?page=catalogue&cat=' + encodeURIComponent(p.cat) + '">' + rubrique + '</a> › ' : '')
    + '<span>' + echapper(p.nom) + '</span></nav>\n'
    + '<div class="fiche">'
    + '<div class="fiche-image">' + image(p, 800, 600) + '</div>'
    + '<div class="fiche-infos">'
    + '<p class="carte-rubrique">' + rubrique + '</p>'
    + '<h1 class="fiche-nom">' + echapper(p.nom) + '</h1>'
    + '<p class="fiche-ref">Réf. ' + reference + '</p>'
    + '<p class="fiche-desc">' + echapper(p.desc) + '</p>'
    + '<div class="fiche-achat">'
    + '<p class="fiche-prix">' + prix(p) + ' <small>TTC</small></p>'
    + stock(p)
    + (Number(p.stock) > 0
      ? '<form class="fiche-form" action="/" method="get"><input type="hidden" name="page" value="ajout"><input type="hidden" name="id" value="' + p.id + '">'
        + '<label for="qte">Quantité</label><input id="qte" type="number" name="qte" value="1" min="1" max="' + Number(p.stock) + '" inputmode="numeric">'
        + '<button type="submit" class="bouton">Ajouter au panier</button></form>'
      : '')
    + '<ul class="fiche-plus"><li>Livré chez vous en 48 h</li><li>Service client à Lille</li></ul>'
    + '</div></div></div>\n';
}

function afficher(req, res, q) {
  const p = getProduit(q.id);
  let h = haut('Fiche produit', { titreVisible: false });
  if (p == null) {
    h = h + '<div class="message"><h1 class="titre-page">Produit introuvable</h1>'
      + '<p>Ce produit n\'existe pas ou n\'est plus vendu.</p><p><a class="bouton" href="/?page=catalogue">Voir le catalogue</a></p></div>\n';
  } else {
    h = h + fiche(p);
  }
  h = h + bas();
  envoyer(res, h, null, p == null ? 404 : 200);   // B10 : produit inconnu
}

module.exports = { afficher };
