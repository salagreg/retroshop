'use strict';
// Envoi des réponses HTTP (extrait de server.js en T-24).

// Les pages sont en ISO-8859-1 : à changer en même temps que lib/formulaire.js (voir B9, T-26).
function envoyer(res, html, entetes, statut) {
  res.writeHead(statut || 200, { 'Content-Type': 'text/html; charset=iso-8859-1', ...entetes });
  res.end(Buffer.from(html, 'latin1'));
}

function rediriger(res, adresse, cookies) {
  const entetes = { Location: adresse };
  if (cookies) entetes['Set-Cookie'] = cookies;
  res.writeHead(302, entetes);
  res.end();
}

module.exports = { envoyer, rediriger };
