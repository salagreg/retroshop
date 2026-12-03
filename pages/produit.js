'use strict';
// Page « Fiche produit » (extraite de server.js en T-24).
const { haut, bas } = require('../lib/gabarit');
const { envoyer } = require('../lib/reponse');
const { getProduit } = require('../lib/donnees');
const { montant, ttc, francs } = require('../lib/prix');

function afficher(req, res, q) {
  const p = getProduit(q.id);
  let h = haut('Fiche produit');
  if (p == null) {
    h = h + '<FONT COLOR=#FF0000>Produit inconnu !!!</FONT>\n';
  } else {
    h = h + '<TABLE WIDTH=100%><TR><TD WIDTH=210 VALIGN=top><IMG SRC="/img/produits/' + p.image + '" WIDTH=200 HEIGHT=150 BORDER=3></TD>\n';
    h = h + '<TD VALIGN=top><FONT SIZE=3><B>' + p.nom + '</B></FONT><BR><BR><FONT SIZE=2>' + p.desc + '</FONT><BR><BR>\n';
    h = h + '<FONT COLOR=#00FF00 SIZE=4><B>' + montant(ttc(p.prix)) + ' &euro; TTC</B></FONT><BR><FONT SIZE=1>soit ' + montant(francs(ttc(p.prix))) + ' F</FONT><BR><BR>\n';
    if (p.stock != 0) {
      h = h + '<FONT COLOR=#00FF00 SIZE=2><B>EN STOCK</B> (' + p.stock + ' disponibles)</FONT><BR><BR>\n';
    } else {
      h = h + '<FONT COLOR=#FF0000 SIZE=2><B>RUPTURE DE STOCK</B></FONT><BR><BR>\n';
    }
    h = h + '<FORM ACTION="/" METHOD=GET><INPUT TYPE=hidden NAME=page VALUE=ajout><INPUT TYPE=hidden NAME=id VALUE=' + p.id + '>Quantite : <INPUT TYPE=text NAME=qte VALUE=1 SIZE=2> <INPUT TYPE=submit VALUE="Ajouter au panier"></FORM>\n';
    h = h + '</TD></TR></TABLE>\n';
  }
  h = h + bas();
  envoyer(res, h, null, p == null ? 404 : 200);   // B10 : produit inconnu
}

module.exports = { afficher };
