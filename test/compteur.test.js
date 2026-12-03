'use strict';
// T-04 · Caractérisation du compteur de visites, mise à jour en T-19 (B6 : +1 par page vue).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

test('B6 · une visite de page compte 1, quels que soient les fichiers qu’elle charge', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const depart = Number(serveur.lireDonnee('compteur.txt'));

  const accueil = await serveur.get('/');
  await serveur.get('/css/style.css');
  await serveur.get('/js/scripts.js');
  await serveur.get('/img/banniere.jpg');
  await serveur.get('/son/fond.mid');

  assert.match(accueil.corps, new RegExp(`visiteur n&deg;<BR><B>${depart + 1}</B>`));
  assert.equal(Number(serveur.lireDonnee('compteur.txt')), depart + 1);
});

test('B6 · chaque page vue compte 1', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const depart = Number(serveur.lireDonnee('compteur.txt'));

  await serveur.get('/?page=catalogue');
  await serveur.get('/?page=produit&id=1');
  const panier = await serveur.get('/?page=panier');

  assert.match(panier.corps, new RegExp(`visiteur n&deg;<BR><B>${depart + 3}</B>`));
  assert.equal(Number(serveur.lireDonnee('compteur.txt')), depart + 3);
});

test('B6 · les redirections et les envois de formulaires ne comptent pas', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const depart = Number(serveur.lireDonnee('compteur.txt'));

  await serveur.get('/?page=ajout&id=1&qte=1');
  await serveur.get('/?page=suppr&id=1');
  await serveur.get('/?page=code&code=NOEL10');
  await serveur.post('/?page=livredor_ajout', { nom: 'Alice', message: 'Bonjour' });

  assert.equal(Number(serveur.lireDonnee('compteur.txt')), depart);
});
