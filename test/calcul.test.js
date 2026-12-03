'use strict';
// Tests unitaires de lib/prix.js : sans serveur, on appelle directement les fonctions.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const prix = require('../lib/prix');

const port = (sousTotal) => prix.calculerTotaux([{ prix: sousTotal, qte: 1 }], 0).port;

test('arrondir() arrondit au centime, y compris les cas mal représentés par l’ordinateur', () => {
  assert.equal(prix.arrondir(29.880000000000003), 29.88);
  assert.equal(prix.arrondir(1.005), 1.01);
  assert.equal(prix.arrondir(2.675), 2.68);
});

test('montant() affiche deux décimales avec une virgule', () => {
  assert.equal(prix.montant(29.9), '29,90');
  assert.equal(prix.montant(0), '0,00');
  assert.equal(prix.montant(106.8), '106,80');
});

test('ttc() applique 20 % au prix HT du catalogue, stocké en texte', () => {
  assert.equal(prix.ttc('24.9'), 29.88);
  assert.equal(prix.ttc('89.00'), 106.8);
});

test('[B11 corrigé] la livraison est gratuite à partir de 50 €, 50 € compris', () => {
  assert.equal(prix.SEUIL_GRATUIT, 50);
  assert.equal(port(49.99), prix.FRAIS_PORT);
  assert.equal(port(50), 0);
  assert.equal(port(50.01), 0);
});

test('le seuil s’applique au sous-total avant la remise', () => {
  const t = prix.calculerTotaux([{ prix: 51.36, qte: 1 }], 10); // 46,22 € après remise

  assert.equal(t.port, 0);
  assert.equal(t.apayer, 46.22);
});
