'use strict';
// T-04 · Caractérisation de l'administration, mise à jour en T-16 (A6 : connexion et actions en POST).
// Le mot de passe est celui du code d'origine : il n'est volontairement pas changé (décision d'équipe, A6).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

const PASS = 'admin123';

/** Se connecte en POST et renvoie le cookie de session et le jeton anti-CSRF de la page. */
async function connecter(serveur) {
  const connexion = await serveur.post('/?page=admin', { pass: PASS });
  const cookie = connexion.cookies[0].split(';')[0];
  const page = await serveur.get('/?page=admin', { cookie });
  const csrf = page.corps.match(/NAME=csrf VALUE=([0-9a-f]+)/)[1];
  return { connexion, cookie, csrf, page };
}

test('sans session, seul le formulaire est affiché, même avec le mot de passe dans l’URL', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  for (const chemin of ['/?page=admin', '/?page=admin&pass=faux', '/?page=admin&pass=' + PASS]) {
    const reponse = await serveur.get(chemin);
    assert.match(reponse.corps, /Mot de passe/, chemin);
    assert.doesNotMatch(reponse.corps, /Commandes/, chemin);
  }
});

test('A6 · le mot de passe est envoyé en POST dans un champ masqué', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.get('/?page=admin');

  assert.match(reponse.corps, /<FORM ACTION="\/\?page=admin" METHOD=POST>.*<INPUT TYPE=password NAME=pass/);
  assert.doesNotMatch(reponse.corps, /METHOD=GET><INPUT TYPE=hidden NAME=page VALUE=admin>/);
});

test('A6 · un mauvais mot de passe est refusé, sans session', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.post('/?page=admin', { pass: 'faux' });

  assert.match(reponse.corps, /Mot de passe incorrect/);
  assert.deepEqual(reponse.cookies, []);
});

test('avec le bon mot de passe, une session est ouverte et les commandes et le stock sont listés', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const { connexion, page } = await connecter(serveur);

  assert.equal(connexion.statut, 302);
  assert.match(connexion.cookies[0], /^admin=[0-9a-f]{64}; path=\/; HttpOnly; SameSite=Strict$/);
  assert.match(page.corps, /Commandes/);
  assert.match(page.corps, /Stock/);
  assert.ok(!page.corps.includes(PASS), 'le mot de passe n’apparaît plus dans la page');
  for (const c of serveur.lireDonnee('commandes.json')) assert.ok(page.corps.includes(c.email), c.email);
});

test('A6 · un lien GET ne supprime plus de commande', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const avant = serveur.lireDonnee('commandes.json');
  const { cookie } = await connecter(serveur);

  await serveur.get(`/?page=admin&pass=${PASS}&action=supprimer&id=${avant[0].id}`, { cookie });

  assert.deepEqual(serveur.lireDonnee('commandes.json'), avant);
});

test('A6 · la suppression se fait en POST avec le jeton de la session', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const avant = serveur.lireDonnee('commandes.json');
  const { cookie, csrf } = await connecter(serveur);

  const reponse = await serveur.post('/?page=admin', { csrf, action: 'supprimer', id: avant[0].id }, { cookie });

  const apres = serveur.lireDonnee('commandes.json');
  assert.equal(reponse.statut, 302);
  assert.equal(apres.length, avant.length - 1);
  assert.ok(!apres.some((c) => c.id === avant[0].id));
});

test('A6 · une action POST sans session ou sans le bon jeton est refusée (CSRF)', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const avant = serveur.lireDonnee('commandes.json');
  const { cookie } = await connecter(serveur);

  const sansSession = await serveur.post('/?page=admin', { action: 'supprimer', id: avant[0].id });
  const sansJeton = await serveur.post('/?page=admin', { action: 'supprimer', id: avant[0].id }, { cookie });
  const mauvaisJeton = await serveur.post('/?page=admin', { csrf: 'abc', action: 'supprimer', id: avant[0].id }, { cookie });

  for (const r of [sansSession, sansJeton, mauvaisJeton]) assert.equal(r.statut, 403);
  assert.deepEqual(serveur.lireDonnee('commandes.json'), avant);
});

test('A6 · le stock se modifie en POST, pas en GET', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const { cookie, csrf } = await connecter(serveur);
  const stockAvant = serveur.lireDonnee('produits.json').find((p) => p.id === 1).stock;

  await serveur.get(`/?page=admin&pass=${PASS}&action=stock&id=1&val=99`, { cookie });
  assert.equal(serveur.lireDonnee('produits.json').find((p) => p.id === 1).stock, stockAvant, 'GET sans effet');

  await serveur.post('/?page=admin', { csrf, action: 'stock', id: 1, val: '99' }, { cookie });
  assert.equal(serveur.lireDonnee('produits.json').find((p) => p.id === 1).stock, 99, 'enregistré en nombre');
});

