'use strict';
// T-04 · Caractérisation de l'administration (comportement actuel, failles comprises).
// Le mot de passe est celui du code d'origine : il n'est volontairement pas changé (décision d'équipe, A6).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

const PASS = 'admin123';

test('sans mot de passe, ou avec un mauvais, seul le formulaire est affiché', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  for (const chemin of ['/?page=admin', '/?page=admin&pass=faux']) {
    const reponse = await serveur.get(chemin);
    assert.match(reponse.corps, /Mot de passe/, chemin);
    assert.doesNotMatch(reponse.corps, /Commandes/, chemin);
  }
});

test('A6 · le mot de passe est demandé par un formulaire GET (il finit dans l’URL)', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=admin');

  assert.match(reponse.corps, /<FORM ACTION="\/" METHOD=GET><INPUT TYPE=hidden NAME=page VALUE=admin>/);
});

test('avec le bon mot de passe, les commandes et le stock sont listés', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=admin&pass=' + PASS);

  assert.match(reponse.corps, /Commandes/);
  assert.match(reponse.corps, /Stock/);
  for (const c of serveur.lireDonnee('commandes.json')) assert.ok(reponse.corps.includes(c.email), c.email);
});

test('A6 · un simple lien GET supprime une commande', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const avant = serveur.lireDonnee('commandes.json');

  await serveur.get(`/?page=admin&pass=${PASS}&action=supprimer&id=${avant[0].id}`);

  const apres = serveur.lireDonnee('commandes.json');
  assert.equal(apres.length, avant.length - 1);
  assert.ok(!apres.some((c) => c.id === avant[0].id));
});

test('A6 · un simple lien GET modifie le stock (et accepte du texte, cf. B2)', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  await serveur.get(`/?page=admin&pass=${PASS}&action=stock&id=1&val=abc`);

  assert.equal(serveur.lireDonnee('produits.json').find((p) => p.id === 1).stock, 'abc');
});

test("A4 · le nom et l'email des commandes sont échappés dans l'admin", async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=admin&pass=' + PASS);

  assert.ok(!reponse.corps.includes('<b>DUPONT</b>'));
  assert.ok(reponse.corps.includes('&lt;b&gt;DUPONT&lt;/b&gt; Christophe'));
});

test("A4 · le nom saisi à la commande est échappé sur la page de confirmation", async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.post('/?page=valider', { nom: '<img src=x onerror=alert(1)>', email: 'a@b.fr', adresse: '1 rue', cp: '59000', ville: 'Lille' }, { cookie: 'panier=1:1:29.78' });

  assert.ok(!reponse.corps.includes('<img src=x'));
  assert.ok(reponse.corps.includes('Merci &lt;img src=x onerror=alert(1)&gt; !'));
});
