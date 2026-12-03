'use strict';
// T-04 · Caractérisation : chaque page du site répond et affiche son contenu.
// Ces tests décrivent le comportement ACTUEL, bugs compris (identifiants de docs/audit/avant.md).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

const PAGES = [
  ['/', 'Accueil', /Bienvenue sur MEGASHOP 2000/],
  ['/?page=accueil', 'Accueil', /Nos produits vedettes/],
  ['/?page=catalogue', 'Catalogue', /Cle USB 128 Mo/],
  ['/?page=produit&id=1', 'Fiche produit', /Cle USB 128 Mo/],
  ['/?page=panier', 'Mon panier', /Votre panier est vide/],
  ['/?page=commande', 'Commander', /Valider la commande/],
  ['/?page=recherche', 'Recherche', /Chercher/],
  ['/?page=livredor', "Livre d'or", /Laissez-nous un petit mot/],
  ['/?page=contact', 'Contact', /12 rue des Lilas/],
  ['/?page=mentions', 'Mentions legales', /RCS Lille/],
  ['/?page=admin', 'Administration', /Mot de passe/],
];

test('chaque page répond 200 en ISO-8859-1 avec son titre et son contenu', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  for (const [chemin, titre, contenu] of PAGES) {
    const reponse = await serveur.get(chemin);
    assert.equal(reponse.statut, 200, chemin);
    assert.equal(reponse.entetes.get('content-type'), 'text/html; charset=iso-8859-1', chemin);
    assert.ok(reponse.corps.includes(`<TITLE>MEGASHOP 2000 - ${titre} -`), chemin);
    assert.match(reponse.corps, contenu, chemin);
  }
});

test('une fiche produit inconnue affiche « Produit inconnu »', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=produit&id=999');

  assert.equal(reponse.statut, 200);
  assert.match(reponse.corps, /Produit inconnu/);
});

test('le catalogue filtre par catégorie', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=catalogue&cat=reseau');
  const produits = serveur.lireDonnee('produits.json');

  for (const p of produits) {
    const affiche = reponse.corps.includes(`>${p.nom}</A>`);
    assert.equal(affiche, p.cat === 'reseau', p.nom);
  }
});

test('B4 · le tri par prix est alphabétique (prix stockés en chaînes)', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=catalogue&tri=prix');
  const produits = serveur.lireDonnee('produits.json');
  const ordreAffiche = [...reponse.corps.matchAll(/page=produit&id=(\d+)">[^<]/g)].map((m) => Number(m[1]));
  const ordreAlphabetique = [...produits].sort((a, b) => (a.prix > b.prix ? 1 : a.prix < b.prix ? -1 : 0)).map((p) => p.id);
  const ordreNumerique = [...produits].sort((a, b) => Number(a.prix) - Number(b.prix)).map((p) => p.id);

  assert.deepEqual(ordreAffiche, ordreAlphabetique);
  assert.notDeepEqual(ordreAffiche, ordreNumerique, 'bug B4 : le tri numérique donnerait un autre ordre');
});
