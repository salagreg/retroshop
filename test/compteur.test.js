'use strict';
// T-04 · Caractérisation du compteur de visites (comportement actuel).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

test('B6 · le compteur augmente de 1 par requête, fichiers statiques compris', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const depart = Number(serveur.lireDonnee('compteur.txt'));

  const accueil = await serveur.get('/');
  await serveur.get('/css/style.css');
  await serveur.get('/js/scripts.js');
  await serveur.get('/img/banniere.png');

  assert.match(accueil.corps, new RegExp(`visiteur n&deg;<BR><B>${depart + 1}</B>`));
  assert.equal(Number(serveur.lireDonnee('compteur.txt')), depart + 4, 'une seule page vue, mais +4');
});
