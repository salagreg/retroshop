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
  test('ajoute le produit avec son prix TTC arrondi et redirige vers le panier', async () => {
    const reponse = await serveur.get('/?page=ajout&id=1&qte=1');

    assert.equal(reponse.statut, 302);
    assert.equal(reponse.entetes.get('location'), '/?page=panier');
    assert.equal(cookiePanier(reponse), '1:1:29.88'); // [B5 corrigé] 24,90 HT × 1,20 arrondi au centime
  });

  test('ajoute un second produit à la suite du premier', async () => {
    const reponse = await serveur.get('/?page=ajout&id=2&qte=3', { cookie: 'panier=1:1:29.88' });

    assert.equal(cookiePanier(reponse), '1:1:29.88|2:3:8.28');
  });

  test('[B1 corrigé] ajouter 1 article déjà présent en quantité 1 donne une quantité de 2', async () => {
    const reponse = await serveur.get('/?page=ajout&id=1&qte=1', { cookie: 'panier=1:1:29.88' });

    assert.equal(cookiePanier(reponse), '1:2:29.88');
  });

  test('[B1 corrigé] les quantités s’additionnent : 2 + 3 = 5', async () => {
    const reponse = await serveur.get('/?page=ajout&id=2&qte=3', { cookie: 'panier=2:2:8.28' });

    assert.equal(cookiePanier(reponse), '2:5:8.28');
  });

  test('[A2 corrigé] le prix du cookie est ignoré et relu dans le catalogue', async () => {
    const reponse = await serveur.get('/?page=ajout&id=1&qte=1', { cookie: 'panier=1:1:0.01' });

    assert.equal(cookiePanier(reponse), '1:2:29.88');
  });

  test('[B1 corrigé] une quantité ajoutée nulle, négative, décimale, en texte ou absente compte pour 1', async () => {
    for (const qte of ['0', '-3', '1.5', 'abc', '']) {
      const reponse = await serveur.get(`/?page=ajout&id=2&qte=${qte}`);
      assert.equal(cookiePanier(reponse), '2:1:8.28', `qte=${qte}`);
    }
  });

  test('[B1 corrigé] une ligne du cookie avec une quantité invalide est retirée du panier', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=1:abc:0|3:-2:0|4:0:0|2:2:0' });

    assert.match(reponse.corps, /Sous-total : 16,56 &euro;/);
    assert.doesNotMatch(reponse.corps, /Cle USB|Tapis de souris|Disquettes/);
  });
});

describe('suppression et affichage du panier', () => {
  test('supprimer une ligne garde les autres', async () => {
    const reponse = await serveur.get('/?page=suppr&id=1', { cookie: 'panier=1:1:29.88|2:3:8.28' });

    assert.equal(reponse.statut, 302);
    assert.equal(cookiePanier(reponse), '2:3:8.28');
  });

  test('un panier vide affiche un message', async () => {
    const reponse = await serveur.get('/?page=panier');

    assert.equal(reponse.statut, 200);
    assert.match(reponse.corps, /Votre panier est vide/);
  });

  test('affiche chaque ligne, le sous-total, les frais de port et le total', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=2:2:8.28' });

    assert.match(reponse.corps, /Souris optique 3 boutons PS\/2/);
    assert.match(reponse.corps, /Sous-total : 16,56 &euro;/);
    assert.equal(fraisDePort(reponse.corps), '5,90');
    assert.equal(totalAPayer(reponse.corps), '22,46');
  });

  test('[A2 corrigé] le total ignore le prix du cookie : 2 clés USB à « 0,01 € » coûtent 2 × 29,88 €', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=1:2:0.01' });

    assert.equal(totalAPayer(reponse.corps), '59,76');
  });

  test('[A2 corrigé] une ligne dont le produit n’existe pas est retirée du panier', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=999:1:-1000|2:1:8.28' });

    assert.equal(reponse.statut, 200);
    assert.match(reponse.corps, /Sous-total : 8,28 &euro;/);
  });

  test('[B5 corrigé] les montants sont TTC à 20 %, arrondis au centime et affichés avec une virgule', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=1:1:0' });

    assert.match(reponse.corps, /Sous-total : 29,88 &euro;/); // 24,90 HT × 1,20
    assert.equal(totalAPayer(reponse.corps), '35,78');
    assert.doesNotMatch(reponse.corps, / F\)/, 'plus de conversion en francs (T-26)');
  });
});

