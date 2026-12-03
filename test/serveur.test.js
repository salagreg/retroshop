'use strict';
// T-24 · Assainissement de server.js : ce que le découpage ne doit pas casser,
// et ce qu'il corrige (C1, C3 de docs/audit/avant.md).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

test("C3 · plus d'avertissement de dépréciation (url.parse) ni de log de debug", async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  await serveur.get('/');
  await serveur.get('/?page=ajout&id=1&qte=1');
  await serveur.get('/css/style.css');

  assert.doesNotMatch(serveur.journal(), /DeprecationWarning/);
  assert.doesNotMatch(serveur.journal(), /DEBUG/);
});

test('les paramètres de l’URL sont lus comme avant (+, %XX, paramètre répété)', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const espace = await serveur.get('/?page=recherche&mot=Souris+optique');
  const encode = await serveur.get('/?page=recherche&mot=Souris%20optique');
  const catalogue = await serveur.get('/?page=catalogue&cat=reseau&tri=prix');

  assert.match(espace.corps, /Résultats pour « <b>Souris optique<\/b> »/);
  assert.match(encode.corps, /Résultats pour « <b>Souris optique<\/b> »/);
  assert.match(catalogue.corps, /<TITLE>MEGASHOP 2000 - Catalogue/);
});

test('un chemin qui remonte au-dessus de public/ ne sert jamais un fichier du serveur', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  for (const chemin of ['/css/..%2F..%2Fserver.js', '/..%2Fserver.js', '/%2e%2e/server.js', '/css/%2e%2e/%2e%2e/data/commandes.json']) {
    const reponse = await serveur.get(chemin);
    assert.ok([403, 404].includes(reponse.statut), `${chemin} → ${reponse.statut}`);
    assert.doesNotMatch(reponse.corps, /require\(|"email"/, chemin);
  }
});

test('un nom de page qui existe sur tout objet JavaScript (constructor, toString…) répond 404', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  for (const page of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    const reponse = await serveur.get('/?page=' + page);
    assert.equal(reponse.statut, 404, page);
  }
  assert.equal(serveur.enVie(), true);
});

test('un fichier dont l’extension est un nom hérité (toString…) est servi en text/plain', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const fs = require('node:fs');
  const path = require('node:path');
  fs.writeFileSync(path.join(serveur.dossier, 'public', 'note.toString'), 'bonjour');

  const reponse = await serveur.get('/note.toString');

  assert.equal(reponse.statut, 200);
  assert.equal(reponse.entetes.get('content-type'), 'text/plain');
});

test('une cible de requête mal formée répond 404 au lieu de 500', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const http = require('node:http');

  // fetch normalise l'adresse : on passe par http.request pour envoyer « //[ » tel quel.
  const statut = await new Promise((resoudre, rejeter) => {
    const req = http.request(serveur.url + '/', { path: '//[' }, (res) => { res.resume(); resoudre(res.statusCode); });
    req.on('error', rejeter);
    req.end();
  });

  assert.equal(statut, 404);
  assert.doesNotMatch(serveur.journal(), /Erreur sur/);
});
