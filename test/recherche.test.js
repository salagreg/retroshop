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

test('A5 · le terme recherché est échappé avant d’être réaffiché', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=recherche&mot=' + encodeURIComponent('<script>alert(1)</script>'));

  assert.ok(!reponse.corps.includes('<script>alert(1)</script>'));
  assert.ok(reponse.corps.includes('<B>&lt;script&gt;alert(1)&lt;/script&gt;</B>'));
});

test('A1 · un mot contenant des caractères spéciaux est cherché tel quel, sans planter', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const parenthese = await serveur.get('/?page=recherche&mot=' + encodeURIComponent('(boite'));
  const joker = await serveur.get('/?page=recherche&mot=' + encodeURIComponent('.*'));

  assert.equal(parenthese.statut, 200);
  assert.match(parenthese.corps, /Disquettes 3"1\/2 \(boite de 10\)/);
  assert.match(joker.corps, /Aucun resultat/, '« .* » ne veut plus dire « tout »');
  assert.equal(serveur.enVie(), true);
});
