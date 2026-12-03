'use strict';
// T-10 · B5 : prix TTC à 20 %, arrondis au centime et affichés avec une virgule, sur toutes les pages.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

let serveur;
before(async () => { serveur = await demarrerServeur(); });
after(() => serveur.arreter());

// Plus aucun nombre à rallonge du type 29.780399999999997 dans une page.
const SANS_DECIMALES_EN_TROP = /\d+[.,]\d{3,}/;

test('[B5 corrigé] la fiche produit affiche le prix TTC à 20 %, arrondi, sans conversion en francs (T-26)', async () => {
  const { corps } = await serveur.get('/?page=produit&id=1'); // clé USB : 24,90 € HT

  assert.match(corps, /29,88 &euro;<\/span> <small>TTC<\/small>/);
  assert.doesNotMatch(corps, /\d F\b/, 'plus de prix en francs');
  assert.doesNotMatch(corps, SANS_DECIMALES_EN_TROP);
});

test('[B5 corrigé] l’accueil et le catalogue affichent des prix TTC arrondis', async () => {
  for (const chemin of ['/', '/?page=catalogue', '/?page=catalogue&tri=prix']) {
    const { corps } = await serveur.get(chemin);

    assert.match(corps, /29,88 &euro;/, chemin);
    assert.doesNotMatch(corps, SANS_DECIMALES_EN_TROP, chemin);
  }
});

test('[B5 corrigé] la recherche affiche le prix TTC, comme le catalogue (et plus le prix HT)', async () => {
  const { corps } = await serveur.get('/?page=recherche&mot=Souris'); // souris : 6,90 € HT

  assert.match(corps, /8,28 &euro;/);
  assert.doesNotMatch(corps, /6\.9 &euro;/);
});

test('[B5 corrigé] les mentions légales indiquent une TVA à 20 %', async () => {
  const { corps } = await serveur.get('/?page=mentions');

  assert.match(corps, /TVA a 20 %/);
  assert.doesNotMatch(corps, /19,6/);
});
