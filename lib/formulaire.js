'use strict';
// Lecture des formulaires envoyés en POST (extrait de server.js en T-24).
const querystring = require('node:querystring');
const { erreurInterne } = require('./erreurs');

// B9, puis T-26 : les pages sont servies en UTF-8 (lib/reponse.js), donc les navigateurs
// envoient les formulaires en UTF-8 (é = %C3%A9), que querystring décode par défaut.
// De T-21 à T-26, les pages étaient en ISO-8859-1 et ce décodage l'était aussi :
// les deux doivent toujours changer ensemble (test B9 de test/livredor.test.js).
function lireFormulaire(corps) {
  return querystring.parse(corps);
}

/**
 * Lit tout le corps de la requête, puis appelle suite(champs) avec le formulaire décodé.
 * A7 : suite() s'exécute après la fin de traiter(), donc hors du try/catch du serveur.
 * Une erreur y arrêtait tout le site : elle renvoie maintenant une page 500.
 */
function recevoirFormulaire(req, res, suite) {
  const morceaux = [];
  req.on('data', (d) => morceaux.push(d));
  req.on('end', () => {
    try {
      // Buffer.concat : un caractère UTF-8 coupé entre deux morceaux reste entier.
      suite(lireFormulaire(Buffer.concat(morceaux).toString('utf8')));
    } catch (e) {
      console.error('Erreur sur ' + req.method + ' ' + req.url + ' :', e);
      if (!res.headersSent) erreurInterne(res);
    }
  });
}

module.exports = { lireFormulaire, recevoirFormulaire };
