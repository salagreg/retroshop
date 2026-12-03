'use strict';
// Vérifie l'outil de test lui-même (T-02), avant de s'en servir pour décrire le site.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { demarrerServeur, RACINE } = require('./aide/serveur');

function empreinteDonneesDuDepot() {
  const dossier = path.join(RACINE, 'data');
  const hash = crypto.createHash('sha256');
  for (const nom of fs.readdirSync(dossier).sort()) hash.update(nom).update(fs.readFileSync(path.join(dossier, nom)));
  return hash.digest('hex');
}

test("le serveur démarre sur une copie et sert la page d'accueil", async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/');

  assert.equal(reponse.statut, 200);
  assert.match(reponse.corps, /MEGASHOP 2000/);
  assert.notEqual(serveur.dossier, RACINE);
});

test('les données du dépôt ne sont jamais modifiées', async (t) => {
  const avant = empreinteDonneesDuDepot();
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  await serveur.get('/');
  await serveur.post('/?page=livredor_ajout', { nom: 'Test', message: 'outil de test' });

  assert.equal(serveur.lireDonnee('livredor.json').at(-1).nom, 'Test', 'la copie, elle, est modifiée');
  assert.equal(empreinteDonneesDuDepot(), avant);
});

test('deux serveurs peuvent tourner en même temps', async (t) => {
  const [a, b] = await Promise.all([demarrerServeur(), demarrerServeur()]);
  t.after(() => Promise.all([a.arreter(), b.arreter()]));

  assert.notEqual(a.url, b.url);
  assert.equal((await a.get('/')).statut, 200);
  assert.equal((await b.get('/')).statut, 200);
});

test("l'outil détecte un plantage du serveur et garde son journal", async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  // Plantage provoqué exprès pour vérifier l'outil (l'URL de l'audit A1 ne plante plus depuis T-13) :
  // un livre d'or illisible fait échouer l'enregistrement d'un message, qui se termine hors du filet d'erreurs.
  require('node:fs').writeFileSync(require('node:path').join(serveur.dossier, 'data', 'livredor.json'), '{ cassé');
  await assert.rejects(serveur.post('/?page=livredor_ajout', { nom: 'Test', message: 'plantage' }));

  assert.equal(await serveur.attendreArret(), true);
  assert.equal(serveur.enVie(), false);
  assert.match(serveur.journal(), /SyntaxError/);
});

test('les cookies envoyés et reçus sont exploitables', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=code&code=NOEL10', { cookie: 'code=BIENVENUE5' });

  assert.equal(reponse.statut, 302);
  assert.deepEqual(reponse.cookies, ['code=NOEL10; path=/']);
});
