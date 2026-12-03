'use strict';
// T-03 · Tests de caractérisation : commande et validation.
// Comportement ACTUEL, bugs compris ; [Xn] = identifiant du problème dans docs/audit/avant.md.
// Chaque test démarre son propre serveur : les commandes et le stock de la copie changent.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

const CLIENT = { nom: 'Jean Test', email: 'jean@test.fr', adresse: '1 rue du Test', cp: '59000', ville: 'Lille' };

async function serveurDeTest(t) {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  return serveur;
}

const stockDe = (serveur, id) => serveur.lireDonnee('produits.json').find((p) => p.id === id).stock;

test('le formulaire de commande demande nom, email, adresse, code postal et ville', async (t) => {
  const serveur = await serveurDeTest(t);

  const reponse = await serveur.get('/?page=commande');

  assert.equal(reponse.statut, 200);
  for (const champ of Object.keys(CLIENT)) assert.match(reponse.corps, new RegExp(`NAME=${champ}\\b`));
});

test('valider enregistre la commande, décrémente le stock et vide le panier', async (t) => {
  const serveur = await serveurDeTest(t);
  const nbAvant = serveur.lireDonnee('commandes.json').length;
  const stockAvant = stockDe(serveur, 2);

  const reponse = await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=2:2:8.2524' });

  assert.equal(reponse.statut, 200);
  assert.match(reponse.corps, /Merci Jean Test !/);
  assert.match(reponse.corps, new RegExp(`commande n&deg;${nbAvant + 1} `));
  assert.deepEqual(reponse.cookies, ['panier=; path=/', 'code=; path=/; Max-Age=0']);

  const commandes = serveur.lireDonnee('commandes.json');
  assert.equal(commandes.length, nbAvant + 1);
  const commande = commandes.at(-1);
  assert.equal(commande.id, nbAvant + 1);
  assert.equal(commande.nom, 'Jean Test');
  assert.equal(commande.statut, 'nouvelle');
  assert.deepEqual(commande.lignes, [{ id: '2', qte: '2', prix: 8.2524 }]); // quantité en texte, prix du catalogue
  assert.equal(commande.total, 22.4048); // 2 × 8,2524 + 5,90 de port
  assert.equal(stockDe(serveur, 2), stockAvant - 2);
});

test('la remise du code promo est appliquée au total enregistré', async (t) => {
  const serveur = await serveurDeTest(t);

  await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=1:1:0; code=NOEL10' });

  assert.equal(serveur.lireDonnee('commandes.json').at(-1).total, 32.70236); // 29,7804 − 10 % + 5,90
});

test('[A3 corrigé] une remise fabriquée dans le cookie n’est pas appliquée à la commande', async (t) => {
  const serveur = await serveurDeTest(t);

  await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=1:1:0; remise=150' });

  assert.equal(serveur.lireDonnee('commandes.json').at(-1).total, 35.6804); // prix plein + 5,90 de port
});

test('[A2 corrigé] la commande est enregistrée au prix du catalogue, pas à celui du cookie', async (t) => {
  const serveur = await serveurDeTest(t);

  await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=7:1:0.01' });

  assert.equal(serveur.lireDonnee('commandes.json').at(-1).total, 106.444); // écran CRT au vrai prix, port offert
});

test('[A2 corrigé] une ligne dont le produit n’existe pas n’est pas enregistrée', async (t) => {
  const serveur = await serveurDeTest(t);

  await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=999:1:-1000|2:1:0' });

  const commande = serveur.lireDonnee('commandes.json').at(-1);
  assert.deepEqual(commande.lignes, [{ id: '2', qte: '1', prix: 8.2524 }]);
  assert.equal(commande.total, 14.1524);
});

test('[B3] la date enregistrée est au format jj/mm/aaaa (corrigé en T-17)', async (t) => {
  const serveur = await serveurDeTest(t);
  const d = new Date();

  await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=2:1:8.25' });

  const attendu = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; // ex. 01/12/2026
  assert.equal(serveur.lireDonnee('commandes.json').at(-1).date, attendu);
});

test('[B2] un panier vide et des champs vides créent quand même une commande', async (t) => {
  const serveur = await serveurDeTest(t);
  const nbAvant = serveur.lireDonnee('commandes.json').length;

  const reponse = await serveur.post('/?page=valider', { nom: '', email: '', adresse: '', cp: '', ville: '' });

  assert.equal(reponse.statut, 200);
  const commandes = serveur.lireDonnee('commandes.json');
  assert.equal(commandes.length, nbAvant + 1);
  assert.deepEqual(commandes.at(-1).lignes, []);
  assert.equal(commandes.at(-1).total, 5.9); // seulement les frais de port
});

test('[B2] le stock peut devenir négatif', async (t) => {
  const serveur = await serveurDeTest(t);
  const stockAvant = stockDe(serveur, 7);

  await serveur.post('/?page=valider', CLIENT, { cookie: `panier=7:${stockAvant + 5}:106.44` });

  assert.equal(stockDe(serveur, 7), -5);
});

test('[B7] après une suppression dans l’admin, le numéro de la commande suivante existe déjà', async (t) => {
  const serveur = await serveurDeTest(t);
  const idsAvant = serveur.lireDonnee('commandes.json').map((c) => c.id);
  assert.deepEqual(idsAvant, [1, 2, 3]);

  // Suppression par l'admin, en POST avec session et jeton anti-CSRF depuis T-16 (A6).
  const connexion = await serveur.post('/?page=admin', { pass: 'admin123' });
  const cookie = connexion.cookies[0].split(';')[0];
  const csrf = (await serveur.get('/?page=admin', { cookie })).corps.match(/NAME=csrf VALUE=([0-9a-f]+)/)[1];
  await serveur.post('/?page=admin', { csrf, action: 'supprimer', id: 1 }, { cookie });
  await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=2:1:8.25' });

  assert.deepEqual(serveur.lireDonnee('commandes.json').map((c) => c.id), [2, 3, 3]);
});

test('[A7] 10 commandes envoyées en même temps sont toutes enregistrées, avec des numéros distincts', async (t) => {
  // Remet en cause l'hypothèse A7 « commandes perdues par accès concurrents » :
  // le serveur traite chaque validation d'un bloc (lecture puis écriture synchrones).
  const serveur = await serveurDeTest(t);
  const nbAvant = serveur.lireDonnee('commandes.json').length;

  await Promise.all(Array.from({ length: 10 }, (_, i) =>
    serveur.post('/?page=valider', { ...CLIENT, nom: `Client ${i}` }, { cookie: 'panier=2:1:8.25' })));

  const commandes = serveur.lireDonnee('commandes.json');
  assert.equal(commandes.length, nbAvant + 10);
  assert.equal(new Set(commandes.map((c) => c.id)).size, nbAvant + 10);
});
