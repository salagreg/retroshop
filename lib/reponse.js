'use strict';
// Envoi des réponses HTTP (extrait de server.js en T-24).

// T-26 : pages en UTF-8 (ISO-8859-1 avant) ; à changer en même temps que lib/formulaire.js (B9).
function envoyer(res, html, entetes, statut) {
  res.writeHead(statut || 200, { 'Content-Type': 'text/html; charset=utf-8', ...entetes });
  res.end(Buffer.from(html, 'utf8'));
}

function rediriger(res, adresse, cookies) {
  const entetes = { Location: adresse };
  if (cookies) entetes['Set-Cookie'] = cookies;
  res.writeHead(302, entetes);
  res.end();
}

module.exports = { envoyer, rediriger };
