'use strict';
// T-03 · Tests de caractérisation : commande et validation.
// Comportement ACTUEL, bugs compris ; [Xn] = identifiant du problème dans docs/audit/avant.md.
// Chaque test démarre son propre serveur : les commandes et le stock de la copie changent.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

const CLIENT = { nom: 'Jean Test', email: 'jean@test.fr', adresse: '1 rue du Test', cp: '59000', ville: 'Lille' };

async function serveurDeTest(t) {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  return serveur;
}

const stockDe = (serveur, id) => serveur.lireDonnee('produits.json').find((p) => p.id === id).stock;

test('le formulaire de commande demande nom, email, adresse, code postal et ville', async (t) => {
  const serveur = await serveurDeTest(t);

  const reponse = await serveur.get('/?page=commande');

  assert.equal(reponse.statut, 200);
  for (const champ of Object.keys(CLIENT)) assert.match(reponse.corps, new RegExp(`NAME=${champ}\\b`));
});

test('valider enregistre la commande, décrémente le stock et vide le panier', async (t) => {
  const serveur = await serveurDeTest(t);
  const nbAvant = serveur.lireDonnee('commandes.json').length;
  const stockAvant = stockDe(serveur, 2);

  const reponse = await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=2:2:8.28' });

  assert.equal(reponse.statut, 200);
  assert.match(reponse.corps, /Merci Jean Test !/);
  assert.match(reponse.corps, new RegExp(`commande n&deg;${nbAvant + 1} `));
  assert.deepEqual(reponse.cookies, ['panier=; path=/', 'code=; path=/; Max-Age=0']);

  const commandes = serveur.lireDonnee('commandes.json');
  assert.equal(commandes.length, nbAvant + 1);
  const commande = commandes.at(-1);
  assert.equal(commande.id, nbAvant + 1);
  assert.equal(commande.nom, 'Jean Test');
  assert.equal(commande.statut, 'nouvelle');
  assert.deepEqual(commande.lignes, [{ id: '2', qte: 2, prix: 8.28 }]); // quantité en nombre, prix du catalogue
  assert.equal(commande.total, 22.46); // 2 × 8,28 + 5,90 de port
  assert.equal(stockDe(serveur, 2), stockAvant - 2);
});

test('la remise du code promo est appliquée au total enregistré', async (t) => {
  const serveur = await serveurDeTest(t);

  await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=1:1:0; code=NOEL10' });

  assert.equal(serveur.lireDonnee('commandes.json').at(-1).total, 32.79); // 29,88 − 2,99 (10 % arrondi) + 5,90
});

test('[A3 corrigé] une remise fabriquée dans le cookie n’est pas appliquée à la commande', async (t) => {
  const serveur = await serveurDeTest(t);

  await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=1:1:0; remise=150' });

  assert.equal(serveur.lireDonnee('commandes.json').at(-1).total, 35.78); // prix plein + 5,90 de port
});

test('[A2 corrigé] la commande est enregistrée au prix du catalogue, pas à celui du cookie', async (t) => {
  const serveur = await serveurDeTest(t);

  await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=7:1:0.01' });

  assert.equal(serveur.lireDonnee('commandes.json').at(-1).total, 106.8); // écran CRT au vrai prix, port offert
});

test('[A2 corrigé] une ligne dont le produit n’existe pas n’est pas enregistrée', async (t) => {
  const serveur = await serveurDeTest(t);

  await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=999:1:-1000|2:1:0' });

  const commande = serveur.lireDonnee('commandes.json').at(-1);
  assert.deepEqual(commande.lignes, [{ id: '2', qte: 1, prix: 8.28 }]);
  assert.equal(commande.total, 14.18);
});

test('[B3] la date enregistrée est au format jj/mm/aaaa (corrigé en T-17)', async (t) => {
  const serveur = await serveurDeTest(t);
  const d = new Date();

  await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=2:1:8.25' });

  const attendu = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; // ex. 01/12/2026
  assert.equal(serveur.lireDonnee('commandes.json').at(-1).date, attendu);
});

