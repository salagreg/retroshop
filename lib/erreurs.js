'use strict';
// Pages d'erreur (extraites de server.js en T-24 ; la page 404 y était en double, C1).
const { haut, bas } = require('./gabarit');
const { envoyer } = require('./reponse');

// B10 : page ou fichier inconnu, avec le statut 404.
function introuvable(res) {
  const h = haut('Erreur')
    + '<FONT SIZE=3 COLOR=#FF0000><B>Erreur 404 - Page introuvable</B></FONT><BR><BR><A HREF="/?page=accueil">Retour a l\'accueil</A>\n'
    + bas();
  envoyer(res, h, null, 404);
}

// A1 : une erreur dans une page renvoie une page 500 ; le détail reste dans les logs.
function erreurInterne(res) {
  const h = haut('Erreur')
    + '<FONT SIZE=3 COLOR=#FF0000><B>Une erreur est survenue.</B></FONT><BR><BR>Merci de reessayer plus tard. <A HREF="/?page=accueil">Retour a l\'accueil</A>\n'
    + bas();
  envoyer(res, h, null, 500);
}

module.exports = { introuvable, erreurInterne };
