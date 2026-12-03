'use strict';
// Page « Catalogue » (extraite de server.js en T-24).
const { haut, bas } = require('../lib/gabarit');
const { envoyer } = require('../lib/reponse');
const { lireProduits } = require('../lib/donnees');
const { montant, ttc, francs } = require('../lib/prix');

function afficher(req, res, q) {
  const p = lireProduits();
  if (q.tri == 'prix') {
    // B4 : les prix sont stockés en chaînes, on les compare comme des nombres
    p.sort((a, b) => Number(a.prix) - Number(b.prix));
  }
  let h = haut('Catalogue');
  h = h + '<FONT SIZE=2>Trier par : <A HREF="/?page=catalogue">defaut</A> | <A HREF="/?page=catalogue&tri=prix">prix</A> &nbsp;&nbsp; Categorie : <A HREF="/?page=catalogue&cat=stockage">stockage</A> | <A HREF="/?page=catalogue&cat=peripheriques">peripheriques</A> | <A HREF="/?page=catalogue&cat=reseau">reseau</A> | <A HREF="/?page=catalogue&cat=consommables">consommables</A></FONT><BR><BR>\n';
  h = h + '<TABLE WIDTH=100% BORDER=1 BORDERCOLOR=#FFFF00 CELLSPACING=0 CELLPADDING=4>\n';
  for (let i = 0; i < p.length; i++) {
    if (p[i].cat == q.cat || q.cat == undefined) {
      h = h + '<TR><TD WIDTH=110 ALIGN=center><A HREF="/?page=produit&id=' + p[i].id + '"><IMG SRC="/img/produits/' + p[i].image + '" WIDTH=100 HEIGHT=75 BORDER=0></A></TD>';
      h = h + '<TD VALIGN=top><FONT SIZE=2><B><A HREF="/?page=produit&id=' + p[i].id + '">' + p[i].nom + '</A></B><BR>' + p[i].desc + '</FONT></TD>';
      h = h + '<TD ALIGN=center WIDTH=90><FONT COLOR=#00FF00 SIZE=2><B>' + montant(ttc(p[i].prix)) + ' &euro;</B></FONT><BR><FONT SIZE=1>(' + montant(francs(ttc(p[i].prix))) + ' F)</FONT><BR><A HREF="/?page=ajout&id=' + p[i].id + '&qte=1"><FONT SIZE=1>Ajouter</FONT></A></TD></TR>\n';
    }
  }
  h = h + '</TABLE>\n';
  h = h + bas();
  envoyer(res, h);
}

module.exports = { afficher };
