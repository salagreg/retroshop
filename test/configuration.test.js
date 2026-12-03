'use strict';
// T-23 · C2 : configuration en dur et chemins relatifs au dossier de lancement ;
// C4 : lectures disque synchrones à chaque requête.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { demarrerServeur, RACINE } = require('./aide/serveur');

test('[C2 corrigé] le site fonctionne lancé depuis un autre dossier', async (t) => {
  const serveur = await demarrerServeur({ depuis: os.tmpdir() });
  t.after(() => serveur.arreter());

  const catalogue = await serveur.get('/?page=catalogue');
  const image = await serveur.get('/img/produits/p1.jpg');
  const css = await serveur.get('/css/style.css');

  assert.equal(catalogue.statut, 200);
  assert.match(catalogue.corps, /29,88 &euro;/);
  assert.equal(image.statut, 200);
  assert.equal(css.statut, 200);
  assert.ok(Number(serveur.lireDonnee('compteur.txt')) > 0, 'compteur écrit dans data/ du site');
});

function portLibre() {
  return new Promise((resoudre) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resoudre(port));
    });
  });
}

test('[C2 corrigé] le port se règle par la variable d’environnement PORT', async (t) => {
  const port = await portLibre();
  const processus = spawn(process.execPath, [path.join(RACINE, 'server.js')], {
    cwd: RACINE,
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const arret = new Promise((r) => processus.once('exit', r));
  t.after(async () => { processus.kill(); await arret; });
  await new Promise((r) => processus.stdout.once('data', r));   // message de démarrage

  const reponse = await fetch(`http://127.0.0.1:${port}/css/style.css`);
  assert.equal(reponse.status, 200);
});

test('[C4 corrigé] le catalogue ne relit pas produits.json à chaque appel', (t) => {
  const donnees = require('../lib/donnees');
  const lecture = t.mock.method(fs, 'readFileSync');

  donnees.lireProduits();
  donnees.lireProduits();
  donnees.getProduit(1);

  const lectures = lecture.mock.calls.filter((c) => String(c.arguments[0]).endsWith('produits.json'));
  assert.ok(lectures.length <= 1, `${lectures.length} lectures de produits.json`);
});

test('[C4 corrigé] une écriture des produits est vue à la lecture suivante', (t) => {
  const donnees = require('../lib/donnees');
  const config = require('../lib/config');
  const avant = donnees.lireProduits();
  const ecrire = t.mock.method(fs, 'renameSync', () => {});   // rien n'est écrit dans le dépôt
  t.mock.method(fs, 'writeFileSync', () => {});

  donnees.ecrireJson(config.fichier('produits.json'), [{ id: 99, nom: 'Test' }]);

  assert.equal(ecrire.mock.callCount(), 1);
  assert.deepEqual(donnees.lireProduits(), [{ id: 99, nom: 'Test' }]);
  assert.notDeepEqual(avant, donnees.lireProduits());
});
