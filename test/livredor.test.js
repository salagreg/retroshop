'use strict';
// T-04 · Caractérisation du livre d'or (comportement actuel, bugs compris).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

/** Date du jour au format jj/mm/aaaa (B3 corrigé en T-17). */
function aujourdhui() {
  const d = new Date();
  return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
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

test('B3 · la date du message est au format jj/mm/aaaa', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  await serveur.post('/?page=livredor_ajout', { nom: 'Alice', message: 'Bonjour' });

  assert.equal(serveur.lireDonnee('livredor.json').at(-1).date, aujourdhui());
});

test("A4 · le nom et le message du livre d'or sont échappés à l'affichage", async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  await serveur.post('/?page=livredor_ajout', { nom: '<i>Pirate</i>', message: '<script>alert("1")</script> & co' });
  const page = await serveur.get('/?page=livredor');

  assert.ok(!page.corps.includes('<script>alert'), 'aucune balise injectée');
  assert.ok(!page.corps.includes('<i>Pirate</i>'));
  assert.ok(page.corps.includes('&lt;script&gt;alert(&quot;1&quot;)&lt;/script&gt; &amp; co'));
  assert.ok(page.corps.includes('&lt;i&gt;Pirate&lt;/i&gt;'));
  assert.equal(serveur.lireDonnee('livredor.json').at(-1).nom, '<i>Pirate</i>', 'la donnée est stockée telle quelle, échappée seulement à l’affichage');
});

test("B9 · un accent envoyé en UTF-8 (charset de la page depuis T-26) est conservé", async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  // Ce qu'envoie un navigateur pour « René » / « café crème » depuis une page en UTF-8 : é = %C3%A9.
  await fetch(serveur.url + '/?page=livredor_ajout', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'nom=Ren%C3%A9&message=caf%C3%A9+cr%C3%A8me+%C3%A0+1%2B1+%E2%82%AC',
    redirect: 'manual',
  });
  const page = await serveur.get('/?page=livredor');

  const message = serveur.lireDonnee('livredor.json').at(-1);
  assert.equal(message.nom, 'René');
  assert.equal(message.message, 'café crème à 1+1 €', 'le € passe aussi, impossible en ISO-8859-1');
  assert.ok(page.corps.includes('René - '), 'réaffiché correctement en UTF-8');
  assert.ok(page.corps.includes('café crème à 1+1 €'));
});

test('B9 · les accents des autres formulaires (commande, contact) sont aussi conservés', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const envoyer = (chemin, corps, cookie) => fetch(serveur.url + chemin, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', ...(cookie ? { cookie } : {}) },
    body: corps,
    redirect: 'manual',
  });

  await envoyer('/?page=valider', 'nom=H%C3%A9l%C3%A8ne&email=a%40b.fr&adresse=1+rue&cp=59000&ville=Li%C3%A8ge', 'panier=1:1:29.78');
  await envoyer('/?page=contact_envoi', 'email=a%40b.fr&message=D%C3%A9j%C3%A0+client');

  const commande = serveur.lireDonnee('commandes.json').at(-1);
  assert.equal(commande.nom, 'Hélène');
  assert.equal(commande.ville, 'Liège');
  assert.equal(serveur.lireDonnee('contacts.json').at(-1).message, 'Déjà client');
});