// Depuis A2, les prix viennent du catalogue : les paniers ci-dessous utilisent de vrais produits.
// Prix TTC : clé USB (1) 29,88 € · souris (2) 8,28 € · CD-R (5) 21,48 €.
// Le cas « exactement 50 € » n'est atteignable avec aucun produit du catalogue : il est
// testé directement sur calculerTotaux() dans test/calcul.test.js (T-12).
describe('frais de port', () => {
  test('5,90 € de port en dessous du seuil', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=1:1:0' });

    assert.equal(fraisDePort(reponse.corps), '5,90');
    assert.equal(totalAPayer(reponse.corps), '35,78');
  });

  test('port gratuit au-dessus de 50 €', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=1:2:0' });

    assert.equal(fraisDePort(reponse.corps), '0,00');
  });

  test('[B11 corrigé] le bandeau annonce le seuil réellement appliqué : 46,44 € paient le port', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=1:1:0|2:2:0' });

    assert.match(reponse.corps, /Livraison GRATUITE a partir de 50 euros/);
    assert.doesNotMatch(reponse.corps, /40 euros/);
    assert.match(reponse.corps, /Sous-total : 46,44 &euro;/);
    assert.equal(fraisDePort(reponse.corps), '5,90');
  });

  test('le seuil est calculé avant la remise : 51,36 € − 10 % = 46,22 € sans frais de port', async () => {
    const reponse = await serveur.get('/?page=panier', { cookie: 'panier=1:1:0|5:1:0; code=NOEL10' });

    assert.equal(fraisDePort(reponse.corps), '0,00');
    assert.equal(totalAPayer(reponse.corps), '46,22');
  });
});

// Depuis A3, le cookie `code` garde le CODE saisi ; la remise est retrouvée côté serveur.
describe('codes promo', () => {
  const cookieRecu = (reponse) => reponse.cookies[0];
  const remiseAffichee = (corps) => corps.match(/Remise : (\d+) %/)[1];

  test('NOEL10 donne 10 % et BIENVENUE5 donne 5 %', async () => {
    assert.equal(cookieRecu(await serveur.get('/?page=code&code=NOEL10')), 'code=NOEL10; path=/');
    assert.equal(cookieRecu(await serveur.get('/?page=code&code=BIENVENUE5')), 'code=BIENVENUE5; path=/');

    assert.equal(remiseAffichee((await serveur.get('/?page=panier', { cookie: 'panier=1:1:0; code=NOEL10' })).corps), '10');
    assert.equal(remiseAffichee((await serveur.get('/?page=panier', { cookie: 'panier=1:1:0; code=BIENVENUE5' })).corps), '5');
  });

  test('un code saisi en minuscules ou avec des espaces est reconnu', async () => {
    assert.equal(cookieRecu(await serveur.get('/?page=code&code=%20noel10%20')), 'code=NOEL10; path=/');
  });

  test('[A3 corrigé] un code inconnu est signalé et ne change pas le code en cours', async () => {
    const reponse = await serveur.get('/?page=code&code=FAUX', { cookie: 'code=BIENVENUE5' });

    assert.equal(reponse.statut, 302);
    assert.equal(reponse.entetes.get('location'), '/?page=panier&code_invalide=1');
    assert.deepEqual(reponse.cookies, []);
    assert.match((await serveur.get('/?page=panier&code_invalide=1')).corps, /Code promo inconnu/);
  });

  test('[A3 corrigé] les codes ne se cumulent pas : NOEL10 saisi 3 fois donne 10 %', async () => {
    let cookie = '';
    for (let i = 0; i < 3; i++) {
      const reponse = await serveur.get('/?page=code&code=NOEL10', { cookie });
      cookie = cookieRecu(reponse).split(';')[0];
    }
    assert.equal(cookie, 'code=NOEL10');
    assert.equal(remiseAffichee((await serveur.get('/?page=panier', { cookie: `panier=1:1:0; ${cookie}` })).corps), '10');
  });

  test('[A3 corrigé] un nouveau code remplace l’ancien', async () => {
    const reponse = await serveur.get('/?page=code&code=BIENVENUE5', { cookie: 'code=NOEL10' });

    assert.equal(cookieRecu(reponse), 'code=BIENVENUE5; path=/');
  });

  test('[A3 corrigé] une remise ou un code fabriqués dans le cookie sont ignorés', async () => {
    for (const cookie of ['remise=150', 'code=FAUX', 'code=constructor']) {
      const reponse = await serveur.get('/?page=panier', { cookie: `panier=1:1:0; ${cookie}` });

      assert.equal(remiseAffichee(reponse.corps), '0', cookie);
      assert.equal(totalAPayer(reponse.corps), '35,78', cookie);
    }
  });
});
