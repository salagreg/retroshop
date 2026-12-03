'use strict';
// T-07 · A7 : une erreur pendant un envoi de formulaire ne doit ni arrêter le site,
// ni laisser une commande à moitié enregistrée (stock décrémenté sans commande).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { demarrerServeur } = require('./aide/serveur');

const CLIENT = { nom: 'Jean Test', email: 'jean@test.fr', adresse: '1 rue du Test', cp: '59000', ville: 'Lille' };

async function serveurDeTest(t) {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());
  return serveur;
}

const fichier = (serveur, nom) => path.join(serveur.dossier, 'data', nom);

for (const [page, donnee, champs] of [
  ['valider', 'commandes.json', CLIENT],
  ['livredor_ajout', 'livredor.json', { nom: 'Test', message: 'bonjour' }],
  ['contact_envoi', 'contacts.json', { email: 'a@b.fr', message: 'bonjour' }],
]) {
  test(`[A7 corrigé] ${page} : une erreur renvoie une page 500 et le site reste en ligne`, async (t) => {
    const serveur = await serveurDeTest(t);
    fs.writeFileSync(fichier(serveur, donnee), '{ cassé');

    const reponse = await serveur.post(`/?page=${page}`, champs, { cookie: 'panier=2:1:0' });

    assert.equal(reponse.statut, 500);
    assert.doesNotMatch(reponse.corps, /SyntaxError/, 'pas de détail technique pour le client');
    assert.match(serveur.journal(), new RegExp(`Erreur sur POST /\\?page=${page}`));
    assert.equal(serveur.enVie(), true);
    assert.equal((await serveur.get('/')).statut, 200, 'le site répond encore');
  });
}

// Deux façons de faire échouer l'enregistrement de la commande :
// - commandes.json en lecture seule (gênait l'ancienne écriture directe) ;
// - un dossier à la place du fichier temporaire (gêne l'écriture atomique).
for (const [cas, bloquer] of [
  ['commandes.json en lecture seule', (s) => fs.chmodSync(fichier(s, 'commandes.json'), 0o444)],
  ['fichier temporaire impossible à créer', (s) => fs.mkdirSync(fichier(s, 'commandes.json.tmp'))],
]) {
  test(`[A7 corrigé] ${cas} : la commande et le stock restent cohérents`, async (t) => {
    const serveur = await serveurDeTest(t);
    const nbAvant = serveur.lireDonnee('commandes.json').length;
    const stockAvant = serveur.lireDonnee('produits.json').find((p) => p.id === 2).stock;
    bloquer(serveur);

    const reponse = await serveur.post('/?page=valider', CLIENT, { cookie: 'panier=2:1:0' });

    const enregistree = serveur.lireDonnee('commandes.json').length === nbAvant + 1;
    const stockDecremente = serveur.lireDonnee('produits.json').find((p) => p.id === 2).stock !== stockAvant;
    assert.equal(stockDecremente, enregistree, 'stock décrémenté si et seulement si la commande est enregistrée');
    assert.equal(reponse.statut, enregistree ? 200 : 500);
    assert.equal(serveur.enVie(), true);
  });
}