// B2 : la commande est vérifiée côté serveur. Refusée → rien n'est enregistré,
// le stock ne bouge pas et le panier est conservé.
async function refusee(t, champs, cookie) {
  const serveur = await serveurDeTest(t);
  const commandesAvant = serveur.lireDonnee('commandes.json');
  const produitsAvant = serveur.lireDonnee('produits.json');

  const reponse = await serveur.post('/?page=valider', champs, { cookie });

  assert.equal(reponse.statut, 400);
  assert.match(reponse.corps, /La commande n'a pas ete enregistree/);
  assert.deepEqual(reponse.cookies, [], 'le panier et le code promo sont conservés');
  assert.deepEqual(serveur.lireDonnee('commandes.json'), commandesAvant);
  assert.deepEqual(serveur.lireDonnee('produits.json'), produitsAvant);
  return { serveur, reponse };
}

test('[B2 corrigé] un panier vide et des champs vides sont refusés, avec chaque raison', async (t) => {
  const { reponse } = await refusee(t, { nom: '', email: '', adresse: '', cp: '', ville: '' });

  for (const raison of [/panier est vide/, /nom est obligatoire/, /email est invalide/, /adresse est obligatoire/,
    /code postal doit faire 5 chiffres/, /ville est obligatoire/]) {
    assert.match(reponse.corps, raison);
  }
});

test('[B2 corrigé] la commande refusée réaffiche le formulaire avec les valeurs saisies, échappées', async (t) => {
  const piege = '"><script>alert(1)</script>';
  const { reponse } = await refusee(t, { ...CLIENT, nom: piege, cp: '5900' }, 'panier=2:1:0');

  assert.match(reponse.corps, /<FORM ACTION="\/\?page=valider" METHOD=POST/);
  assert.match(reponse.corps, /VALUE="jean@test\.fr"/);
  assert.match(reponse.corps, /VALUE="5900"/);
  assert.match(reponse.corps, /VALUE="&quot;&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt;"/);
  assert.doesNotMatch(reponse.corps, /<script>alert/);
});

test('[B2 corrigé] un seul champ invalide suffit à refuser la commande', async (t) => {
  for (const [champ, valeur] of [['nom', '   '], ['email', 'jean.test.fr'], ['email', 'jean@test'], ['cp', '5900'], ['cp', '59 000']]) {
    await t.test(`${champ} = « ${valeur} »`, (st) => refusee(st, { ...CLIENT, [champ]: valeur }, 'panier=2:1:0'));
  }
});

test('[B2 corrigé] une quantité supérieure au stock est refusée, le stock ne devient pas négatif', async (t) => {
  const stock = require('../data/produits.json').find((p) => p.id === 7).stock; // lecture seule

  const { reponse } = await refusee(t, CLIENT, `panier=7:${stock + 5}:0`);

  assert.match(reponse.corps, new RegExp(`Stock insuffisant pour Ecran CRT 17 pouces : ${stock} disponible`));
});

test('commander exactement le stock disponible est accepté et le met à 0', async (t) => {
  const serveur = await serveurDeTest(t);
  const stock = stockDe(serveur, 7);

  await serveur.post('/?page=valider', CLIENT, { cookie: `panier=7:${stock}:0` });

  assert.equal(stockDe(serveur, 7), 0);
});

test('[B2 corrigé] un produit dont le stock n’est pas un nombre ne peut pas être commandé', async (t) => {
  const serveur = await serveurDeTest(t);
  const produits = serveur.lireDonnee('produits.json');
  produits.find((p) => p.id === 2).stock = 'abc';   // valeur que l'admin pouvait saisir (B2, partie admin)
  require('node:fs').writeFileSync(require('node:path').join(serveur.dossier, 'data', 'produits.json'), JSON.stringify(produits));

  const reponse = await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=2:1:0' });

  assert.match(reponse.corps, /Stock insuffisant pour Souris optique/);
  assert.equal(serveur.lireDonnee('commandes.json').length, 3);
});

// Suppression d'une commande par l'admin, en POST avec session et jeton anti-CSRF depuis T-16 (A6).
async function supprimerCommande(serveur, id) {
  const connexion = await serveur.post('/?page=admin', { pass: 'admin123' });
  const cookie = connexion.cookies[0].split(';')[0];
  const csrf = (await serveur.get('/?page=admin', { cookie })).corps.match(/NAME=csrf VALUE=([0-9a-f]+)/)[1];
  await serveur.post('/?page=admin', { csrf, action: 'supprimer', id }, { cookie });
}

for (const [supprimee, attendus] of [[1, [2, 3, 4]], [2, [1, 3, 4]]]) {
  test(`[B7 corrigé] après la suppression de la commande ${supprimee}, la suivante prend un numéro libre`, async (t) => {
    const serveur = await serveurDeTest(t);
    assert.deepEqual(serveur.lireDonnee('commandes.json').map((c) => c.id), [1, 2, 3]);

    await supprimerCommande(serveur, supprimee);
    const reponse = await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=2:1:0' });

    assert.deepEqual(serveur.lireDonnee('commandes.json').map((c) => c.id), attendus);
    assert.match(reponse.corps, /commande n&deg;4 /, 'le numéro annoncé au client est celui enregistré');
  });
}

test('[A7] 10 commandes envoyées en même temps sont toutes enregistrées, avec des numéros distincts', async (t) => {
  // Remet en cause l'hypothèse A7 « commandes perdues par accès concurrents » :
  // le serveur traite chaque validation d'un bloc (lecture puis écriture synchrones).
  const serveur = await serveurDeTest(t);
  const nbAvant = serveur.lireDonnee('commandes.json').length;

  await Promise.all(Array.from({ length: 10 }, (_, i) =>
    serveur.post('/?page=valider', { ...CLIENT, nom: `Client ${i}` }, { cookie: 'panier=2:1:8.25' })));

  const commandes = serveur.lireDonnee('commandes.json');
  assert.equal(commandes.length, nbAvant + 10);
  assert.equal(new Set(commandes.map((c) => c.id)).size, nbAvant + 10);
});
