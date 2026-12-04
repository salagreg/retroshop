'use strict';
// Page « Catalogue » (extraite de server.js en T-24, refaite en T-26) : filtres par rubrique,
// tri, grille de cartes produits.
const { haut, bas } = require('../lib/gabarit');
const { envoyer } = require('../lib/reponse');
const { lireProduits } = require('../lib/donnees');
const { RUBRIQUES, nomRubrique, grille } = require('../lib/vitrine');

function adresse(cat, tri) {
  return '/?page=catalogue' + (cat ? '&cat=' + encodeURIComponent(cat) : '') + (tri ? '&tri=' + tri : '');
}

function lienFiltre(libelle, href, actif, nombre) {
  return '<li><a href="' + href + '"' + (actif ? ' aria-current="true"' : '') + '>' + libelle
    + (nombre == null ? '' : '<span>' + nombre + '</span>') + '</a></li>';
}

function afficher(req, res, q) {
  const tous = lireProduits();
  const p = tous.filter((x) => x.cat == q.cat || q.cat == undefined);
  if (q.tri == 'prix') {
    // B4 : les prix sont stockés en chaînes, on les compare comme des nombres
    p.sort((a, b) => Number(a.prix) - Number(b.prix));
  }
  const titre = nomRubrique(q.cat) || 'Catalogue';
  let h = haut('Catalogue', { titreVisible: false });
  h = h + '<nav class="ariane" aria-label="Fil d\'Ariane"><a href="/">Accueil</a> › '
    + (q.cat ? '<a href="/?page=catalogue">Catalogue</a> › <span>' + titre + '</span>' : '<span>Catalogue</span>') + '</nav>\n';
  h = h + '<div class="avec-filtres">\n<aside class="filtres" aria-label="Filtres">'
    + '<p class="filtres-titre">Rubriques</p><ul>'
    + lienFiltre('Tout le catalogue', adresse(null, q.tri), q.cat == undefined, tous.length)
    + Object.entries(RUBRIQUES).map(([cat, libelle]) =>
      lienFiltre(libelle, adresse(cat, q.tri), q.cat === cat, tous.filter((x) => x.cat === cat).length)).join('')
    + '</ul></aside>\n<div class="resultats">\n'
    + '<div class="resultats-entete"><h1 class="titre-page">' + titre + ' <small>' + p.length + ' produit' + (p.length > 1 ? 's' : '') + '</small></h1>'
    + '<p class="tri">Trier : <a href="' + adresse(q.cat, null) + '"' + (q.tri != 'prix' ? ' aria-current="true"' : '') + '>Pertinence</a>'
    + '<a href="' + adresse(q.cat, 'prix') + '"' + (q.tri == 'prix' ? ' aria-current="true"' : '') + '>Prix croissant</a></p></div>\n'
    + (p.length ? grille(p, 2) : '<p class="vide">Aucun produit dans cette rubrique.</p>\n')
    + '</div>\n</div>\n';
  h = h + bas();
  envoyer(res, h);
}

module.exports = { afficher };
