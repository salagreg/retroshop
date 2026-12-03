'use strict';
// Page « Contact » (extraite de server.js en T-24).
// B8 : le formulaire postait vers /cgi-bin/formmail.pl, qui n'existe pas. Le message est
// enregistré dans data/contacts.json et lu dans l'admin (pas d'envoi d'e-mail : il ne
// marchait pas sur le serveur, cf. TODO de la commande).
const { haut, bas } = require('../lib/gabarit');
const { envoyer, rediriger } = require('../lib/reponse');
const { echapper, formaterDate } = require('../lib/html');
const { recevoirFormulaire } = require('../lib/formulaire');
const donnees = require('../lib/donnees');

function formulaireContact(email, message) {
  return '<FORM ACTION="/?page=contact_envoi" METHOD=POST><LABEL FOR="contact-email">Votre email : </LABEL><INPUT TYPE=email NAME=email ID="contact-email" SIZE=25 AUTOCOMPLETE="email" VALUE="' + echapper(email) + '"><BR><LABEL FOR="contact-message">Votre message :</LABEL><BR><TEXTAREA NAME=message ID="contact-message" COLS=40 ROWS=5>' + echapper(message) + '</TEXTAREA><BR><INPUT TYPE=submit VALUE="Envoyer"></FORM>\n';
}

function afficher(req, res, q) {
  let h = haut('Contact');
  h = h + '<FONT SIZE=2>MEGASHOP 2000<BR>12 rue des Lilas<BR>59000 LILLE<BR>Tel : 03 20 00 00 00 (de 9h a 12h)<BR>Email : <A HREF="mailto:jm@megashop2000.fr">jm@megashop2000.fr</A></FONT><BR><BR>\n';
  if (q.envoye == '1') {
    h = h + '<FONT SIZE=2 COLOR=#00FF00><B>Merci, votre message a bien ete enregistre. Nous vous repondrons par email.</B></FONT><BR><BR>\n';
  }
  h = h + formulaireContact();
  h = h + bas();
  envoyer(res, h);
}

// Contrôle l'email et le message (POST), les enregistre puis affiche le remerciement.
function enregistrer(req, res) {
  recevoirFormulaire(req, res, (f) => {
    const email = String(f.email || '').trim();
    const message = String(f.message || '').trim();
    if (email.indexOf('@') == -1 || message == '') {
      let h = haut('Contact');
      h = h + '<FONT SIZE=2 COLOR=#FF0000><B>Merci d\'indiquer votre email et votre message.</B></FONT><BR><BR>\n';
      h = h + formulaireContact(email, message);
      h = h + bas();
      envoyer(res, h);
      return;
    }
    const messages = donnees.lireContacts();
    messages.push({ email, message, date: formaterDate(new Date()) });
    donnees.ecrireContacts(messages);
    rediriger(res, '/?page=contact&envoye=1');
  });
}

module.exports = { afficher, enregistrer };
