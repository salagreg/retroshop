'use strict';
// T-04 · Caractérisation des erreurs : pages et fichiers inconnus, plantages (comportement actuel).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

test('B10 · une page inconnue affiche « Erreur 404 » mais avec le statut 200', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=nimportequoi');

  assert.equal(reponse.statut, 200);
  assert.match(reponse.corps, /Erreur 404 - Page introuvable/);
});

test('B10 · un fichier absent (fond.mid, demandé par chaque page) répond 200', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/son/fond.mid');

  assert.equal(reponse.statut, 200);
  assert.match(reponse.corps, /Erreur 404 - Page introuvable/);
});

test("un chemin contenant « .. » est refusé (403)", async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/css/..%2F..%2Fserver.js');

  assert.equal(reponse.statut, 403);
});

test('un fichier statique est servi avec son type', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/css/style.css');

  assert.equal(reponse.statut, 200);
  assert.equal(reponse.entetes.get('content-type'), 'text/css');
});

test('A1 · ajouter un produit inconnu au panier fait planter le serveur', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  await assert.rejects(serveur.get('/?page=ajout&id=999&qte=1'));

  assert.equal(await serveur.attendreArret(), true);
  assert.match(serveur.journal(), /reading 'prix'/);
});

test('A1 · un panier contenant un produit inconnu ne plante plus : la ligne est ignorée (depuis T-05)', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=panier', { cookie: 'panier=999:1:10' });

  assert.equal(reponse.statut, 200);
  assert.match(reponse.corps, /Votre panier est vide/);
  assert.equal(serveur.enVie(), true);
});
