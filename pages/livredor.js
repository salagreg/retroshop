'use strict';
// Page « Livre d'or » (extraite de server.js en T-24).
const { haut, bas } = require('../lib/gabarit');
const { envoyer, rediriger } = require('../lib/reponse');
const { echapper, formaterDate, afficherDate } = require('../lib/html');
const { recevoirFormulaire } = require('../lib/formulaire');
const donnees = require('../lib/donnees');

// Messages du plus récent au plus ancien ; tout est échappé (A4), dates corrigées (B3).
function afficher(req, res) {
  const m = donnees.lireLivreDor();
  let h = haut('Livre d\'or');
  h = h + '<FONT SIZE=2>Laissez-nous un petit mot !</FONT><BR><BR>\n';
  h = h + '<FORM ACTION="/?page=livredor_ajout" METHOD=POST><LABEL FOR="livredor-nom">Nom : </LABEL><INPUT TYPE=text NAME=nom ID="livredor-nom" SIZE=20 AUTOCOMPLETE="nickname"><BR><LABEL FOR="livredor-message">Votre message :</LABEL><BR><TEXTAREA NAME=message ID="livredor-message" COLS=40 ROWS=4></TEXTAREA><BR><INPUT TYPE=submit VALUE="Envoyer"></FORM><BR>\n';
  for (let i = m.length - 1; i >= 0; i--) {
    h = h + '<TABLE WIDTH=100% BORDER=1 BORDERCOLOR=#FFFF00 CELLSPACING=0 CELLPADDING=4><TR><TD BGCOLOR=#000066><FONT SIZE=1>' + echapper(m[i].nom) + ' - ' + echapper(afficherDate(m[i].date)) + '</FONT></TD></TR><TR><TD><FONT SIZE=2>' + echapper(m[i].message) + '</FONT></TD></TR></TABLE><BR>\n';
  }
  h = h + bas();
  envoyer(res, h);
}

// Enregistre un message (POST) puis revient au livre d'or.
function ajouter(req, res) {
  recevoirFormulaire(req, res, (f) => {
    const m = donnees.lireLivreDor();
    m.push({ nom: f.nom, message: f.message, date: formaterDate(new Date()) });
    donnees.ecrireLivreDor(m);
    rediriger(res, '/?page=livredor');
  });
}

module.exports = { afficher, ajouter };
