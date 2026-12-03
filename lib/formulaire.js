'use strict';
// Lecture des formulaires envoyés en POST (extrait de server.js en T-24).
const querystring = require('node:querystring');
const { erreurInterne } = require('./erreurs');

// B9 : les pages sont en ISO-8859-1, donc les navigateurs envoient les formulaires
// en ISO-8859-1 (é = %E9). querystring décode en UTF-8 par défaut, ce qui corrompait
// les accents : on décode chaque %XX comme un caractère ISO-8859-1.
// ATTENTION (T-26) : juste tant que les pages sont en ISO-8859-1. Si le site passe en
// UTF-8, changer DANS LE MÊME COMMIT le charset de envoyer() (lib/reponse.js) et ce
// décodage (repasser à querystring.parse par défaut), sinon les accents redeviendront
// illisibles. Le test B9 de test/livredor.test.js le détectera.
function decoderLatin1(texte) {
  return texte.replace(/%([0-9A-Fa-f]{2})/g, (tout, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function lireFormulaire(corps) {
  return querystring.parse(corps, null, null, { decodeURIComponent: decoderLatin1 });
}

/**
 * Lit tout le corps de la requête, puis appelle suite(champs) avec le formulaire décodé.
 * A7 : suite() s'exécute après la fin de traiter(), donc hors du try/catch du serveur.
 * Une erreur y arrêtait tout le site : elle renvoie maintenant une page 500.
 */
function recevoirFormulaire(req, res, suite) {
  let corps = '';
  req.on('data', (d) => { corps += d; });
  req.on('end', () => {
    try {
      suite(lireFormulaire(corps));
    } catch (e) {
      console.error('Erreur sur ' + req.method + ' ' + req.url + ' :', e);
      if (!res.headersSent) erreurInterne(res);
    }
  });
}

module.exports = { lireFormulaire, recevoirFormulaire };
