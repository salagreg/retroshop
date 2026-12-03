'use strict';
// Page d'accueil (extraite de server.js en T-24, refaite en T-26) : offre du jour mise en avant,
// rubriques et produits vedettes.
const { haut, bas } = require('../lib/gabarit');
const { envoyer } = require('../lib/reponse');
const { echapper } = require('../lib/html');
const { lireProduits } = require('../lib/donnees');
const { montant, ttc } = require('../lib/prix');
const { RUBRIQUES, prix, stock, image, grille } = require('../lib/vitrine');

const ID_OFFRE_DU_JOUR = 8;      // le modem 56K, déjà « promo du jour » du site d'origine
const REMISE_NOEL = 10;          // code NOEL10 (CODES_PROMO de server.js) : prix affiché à titre indicatif

function offreDuJour(p) {
  const lien = '/?page=produit&id=' + p.id;
  const avecCode = montant(ttc(p.prix) * (1 - REMISE_NOEL / 100));
  return '<article class="offre">'
    + '<a class="offre-image" href="' + lien + '" tabindex="-1" aria-hidden="true">' + image(p, 600, 450) + '</a>'
    + '<div class="offre-texte">'
    + '<p class="offre-etiquette"><b>Offre du jour</b> <span id="date-du-jour"></span></p>'
    + '<h2 class="offre-nom"><a href="' + lien + '">' + echapper(p.nom) + '</a></h2>'
    + '<p class="offre-desc">' + echapper(p.desc) + ' Le son de la connexion est offert.</p>'
    + '<p class="offre-prix">' + prix(p) + '<span class="offre-code">' + avecCode + ' &euro; avec le code <b>NOEL10</b></span></p>'
    + stock(p)
    + '<p class="minuteur">Se termine dans <time id="minuteur" class="lcd">--:--:--</time></p>'
    + (Number(p.stock) > 0 ? '<a class="bouton" href="/?page=ajout&id=' + p.id + '&qte=1">Ajouter au panier</a>' : '')
    + '</div></article>';
}

function tuilesRubriques(produits) {
  return '<ul class="tuiles-rubriques">' + Object.entries(RUBRIQUES).map(([cat, libelle]) => {
    const dansRubrique = produits.filter((p) => p.cat === cat);
    const vitrine = dansRubrique[0];
    return '<li><a href="/?page=catalogue&cat=' + cat + '">'
      + (vitrine ? image(vitrine, 200, 150, ' loading="lazy"') : '')
      + '<b>' + libelle + '</b><span>' + dansRubrique.length + ' produit' + (dansRubrique.length > 1 ? 's' : '') + '</span></a></li>';
  }).join('') + '</ul>\n';
}

function afficher(req, res) {
  const produits = lireProduits();
  const offre = produits.find((p) => p.id === ID_OFFRE_DU_JOUR) || produits[0];
  let h = haut('Accueil', { titreVisible: false });
  h = h + '<h1 class="bienvenue">Bienvenue sur MEGASHOP 2000 <span>L\'informatique pas chère depuis 1999, livrée chez vous en 48 h.</span></h1>\n';
  h = h + '<section class="une">' + offreDuJour(offre)
    + '<div class="une-cote">'
    + '<a class="tuile tuile-promo" href="/?page=catalogue"><span>Promo de Noël</span><b>-10 %</b><span>sur tout le site avec le code <strong>NOEL10</strong></span></a>'
    + '<a class="tuile tuile-livredor" href="/?page=livredor"><span>Ils nous font confiance</span><b>Le livre d\'or</b><span>Vos messages depuis 2004</span></a>'
    + '</div></section>\n';
  h = h + '<section class="bloc"><h2 class="bloc-titre">Les rubriques</h2>' + tuilesRubriques(produits) + '</section>\n';
  h = h + '<section class="bloc"><div class="bloc-entete"><h2 class="bloc-titre">Nos produits vedettes</h2>'
    + '<a href="/?page=catalogue">Voir tout le catalogue</a></div>' + grille(produits.slice(0, 4)) + '</section>\n';
  h = h + bas();
  envoyer(res, h);
}

module.exports = { afficher };
