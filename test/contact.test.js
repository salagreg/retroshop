'use strict';
// T-04 · Caractérisation du formulaire de contact (comportement actuel).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

test('B8 · le formulaire de contact poste vers /cgi-bin/formmail.pl, qui n’existe pas', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const page = await serveur.get('/?page=contact');
  const envoi = await serveur.post('/cgi-bin/formmail.pl', { email: 'a@b.fr', message: 'Bonjour' });

  assert.match(page.corps, /<FORM ACTION="\/cgi-bin\/formmail.pl" METHOD=POST>/);
  assert.match(envoi.corps, /Erreur 404 - Page introuvable/);
});
