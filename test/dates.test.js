'use strict';
// T-17 · B3 : dates au format jj/mm/aaaa (commande, livre d'or, date affichée en JS).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { demarrerServeur, RACINE } = require('./aide/serveur');

function aujourdhui() {
  const d = new Date();
  return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
}

test('B3 · la date de commande est au format jj/mm/aaaa', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.post('/?page=valider', { nom: 'Alice', email: 'a@b.fr', adresse: '1 rue', cp: '59000', ville: 'Lille' }, { cookie: 'panier=1:1:29.78' });

  assert.equal(serveur.lireDonnee('commandes.json').at(-1).date, aujourdhui());
  assert.ok(reponse.corps.includes(' du ' + aujourdhui() + ' a bien ete enregistree'));
});

test("B3 · les anciennes dates mal enregistrées sont corrigées à l'affichage, pas dans les données", async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const livre = await serveur.get('/?page=livredor');

  // « 3/8/104 » a été enregistré le 3 septembre 2004 (mois - 1, année - 1900).
  assert.equal(serveur.lireDonnee('livredor.json')[0].date, '3/8/104');
  assert.ok(livre.corps.includes('Gaston59 - 03/09/2004'));
});

test('B3 · la date du jour affichée en JavaScript a une année sur 4 chiffres', () => {
  const code = fs.readFileSync(path.join(RACINE, 'public', 'js', 'scripts.js'), 'utf8');
  class DateFixe extends Date {
    constructor(...args) { super(...(args.length ? args : [2026, 11, 1])); }
  }
  const contexte = { Date: DateFixe, document: {}, window: {}, navigator: {} };
  vm.runInNewContext(code, contexte);

  assert.equal(contexte.dateDuJour(), 'mardi 1 decembre 2026');
});
