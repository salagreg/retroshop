'use strict';
// T-04 · Caractérisation de la recherche (comportement actuel, bugs compris).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

test('la recherche trouve les produits dont le nom contient le mot', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=recherche&mot=Souris');

  assert.equal(reponse.statut, 200);
  assert.match(reponse.corps, /Resultats pour : <B>Souris<\/B>/);
  assert.match(reponse.corps, /Souris optique 3 boutons PS\/2/);
});

test('la recherche sans résultat affiche « Aucun resultat »', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=recherche&mot=zzzz');

  assert.match(reponse.corps, /Aucun resultat/);
});

test('A5 · le terme recherché est réinjecté sans échappement (XSS réfléchie)', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=recherche&mot=' + encodeURIComponent('<script>alert(1)</script>'));

  assert.ok(reponse.corps.includes('<B><script>alert(1)</script></B>'));
});

test('A1 · un mot qui est une expression régulière invalide fait planter le serveur', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  await assert.rejects(serveur.get('/?page=recherche&mot=('));

  assert.equal(await serveur.attendreArret(), true);
  assert.match(serveur.journal(), /Invalid regular expression/);
});
