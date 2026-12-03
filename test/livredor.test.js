'use strict';
// T-04 · Caractérisation du livre d'or (comportement actuel, bugs compris).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

/** Date telle que le serveur la calcule aujourd'hui (bug B3 : mois - 1, année - 1900). */
function dateDuServeur() {
  const d = new Date();
  return d.getDate() + '/' + d.getMonth() + '/' + (d.getFullYear() - 1900);
}

test("un message posté est enregistré puis affiché, le plus récent en premier", async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const envoi = await serveur.post('/?page=livredor_ajout', { nom: 'Alice', message: 'Bonjour' });
  const page = await serveur.get('/?page=livredor');

  assert.equal(envoi.statut, 302);
  assert.equal(envoi.entetes.get('location'), '/?page=livredor');
  assert.deepEqual(
    { nom: serveur.lireDonnee('livredor.json').at(-1).nom, message: serveur.lireDonnee('livredor.json').at(-1).message },
    { nom: 'Alice', message: 'Bonjour' },
  );
  assert.ok(page.corps.indexOf('Alice') < page.corps.indexOf('Gaston59'), 'le nouveau message est affiché avant les anciens');
});

test('B3 · la date du message est fausse (mois - 1, année sur 3 chiffres)', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  await serveur.post('/?page=livredor_ajout', { nom: 'Alice', message: 'Bonjour' });

  assert.equal(serveur.lireDonnee('livredor.json').at(-1).date, dateDuServeur());
});

test("A4 · un <script> posté dans le livre d'or est réaffiché tel quel (XSS stockée)", async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  await serveur.post('/?page=livredor_ajout', { nom: '<i>Pirate</i>', message: '<script>alert(1)</script>' });
  const page = await serveur.get('/?page=livredor');

  assert.ok(page.corps.includes('<script>alert(1)</script>'));
  assert.ok(page.corps.includes('<i>Pirate</i>'));
});

test("B9 · un accent envoyé en ISO-8859-1 (charset de la page) est corrompu", async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  // Ce qu'envoie un navigateur pour « café » depuis une page en ISO-8859-1 : é = octet E9.
  await fetch(serveur.url + '/?page=livredor_ajout', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'nom=Ren%E9&message=caf%E9',
    redirect: 'manual',
  });

  const message = serveur.lireDonnee('livredor.json').at(-1);
  assert.equal(message.nom, 'Ren�', "l'accent est remplacé par le caractère de remplacement");
  assert.equal(message.message, 'caf�');
});
