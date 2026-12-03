'use strict';
// T-03 · Tests de caractérisation : panier, codes promo, frais de port.
// Ils décrivent le comportement ACTUEL, bugs compris. Un test qui fige un bug
// porte l'identifiant de l'audit entre crochets ([A2], [B1]…) : il sera inversé
// par le ticket qui corrige ce bug.
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

let serveur;
before(async () => { serveur = await demarrerServeur(); });
after(() => serveur.arreter());

// Le panier est stocké dans le cookie `panier` : id:qte:prix|id:qte:prix (encodé avec escape()).
const cookiePanier = (reponse) => unescape(reponse.cookies[0].match(/^panier=([^;]*)/)[1]);
const totalAPayer = (corps) => corps.match(/TOTAL A PAYER : ([^ ]+) &euro;/)[1];
const fraisDePort = (corps) => corps.match(/Frais de port : ([^ ]+) &euro;/)[1];

describe('ajout au panier', () => {
  test('ajoute le produit avec son prix TTC non arrondi et redirige vers le panier', async () => {
    const reponse = await serveur.get('/?page=ajout&id=1&qte=1');

    assert.equal(reponse.statut, 302);
    assert.equal(reponse.entetes.get('location'), '/?page=panier');
    assert.equal(cookiePanier(reponse), '1:1:29.780399999999997'); // [B5] 24,90 × 1,196 non arrondi
  });

  test('ajoute un second produit à la suite du premier', async () => {
    const reponse = await serveur.get('/?page=ajout&id=2&qte=3', { cookie: 'panier=1:1:29.78' });

    assert.equal(cookiePanier(reponse), '1:1:29.78|2:3:8.2524');
  });

  test('[B1] ajouter 1 article déjà présent en quantité 1 donne une quantité de 11', async () => {
    const reponse = await serveur.get('/?page=ajout&id=1&qte=1', { cookie: 'panier=1:1:29.78' });

    assert.equal(cookiePanier(reponse), '1:11:29.78');
  });

  test('[A2] le prix déjà présent dans le cookie est conservé, pas relu dans le catalogue', async () => {
    const reponse = await serveur.get('/?page=ajout&id=1&qte=1', { cookie: 'panier=1:1:0.01' });

    assert.equal(cookiePanier(reponse), '1:11:0.01');
  });

  test('[B2] une quantité nulle, négative ou en texte est acceptée telle quelle', async () => {
    for (const qte of ['0', '-3', 'abc']) {
      const reponse = await serveur.get(`/?page=ajout&id=2&qte=${qte}`);
      assert.equal(cookiePanier(reponse), `2:${qte}:8.2524`);
    }
  });
});

describe('suppression et affichage du panier', () => {
  test('supprimer une ligne garde les autres', async () => {
    const reponse = await serveur.get('/?page=suppr&id=1', { cookie: 'panier=1:1:29.78|2:3:8.25' });

    assert.equal(reponse.statut, 302);
    assert.equal(cookiePanier(reponse), '2:3:8.25');
  });

  test('un panier vide affiche un message', async () => {
    const reponse = await serveur.get('/?page=panier');

    assert.equal(reponse.statut, 200);
    assert.match(reponse.corps, /Votre panier est vide/);
  });

  test('affiche chaque ligne, le sous-total, les frais de port et le total', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=2:2:8.25' });

    assert.match(reponse.corps, /Souris optique 3 boutons PS\/2/);
    assert.match(reponse.corps, /Sous-total : 16.5 &euro;/);
    assert.equal(fraisDePort(reponse.corps), '5.9');
    assert.equal(totalAPayer(reponse.corps), '22.4');
  });

  test('[A2] le total est calculé avec le prix du cookie : 2 × 0,01 € + port = 5,92 €', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=1:2:0.01' });

    assert.equal(totalAPayer(reponse.corps), '5.92');
  });

  test('[B5] les montants affichés ne sont pas arrondis', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=1:1:29.780399999999997' });

    assert.match(reponse.corps, /Sous-total : 29.780399999999997 &euro;/);
    assert.equal(totalAPayer(reponse.corps), '35.6804'); // 4 décimales au lieu de 2
  });
});

describe('frais de port', () => {
  test('5,90 € de port en dessous du seuil', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=1:1:30' });

    assert.equal(fraisDePort(reponse.corps), '5.9');
    assert.equal(totalAPayer(reponse.corps), '35.9');
  });

  test('[B11] port payant à exactement 50 € (seuil strict)', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=1:1:50' });

    assert.equal(fraisDePort(reponse.corps), '5.9');
  });

  test('port gratuit au-dessus de 50 €', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=1:1:50.01' });

    assert.equal(fraisDePort(reponse.corps), '0');
  });

  test('[B11] le bandeau promet la livraison gratuite dès 40 €, mais 45 € de panier paient le port', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=1:1:45' });

    assert.match(reponse.corps, /Livraison GRATUITE des 40 euros/);
    assert.equal(fraisDePort(reponse.corps), '5.9');
  });

  test('le seuil est calculé avant la remise : 55 € − 10 % = 49,50 € sans frais de port', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=1:1:55; remise=10' });

    assert.equal(fraisDePort(reponse.corps), '0');
    assert.equal(totalAPayer(reponse.corps), '49.5');
  });
});

describe('codes promo', () => {
  const remiseRecue = (reponse) => reponse.cookies[0];

  test('NOEL10 donne 10 % et BIENVENUE5 donne 5 %', async () => {
    assert.equal(remiseRecue(await serveur.get('/?page=code&code=NOEL10')), 'remise=10; path=/');
    assert.equal(remiseRecue(await serveur.get('/?page=code&code=BIENVENUE5')), 'remise=5; path=/');
  });

  test('un code inconnu est ignoré sans message', async () => {
    const reponse = await serveur.get('/?page=code&code=FAUX', { cookie: 'remise=5' });

    assert.equal(reponse.statut, 302);
    assert.equal(remiseRecue(reponse), 'remise=5; path=/');
  });

  test('[A3] les codes se cumulent : NOEL10 saisi 3 fois donne 30 %', async () => {
    let remise = '0';
    for (let i = 0; i < 3; i++) {
      const reponse = await serveur.get('/?page=code&code=NOEL10', { cookie: `remise=${remise}` });
      remise = remiseRecue(reponse).match(/remise=(\d+)/)[1];
    }
    assert.equal(remise, '30');
  });

  test('[A3] la remise vient du cookie : 150 % donne un total négatif', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=1:1:29.6; remise=150' });

    assert.match(reponse.corps, /Remise : 150 %/);
    assert.equal(totalAPayer(reponse.corps), '-8.899999999999997');
  });
});
