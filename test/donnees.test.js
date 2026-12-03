'use strict';
// T-07 · A7 : écriture des fichiers JSON de data/ (tests unitaires, sans serveur).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const donnees = require('../lib/donnees');

function dossierTemporaire(t) {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'retroshop-donnees-'));
  t.after(() => fs.rmSync(dossier, { recursive: true, force: true }));
  return dossier;
}

test('[A7 corrigé] une écriture interrompue laisse le fichier précédent intact', (t) => {
  const fichier = path.join(dossierTemporaire(t), 'commandes.json');
  fs.writeFileSync(fichier, JSON.stringify([{ id: 1 }]));

  // Coupure simulée en pleine écriture : 5 caractères écrits, puis erreur.
  const ecrireVraiment = fs.writeFileSync;
  t.mock.method(fs, 'writeFileSync', (cible, contenu) => {
    ecrireVraiment(cible, String(contenu).slice(0, 5));
    throw new Error('coupure simulée');
  });
  assert.throws(() => donnees.ecrireJson(fichier, [{ id: 1 }, { id: 2 }]), /coupure simulée/);
  t.mock.restoreAll();

  assert.deepEqual(JSON.parse(fs.readFileSync(fichier, 'utf8')), [{ id: 1 }]);
});

test('une écriture normale remplace le contenu et ne laisse pas de fichier temporaire', (t) => {
  const dossier = dossierTemporaire(t);
  const fichier = path.join(dossier, 'commandes.json');
  fs.writeFileSync(fichier, '[]');

  donnees.ecrireJson(fichier, [{ id: 7 }]);

  assert.deepEqual(JSON.parse(fs.readFileSync(fichier, 'utf8')), [{ id: 7 }]);
  assert.deepEqual(fs.readdirSync(dossier), ['commandes.json']);
});
