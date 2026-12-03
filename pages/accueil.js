'use strict';
// Page d'accueil (extraite de server.js en T-24).
const { haut, bas } = require('../lib/gabarit');
const { envoyer } = require('../lib/reponse');
const { lireProduits } = require('../lib/donnees');
const { montant, ttc } = require('../lib/prix');

function afficher(req, res) {
  const p = lireProduits();
  let h = haut('Accueil');
  h = h + '<CENTER><FONT FACE="Comic Sans MS" SIZE=5 COLOR=#00FF00><B>Bienvenue sur MEGASHOP 2000 !!!</B></FONT><BR>\n';
  h = h + '<FONT SIZE=2>Le site N&deg;1 de l\'informatique pas chere</FONT> <IMG SRC="/img/new.gif" WIDTH=32 HEIGHT=16></CENTER><BR>\n';
  h = h + '<FONT SIZE=2>Vous cherchez du materiel <B>PAS CHER</B> ? Vous etes au bon endroit !!! Plus de 10 produits en stock, livres chez vous en 48h (sauf week-end et jours feries). Paiement par cheque.</FONT><BR><BR>\n';
  h = h + '<CENTER><FONT COLOR=#FFFF00 SIZE=3><B>- Nos produits vedettes -</B></FONT></CENTER><BR>\n';
  h = h + '<TABLE WIDTH=100% BORDER=0><TR>\n';
  for (let i = 0; i < 3; i++) {
    h = h + '<TD ALIGN=center VALIGN=top WIDTH=33%><A HREF="/?page=produit&id=' + p[i].id + '"><IMG SRC="/img/produits/' + p[i].image + '" WIDTH=120 HEIGHT=90 BORDER=2></A><BR><FONT SIZE=2>' + p[i].nom + '</FONT><BR><FONT COLOR=#00FF00 SIZE=2><B>' + montant(ttc(p[i].prix)) + ' &euro; TTC</B></FONT></TD>\n';
  }
  h = h + '</TR></TABLE><BR>\n';
  h = h + '<CENTER><A HREF="/old/frames.html"><FONT SIZE=1>Version a frames (ancienne version du site)</FONT></A></CENTER>\n';
  h = h + bas();
  envoyer(res, h);
}

module.exports = { afficher };
