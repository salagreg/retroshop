'use strict';
// T-27 · C7 : accessibilité de base, vérifiée automatiquement sur toutes les pages
// (Lighthouse 46/100 à l'audit : images sans alt, champs sans label, contraste, pas de lang).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { demarrerServeur } = require('./aide/serveur');

const PANIER = 'panier=1:2:0|3:1:0';
const PAGES = [
  '/', '/?page=catalogue', '/?page=catalogue&cat=reseau', '/?page=produit&id=1', '/?page=produit&id=999',
  '/?page=recherche', '/?page=recherche&mot=Souris', '/?page=recherche&mot=zzzz', '/?page=panier', '/?page=commande',
  '/?page=livredor', '/?page=contact', '/?page=mentions', '/?page=admin', '/?page=inconnue',
];

/** Balises ouvrantes d'un type, avec leurs attributs (noms en minuscules). */
function balises(html, nom) {
  return [...html.matchAll(new RegExp(`<${nom}\\b([^>]*)>`, 'gi'))].map((m) => {
    const attributs = {};
    for (const a of m[1].matchAll(/([a-z-]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/gi)) {
      attributs[a[1].toLowerCase()] = a[2] == null ? '' : a[2].replace(/^["']|["']$/g, '');
    }
    return attributs;
  });
}

function verifierPage(html, chemin) {
  assert.match(html, /<html lang="fr">/, `${chemin} : langue déclarée`);
  assert.equal((html.match(/<h1\b/gi) || []).length, 1, `${chemin} : un seul titre <h1>`);

  for (const img of balises(html, 'img')) {
    assert.ok('alt' in img, `${chemin} : image sans alt (${img.src})`);
  }

  const ids = balises(html, '[a-z0-9]+').map((a) => a.id).filter(Boolean);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], `${chemin} : id en double`);

  const etiquettes = new Set(balises(html, 'label').map((l) => l.for));
  const champs = [...balises(html, 'input'), ...balises(html, 'textarea'), ...balises(html, 'select')]
    .filter((c) => !['hidden', 'submit', 'button'].includes((c.type || '').toLowerCase()));
  for (const champ of champs) {
    const etiquete = (champ.id && etiquettes.has(champ.id)) || champ['aria-label'];
    assert.ok(etiquete, `${chemin} : champ « ${champ.name} » sans étiquette`);
  }

  // T-31 · C13 : les niveaux de titres se suivent sans en sauter (h1 puis h2, pas h1 puis h3).
  const niveaux = [...html.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
  niveaux.forEach((n, i) => {
    if (i > 0) assert.ok(n <= niveaux[i - 1] + 1, `${chemin} : h${niveaux[i - 1]} suivi de h${n}`);
  });

  // T-31 · C11 : chaque bouton a un nom. Le texte dans un <span> ne compte pas : le CSS
  // peut le masquer (bouton de recherche sur mobile), et l'icône <svg> n'a pas de texte.
  for (const m of html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) {
    const texte = m[2].replace(/<svg[\s\S]*?<\/svg>|<span[\s\S]*?<\/span>|<[^>]+>/gi, '').trim();
    assert.ok(/aria-label="[^"]+"/.test(m[1]) || texte, `${chemin} : bouton sans nom (${m[0].slice(0, 60)})`);
  }
}

test('C7 · chaque page : langue, un seul h1, images avec alt, champs étiquetés, id uniques', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  for (const chemin of PAGES) {
    const { corps } = await serveur.get(chemin, { cookie: PANIER });
    verifierPage(corps, chemin);
  }
});

test('C7 · les pages de l’administration connectée sont aussi accessibles', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const connexion = await serveur.post('/?page=admin', { pass: 'admin123' });
  const cookie = connexion.cookies[0].split(';')[0];
  verifierPage((await serveur.get('/?page=admin', { cookie })).corps, 'admin connecté');
});

// ---- contraste des couleurs du thème (WCAG AA : 4,5 pour le texte courant) ----
function luminance(hex) {
  const [r, g, b] = hex.match(/[0-9a-f]{2}/gi).map((x) => {
    const c = parseInt(x, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contraste(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

test('C7 · les couleurs de texte du thème sont assez contrastées (WCAG AA)', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'css', 'style.css'), 'utf8');
  const couleur = (nom) => {
    const m = new RegExp(`--${nom}:\\s*(#[0-9a-f]{6})`, 'i').exec(css);
    assert.ok(m, `couleur --${nom} définie`);
    return m[1];
  };
  const PAIRES = [
    ['encre', 'blanc'], ['gris', 'blanc'], ['gris-clair', 'blanc'], ['gris-clair', 'fond'],
    ['marque', 'blanc'], ['vert', 'blanc'], ['orange', 'blanc'], ['promo', 'blanc'],
    ['encre', 'jaune'], ['blanc', 'marque'], ['blanc', 'promo'],
  ];
  for (const [texte, fond] of PAIRES) {
    const ratio = contraste(couleur(texte), couleur(fond));
    assert.ok(ratio >= 4.5, `--${texte} sur --${fond} : ${ratio.toFixed(2)} < 4,5`);
  }
});

test('[C12 corrigé] chaque page déclare une icône, servie comme une image', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const { corps } = await serveur.get('/');
  const icone = /<link rel="icon" href="([^"]+)"/.exec(corps);
  assert.ok(icone, 'balise <link rel="icon">');

  const reponse = await serveur.get(icone[1]);
  assert.equal(reponse.statut, 200);
  assert.match(reponse.entetes.get('content-type'), /^image\//);
});

// Liens placés dans une ligne de texte (bas de page, fil d'Ariane) : relevés par Lighthouse en T-28.
test('[C13 corrigé] les liens dans le texte sont soulignés, pas seulement colorés', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'css', 'style.css'), 'utf8');
  for (const selecteur of ['pied-bas', 'ariane']) {
    const regles = [...css.matchAll(new RegExp(`\\.${selecteur} a\\s*\\{([^}]*)\\}`, 'g'))].map((m) => m[1]).join(';');
    assert.match(regles, /text-decoration:\s*underline/, `.${selecteur} a`);
    assert.doesNotMatch(regles, /text-decoration:\s*none/, `.${selecteur} a`);
  }
});
