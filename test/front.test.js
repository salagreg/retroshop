'use strict';
// T-26 · C6 : gabarit modernisé (responsive, HTML actuel) en gardant l'identité MEGASHOP 2000.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { demarrerServeur } = require('./aide/serveur');

const PAGES = ['/', '/?page=catalogue', '/?page=panier', '/?page=livredor', '/?page=contact', '/?page=admin', '/?page=inconnue'];

test('C6 · chaque page est un document HTML actuel, lisible sur mobile', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  for (const chemin of PAGES) {
    const { corps } = await serveur.get(chemin);
    assert.match(corps, /^<!DOCTYPE html>\n<html lang="fr">/, chemin);
    assert.match(corps, /<meta name="viewport" content="width=device-width, initial-scale=1">/, chemin);
    assert.match(corps, /<main id="contenu"/, chemin);
    assert.doesNotMatch(corps, /WIDTH=780|<MARQUEE|<BGSOUND|<BLINK|onLoad=|MM_swapImage|ie\.gif|res800\.gif/, chemin);
  }
});

test('C6 · en-tête 2026 : logo, recherche, panier, rubriques, promo et compteur', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const { corps } = await serveur.get('/');

  assert.match(corps, /class="logo"[^>]*>MEGASHOP<span>2000<\/span>/);
  assert.match(corps, /<form class="recherche" action="\/" method="get" role="search"><input type="hidden" name="page" value="recherche">/);
  assert.match(corps, /<input id="mot-entete" type="search" name="mot"/);
  assert.ok(corps.includes('-10% sur tout le site avec le code NOEL10'));
  for (const page of ['catalogue', 'panier', 'recherche', 'livredor', 'contact', 'mentions', 'admin']) {
    assert.ok(corps.includes(`href="/?page=${page}"`), page);
  }
  for (const cat of ['stockage', 'peripheriques', 'reseau', 'consommables']) {
    assert.ok(corps.includes(`href="/?page=catalogue&cat=${cat}"`), cat);
  }
  assert.match(corps, /visiteur n°<b>\d+<\/b>/);
  assert.match(corps, /depuis 1999/);
});

test('C6 · le script est différé et ne garde que ce qui sert', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'scripts.js'), 'utf8');

  for (const mort of ['MM_', 'window.status', 'oncontextmenu', 'document.layers', 'AddFavorite']) {
    assert.ok(!js.includes(mort), mort);
  }
  assert.match(js, /function verif\(/, 'utilisé par le formulaire de commande');
});

test('C6 · le script compte les articles du panier et le temps restant avant minuit', () => {
  const vm = require('node:vm');
  const contexte = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'scripts.js'), 'utf8'), contexte);

  assert.equal(contexte.articlesDuPanier('code=NOEL10; panier=1:2:0|3:1:0'), 3);
  assert.equal(contexte.articlesDuPanier('panier=1:abc:0|2:-4:0'), 0, 'quantités invalides ignorées');
  assert.equal(contexte.articlesDuPanier(''), 0);
  assert.equal(contexte.avantMinuit(new Date(2026, 11, 3, 22, 59, 30)), '01:00:30');
});
