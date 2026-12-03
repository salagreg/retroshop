'use strict';
// T-04 · Caractérisation des erreurs : pages et fichiers inconnus, plantages (comportement actuel).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

test('B10 · une page inconnue affiche « Erreur 404 » avec le statut 404', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=nimportequoi');

  assert.equal(reponse.statut, 404);
  assert.match(reponse.corps, /Erreur 404 - Page introuvable/);
});

test('B10 · un fichier absent (fond.mid, demandé par chaque page) répond 404', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  for (const chemin of ['/son/fond.mid', '/img/inexistante.gif', '/cgi-bin/formmail.pl']) {
    const reponse = await serveur.get(chemin);
    assert.equal(reponse.statut, 404, chemin);
    assert.match(reponse.corps, /Erreur 404 - Page introuvable/, chemin);
  }
});

test('B10 · une fiche produit inconnue répond 404', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=produit&id=999');

  assert.equal(reponse.statut, 404);
  assert.match(reponse.corps, /Produit introuvable/);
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

test('A1 · ajouter un produit inconnu affiche un message, le panier ne change pas', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=ajout&id=999&qte=1', { cookie: 'panier=1:1:29.78' });

  assert.equal(reponse.statut, 404, 'B10 : produit inconnu');
  assert.match(reponse.corps, /Produit inconnu/);
  assert.deepEqual(reponse.cookies, []);
  assert.equal(serveur.enVie(), true);
});

test('A1 · une ligne de panier avec un produit inconnu est ignorée (filtrée par lirePanier depuis T-05)', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const mixte = await serveur.get('/?page=panier', { cookie: 'panier=999:1:10|1:1:20' });
  const seul = await serveur.get('/?page=panier', { cookie: 'panier=1:1:20' });

  // Le prix est relu dans le catalogue (A2, T-05) : on compare au panier sans la ligne inconnue.
  const sousTotal = (r) => r.corps.match(/Sous-total : ([^ ]+) &euro;/)[1];
  assert.equal(mixte.statut, 200);
  assert.equal(sousTotal(mixte), sousTotal(seul));
  assert.ok(!mixte.corps.includes('page=suppr&id=999'), 'aucune ligne affichée pour le produit inconnu');
  assert.equal(serveur.enVie(), true);
});

test('A1 · toute autre erreur dans une page renvoie une page 500 et le site reste en ligne', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  require('node:fs').writeFileSync(require('node:path').join(serveur.dossier, 'data', 'produits.json'), '{ cassé');

  const reponse = await serveur.get('/?page=catalogue');
  const ensuite = await serveur.get('/?page=contact');

  assert.equal(reponse.statut, 500);
  assert.match(reponse.corps, /Une erreur est survenue/);
  assert.doesNotMatch(reponse.corps, /SyntaxError/, 'pas de détail technique pour le client');
  assert.match(serveur.journal(), /SyntaxError/, 'le détail est dans les logs');
  assert.equal(ensuite.statut, 200);
});
