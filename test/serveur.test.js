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

  assert.match(espace.corps, /Resultats pour : <B>Souris optique<\/B>/);
  assert.match(encode.corps, /Resultats pour : <B>Souris optique<\/B>/);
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
