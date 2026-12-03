'use strict';
// Page « Recherche » (extraite de server.js en T-24).
const { haut, bas } = require('../lib/gabarit');
const { envoyer } = require('../lib/reponse');
const { echapper } = require('../lib/html');
const { lireProduits } = require('../lib/donnees');
const { montant, ttc } = require('../lib/prix');

function afficher(req, res, q) {
  let h = haut('Recherche');
  h = h + '<FORM ACTION="/" METHOD=GET><INPUT TYPE=hidden NAME=page VALUE=recherche><INPUT TYPE=text NAME=mot SIZE=25> <INPUT TYPE=submit VALUE="Chercher"></FORM><BR>\n';
  const mot = q.mot;
  if (mot) {
    // A1 : le mot est cherché tel quel, ses caractères spéciaux ne sont plus interprétés
    const re = new RegExp(mot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const p = lireProduits();
    h = h + '<FONT SIZE=2>Resultats pour : <B>' + echapper(mot) + '</B></FONT><BR><BR>\n';
    let nb = 0;
    for (let i = 0; i < p.length; i++) {
      if (re.test(p[i].nom)) {
        nb++;
        h = h + '<TABLE WIDTH=100% BORDER=1 BORDERCOLOR=#FFFF00 CELLSPACING=0 CELLPADDING=4><TR><TD WIDTH=110 ALIGN=center><A HREF="/?page=produit&id=' + p[i].id + '"><IMG SRC="/img/produits/' + p[i].image + '" WIDTH=100 HEIGHT=75 BORDER=0></A></TD>';
        h = h + '<TD VALIGN=top><FONT SIZE=2><B><A HREF="/?page=produit&id=' + p[i].id + '">' + p[i].nom + '</A></B><BR>' + p[i].desc + '</FONT></TD>';
        h = h + '<TD ALIGN=center WIDTH=90><FONT COLOR=#00FF00 SIZE=2><B>' + montant(ttc(p[i].prix)) + ' &euro;</B></FONT></TD></TR></TABLE>\n';   // B5 : TTC, comme le catalogue
      }
    }
    if (nb == 0) { h = h + '<FONT SIZE=2>Aucun resultat.</FONT>\n'; }
  }
  h = h + bas();
  envoyer(res, h);
}

module.exports = { afficher };
