'use strict';
// T-25 · C5 : poids des images produits et fichiers morts servis publiquement.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { demarrerServeur, RACINE } = require('./aide/serveur');

let serveur;
before(async () => { serveur = await demarrerServeur(); });
after(() => serveur.arreter());

// Largeur et hauteur d'un JPEG, lues dans son en-tête (segment SOF), sans dépendance.
function dimensionsJpeg(octets) {
  let i = 2;
  while (i < octets.length) {
    const marqueur = octets[i + 1];
    if (marqueur >= 0xC0 && marqueur <= 0xC3) {
      return { largeur: octets.readUInt16BE(i + 7), hauteur: octets.readUInt16BE(i + 5) };
    }
    i += 2 + octets.readUInt16BE(i + 2);
  }
  throw new Error('JPEG sans dimensions');
}

const produits = JSON.parse(fs.readFileSync(path.join(RACINE, 'data', 'produits.json'), 'utf8'));

// Affichage maximal : 200 × 150 (fiche produit). On garde le double pour les écrans haute densité.
test('[C5 corrigé] chaque image produit fait au plus 400 × 300 px et 50 Ko', () => {
  for (const p of produits) {
    const octets = fs.readFileSync(path.join(RACINE, 'public', 'img', 'produits', p.image));
    const { largeur, hauteur } = dimensionsJpeg(octets);

    assert.ok(largeur <= 400 && hauteur <= 300, `${p.image} : ${largeur} × ${hauteur}`);
    assert.ok(octets.length <= 50 * 1024, `${p.image} : ${Math.round(octets.length / 1024)} Ko`);
  }
});

test('les images produits gardent les proportions de l’affichage (4/3)', () => {
  for (const p of produits) {
    const { largeur, hauteur } = dimensionsJpeg(fs.readFileSync(path.join(RACINE, 'public', 'img', 'produits', p.image)));
    assert.equal(largeur * 3, hauteur * 4, p.image);
  }
});

// Code qui peut référencer un fichier de public/ (pages, gabarit, CSS, scripts).
function codeDuSite() {
  const fichiers = ['server.js'];
  for (const dossier of ['lib', 'pages', 'public/css', 'public/js']) {
    for (const nom of fs.readdirSync(path.join(RACINE, dossier))) fichiers.push(path.join(dossier, nom));
  }
  return fichiers.map((f) => fs.readFileSync(path.join(RACINE, f), 'utf8')).join('\n');
}

function fichiersPublics(dossier = 'public') {
  return fs.readdirSync(path.join(RACINE, dossier), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? fichiersPublics(path.join(dossier, e.name)) : e.name.startsWith('.') ? [] : [path.join(dossier, e.name)]);
}

test('[C5 corrigé] chaque fichier de public/ est utilisé par le site', () => {
  const code = codeDuSite();
  const inutilises = fichiersPublics()
    .filter((f) => !f.startsWith(path.join('public', 'img', 'produits')))   // référencées par data/produits.json
    .filter((f) => !code.includes('/' + path.relative('public', f).split(path.sep).join('/')));

  assert.deepEqual(inutilises, []);
});

test('[C5 corrigé] les fichiers morts ne sont plus servis', async () => {
  for (const chemin of ['/img/old/photo_vacances_2003.bmp', '/old/frames.html', '/old/haut.html', '/old/menu.html']) {
    assert.equal((await serveur.get(chemin)).statut, 404, chemin);
  }
});

test('[C5 corrigé] l’accueil ne propose plus l’ancienne version à frames', async () => {
  const { corps } = await serveur.get('/');

  assert.doesNotMatch(corps, /\/old\//);
  assert.doesNotMatch(corps, /Version a frames/);
});
