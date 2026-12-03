'use strict';
// Test de santé : parcourt tout le site avec un panier rempli et vérifie qu'aucune page
// ne tombe dans le filet d'erreurs (page 500). Ajouté après la perte de quantite()
// lors d'une résolution de conflit (merge de #46) : le panier répondait 500 partout.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { demarrerServeur } = require('./aide/serveur');

const PANIER = 'panier=1:2:0|3:1:0';
const CHEMINS = [
  '/', '/?page=catalogue', '/?page=catalogue&tri=prix', '/?page=produit&id=1',
  '/?page=ajout&id=1&qte=1', '/?page=suppr&id=3', '/?page=panier', '/?page=code&code=NOEL10',
  '/?page=commande', '/?page=recherche&mot=Souris', '/?page=livredor', '/?page=contact',
  '/?page=mentions', '/?page=admin',
];

test('aucune page ne renvoie d’erreur 500 avec un panier rempli', async (t) => {
  const serveur = await demarrerServeur();
  t.after(() => serveur.arreter());

  for (const chemin of CHEMINS) {
    const reponse = await serveur.get(chemin, { cookie: PANIER });
    assert.notEqual(reponse.statut, 500, chemin);
  }
  const commande = await serveur.post('/?page=valider',
    { nom: 'Test', email: 'a@b.fr', adresse: '1 rue', cp: '59000', ville: 'Lille' }, { cookie: PANIER });

  assert.equal(commande.statut, 200);
  assert.doesNotMatch(serveur.journal(), /Erreur sur/, 'aucune erreur dans les logs du serveur');
  assert.equal(serveur.enVie(), true);
});