test('[B2 corrigé] l’admin refuse un stock négatif, décimal ou en texte, et le signale', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const { cookie, csrf } = await connecter(serveur);
  const stockAvant = serveur.lireDonnee('produits.json').find((p) => p.id === 1).stock;

  for (const val of ['abc', '-3', '2.5', '', ' ']) {
    const reponse = await serveur.post('/?page=admin', { csrf, action: 'stock', id: 1, val }, { cookie });
    assert.equal(reponse.entetes.get('location'), '/?page=admin&erreur=stock', `val=« ${val} »`);
    assert.equal(serveur.lireDonnee('produits.json').find((p) => p.id === 1).stock, stockAvant, `val=« ${val} »`);
  }
  assert.match((await serveur.get('/?page=admin&erreur=stock', { cookie })).corps, /Stock invalide/);
});

test('l’admin accepte un stock à 0 (rupture)', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const { cookie, csrf } = await connecter(serveur);

  await serveur.post('/?page=admin', { csrf, action: 'stock', id: 1, val: '0' }, { cookie });

  assert.equal(serveur.lireDonnee('produits.json').find((p) => p.id === 1).stock, 0);
});

test('A6 · la déconnexion ferme la session', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const { cookie, csrf } = await connecter(serveur);

  const reponse = await serveur.post('/?page=admin', { csrf, action: 'deconnexion' }, { cookie });
  const ensuite = await serveur.get('/?page=admin', { cookie });

  assert.equal(reponse.statut, 302);
  assert.match(ensuite.corps, /Mot de passe/);
  assert.doesNotMatch(ensuite.corps, /Commandes/);
});

test("A4 · le nom et l'email des commandes sont échappés dans l'admin", async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const { page } = await connecter(serveur);

  assert.ok(!page.corps.includes('<b>DUPONT</b>'));
  assert.ok(page.corps.includes('&lt;b&gt;DUPONT&lt;/b&gt; Christophe'));
});

test("A4 · le nom saisi à la commande est échappé sur la page de confirmation", async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  const reponse = await serveur.post('/?page=valider', { nom: '<img src=x onerror=alert(1)>', email: 'a@b.fr', adresse: '1 rue', cp: '59000', ville: 'Lille' }, { cookie: 'panier=1:1:29.78' });

  assert.ok(!reponse.corps.includes('<img src=x'));
  assert.ok(reponse.corps.includes('Merci &lt;img src=x onerror=alert(1)&gt; !'));
});

/** Démarre un serveur dont les sessions admin expirent après `ms` d'inactivité (C10). */
async function serveurAvecSessionsDe(ms, t) {
  process.env.RETROSHOP_DUREE_SESSION_ADMIN_MS = String(ms);
  try {
    const serveur = await demarrerServeur();
    t.after(() => serveur.arreter());
    return serveur;
  } finally {
    delete process.env.RETROSHOP_DUREE_SESSION_ADMIN_MS;
  }
}
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

test('C10 · une session admin inactive expire : retour au formulaire, actions refusées', async (t) => {
  const serveur = await serveurAvecSessionsDe(300, t);
  const avant = serveur.lireDonnee('commandes.json');
  const { cookie, csrf } = await connecter(serveur);

  await attendre(500);
  const page = await serveur.get('/?page=admin', { cookie });
  const action = await serveur.post('/?page=admin', { csrf, action: 'supprimer', id: avant[0].id }, { cookie });

  assert.match(page.corps, /Mot de passe/);
  assert.doesNotMatch(page.corps, /Commandes/);
  assert.equal(action.statut, 403);
  assert.deepEqual(serveur.lireDonnee('commandes.json'), avant);
});

test('C10 · chaque page admin vue prolonge la session', async (t) => {
  const serveur = await serveurAvecSessionsDe(1000, t);
  const { cookie } = await connecter(serveur);

  for (let i = 0; i < 4; i++) {   // 4 × 400 ms = 1,6 s au total, plus que la durée de 1 s
    await attendre(400);
    const page = await serveur.get('/?page=admin', { cookie });
    assert.match(page.corps, /Commandes/, `visite ${i + 1}`);
  }
});

test('C10 · sans réglage, une session dure 30 minutes', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  const { cookie } = await connecter(serveur);

  await attendre(300);
  assert.match((await serveur.get('/?page=admin', { cookie })).corps, /Commandes/);
});
