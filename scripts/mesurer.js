'use strict';
// Mesures de référence du site (T-01), rejouables à l'identique en fin de projet.
// Usage : node scripts/mesurer.js
// Le serveur est lancé sur une COPIE temporaire du dépôt : data/ n'est jamais modifié.

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const RACINE = path.resolve(__dirname, '..');
const BASE = 'http://localhost:8080';
const ESSAIS = 5;
const PAGES = {
  accueil: '/',
  catalogue: '/?page=catalogue',
  produit: '/?page=produit&id=1',
  panier: '/?page=panier',
  recherche: '/?page=recherche&mot=Souris',
  livredor: '/?page=livredor',
  commande: '/?page=commande',
  contact: '/?page=contact',
  mentions: '/?page=mentions',
  admin: '/?page=admin',
};

function copierDepot() {
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'retroshop-mesure-'));
  fs.cpSync(RACINE, dest, { recursive: true, filter: (src) => !src.includes(`${path.sep}.git`) });
  return dest;
}

async function attendreServeur() {
  for (let i = 0; i < 50; i++) {
    try { await fetch(BASE + '/?page=mentions'); return; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error('Le serveur ne démarre pas');
}

async function telecharger(url) {
  const t0 = performance.now();
  const rep = await fetch(url, { redirect: 'manual' });
  const corps = Buffer.from(await rep.arrayBuffer());
  return { statut: rep.status, octets: corps.length, ms: performance.now() - t0, corps, type: rep.headers.get('content-type') || '' };
}

function ressources(html) {
  const re = /\b(?:SRC|HREF|BACKGROUND)\s*=\s*"([^"]+)"/gi;
  const liens = new Set();
  for (const m of html.matchAll(re)) {
    const lien = m[1];
    if (lien.startsWith('/') && !lien.startsWith('/?') && lien !== '/') liens.add(lien);
  }
  // images préchargées en JavaScript (MM_preloadImages)
  for (const m of html.matchAll(/'(\/img\/[^']+)'/g)) liens.add(m[1]);
  return [...liens];
}

const mediane = (t) => { const s = [...t].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const ko = (o) => (o / 1024).toFixed(1);

// T-28 : liste lue sur le disque. La liste fixe de T-01 citait style2.css, supprimé depuis,
// et ignorait lib/ et pages/, créés par le découpage de server.js (T-24).
function lignesDeCode() {
  const fichiers = ['server.js'];
  for (const dossier of ['lib', 'pages', 'public/js', 'public/css', 'test']) {
    const complet = path.join(RACINE, dossier);
    if (!fs.existsSync(complet)) continue;
    for (const nom of fs.readdirSync(complet).sort()) {
      if (/\.(js|css)$/.test(nom)) fichiers.push(dossier + '/' + nom);
    }
  }
  return fichiers.map((f) => ({ f, lignes: fs.readFileSync(path.join(RACINE, f), 'utf8').split('\n').length }));
}

async function portLibre() {
  try { await fetch(BASE); return false; } catch { return true; }
}

async function main() {
  if (!(await portLibre())) {
    throw new Error('Le port 8080 est déjà utilisé : arrêtez le serveur en cours avant de mesurer.');
  }
  const copie = copierDepot();
  const serveur = spawn(process.execPath, ['server.js'], { cwd: copie, stdio: 'ignore' });
  try {
    await attendreServeur();
    const compteurAvant = Number(fs.readFileSync(path.join(copie, 'data/compteur.txt'), 'utf8'));
    const resultats = [];
    for (const [nom, chemin] of Object.entries(PAGES)) {
      const temps = [];
      let page;
      for (let i = 0; i < ESSAIS; i++) { page = await telecharger(BASE + chemin); temps.push(page.ms); }
      const liens = ressources(page.corps.toString('latin1'));
      let poids = page.octets;
      const erreurs = [];
      for (const lien of liens) {
        const r = await telecharger(BASE + lien);
        poids += r.octets;
        if (r.statut !== 200 || (r.type.startsWith('text/html') && !lien.endsWith('.html'))) erreurs.push(lien);
      }
      resultats.push({ nom, statut: page.statut, html: page.octets, requetes: 1 + liens.length, poids, ms: mediane(temps), erreurs });
    }
    // une seule visite d'accueil : combien le compteur augmente-t-il ?
    const c0 = Number(fs.readFileSync(path.join(copie, 'data/compteur.txt'), 'utf8'));
    const accueil = await telecharger(BASE + '/');
    for (const lien of ressources(accueil.corps.toString('latin1'))) await telecharger(BASE + lien);
    const c1 = Number(fs.readFileSync(path.join(copie, 'data/compteur.txt'), 'utf8'));

    console.log(`# Mesures du ${new Date().toISOString().slice(0, 10)} (Node ${process.version}, ${ESSAIS} essais, médiane)\n`);
    console.log('| Page | Statut | HTML (Ko) | Requêtes | Poids total (Ko) | Temps HTML (ms) | Ressources en erreur |');
    console.log('|------|--------|-----------|----------|------------------|-----------------|----------------------|');
    for (const r of resultats) {
      console.log(`| ${r.nom} | ${r.statut} | ${ko(r.html)} | ${r.requetes} | ${ko(r.poids)} | ${r.ms.toFixed(1)} | ${r.erreurs.join(', ') || '—'} |`);
    }
    console.log('\n| Fichier | Lignes |\n|---------|--------|');
    for (const { f, lignes } of lignesDeCode()) console.log(`| ${f} | ${lignes} |`);
    console.log(`\nCompteur de visites : +${c1 - c0} pour UNE visite de l'accueil (compteur initial de la copie : ${compteurAvant}).`);
  } finally {
    serveur.kill();
    fs.rmSync(copie, { recursive: true, force: true });
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
