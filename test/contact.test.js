'use strict';
// T-04 · Caractérisation du formulaire de contact, mise à jour en T-20
// (B8 : le message est enregistré dans data/contacts.json et lu dans l'admin).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { demarrerServeur } = require('./aide/serveur');

test('B8 · le formulaire de contact poste vers le site, plus vers /cgi-bin/formmail.pl', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const page = await serveur.get('/?page=contact');

  assert.match(page.corps, /<FORM ACTION="\/\?page=contact_envoi" METHOD=POST>/);
  assert.doesNotMatch(page.corps, /cgi-bin/);
});

test('B8 · un message envoyé est enregistré, puis un remerciement est affiché', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const envoi = await serveur.post('/?page=contact_envoi', { email: 'a@b.fr', message: '  Bonjour  ' });
  const merci = await serveur.get(envoi.entetes.get('location'));

  assert.equal(envoi.statut, 302);
  assert.equal(envoi.entetes.get('location'), '/?page=contact&envoye=1');
  assert.match(merci.corps, /votre message a bien ete enregistre/);
  const dernier = serveur.lireDonnee('contacts.json').at(-1);
  assert.equal(dernier.email, 'a@b.fr');
  assert.equal(dernier.message, 'Bonjour');
  assert.match(dernier.date, /^\d{2}\/\d{2}\/\d{4}$/);
});

test('B8 · sans email valide ou sans message, rien n’est enregistré et la saisie est conservée', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const sansArobase = await serveur.post('/?page=contact_envoi', { email: 'pasunemail', message: 'Bonjour' });
  const sansMessage = await serveur.post('/?page=contact_envoi', { email: 'a@b.fr', message: '   ' });

  for (const r of [sansArobase, sansMessage]) {
    assert.equal(r.statut, 200);
    assert.match(r.corps, /Merci d'indiquer votre email et votre message/);
  }
  assert.ok(sansArobase.corps.includes('VALUE="pasunemail"'));
  assert.deepEqual(serveur.lireDonnee('contacts.json'), []);
});

test('B8 · le fichier des messages est créé s’il n’existe pas', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  fs.rmSync(path.join(serveur.dossier, 'data', 'contacts.json'));

  await serveur.post('/?page=contact_envoi', { email: 'a@b.fr', message: 'Bonjour' });

  assert.equal(serveur.lireDonnee('contacts.json').length, 1);
});

test("B8 · les messages sont lisibles dans l'admin, échappés", async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  await serveur.post('/?page=contact_envoi', { email: 'a@b.fr', message: '<script>alert(1)</script>' });

  const connexion = await serveur.post('/?page=admin', { pass: 'admin123' });
  const admin = await serveur.get('/?page=admin', { cookie: connexion.cookies[0].split(';')[0] });

  assert.match(admin.corps, /Messages de contact/);
  assert.ok(admin.corps.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!admin.corps.includes('<script>alert(1)</script>'));
});
