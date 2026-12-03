'use strict';
// Accès aux fichiers de data/ (extraction en T-24 : livre d'or, contacts, lecture des produits).
// L'écriture des produits et les commandes restent pour l'instant dans server.js : elles seront
// déplacées ici avec T-23 (configuration et accès aux données, C2 et C4), qui changera aussi
// les chemins, encore relatifs au répertoire courant comme dans le code d'origine.
const fs = require('node:fs');

function lireJson(fichier) {
  return JSON.parse(fs.readFileSync(fichier, 'utf8'));
}

// A7 : écriture atomique. Le contenu est d'abord écrit dans un fichier temporaire,
// puis renommé : un arrêt pendant l'écriture laisse l'ancien fichier intact au lieu
// d'un fichier à moitié écrit, illisible au redémarrage (le renommage est atomique
// sur un même disque).
function ecrireJson(fichier, valeur) {
  const temporaire = fichier + '.tmp';
  fs.writeFileSync(temporaire, JSON.stringify(valeur));
  fs.renameSync(temporaire, fichier);
}

function lireLivreDor() {
  return lireJson('data/livredor.json');
}

function ecrireLivreDor(messages) {
  ecrireJson('data/livredor.json', messages);
}

// B8 : messages du formulaire de contact ; le fichier est créé au premier message.
function lireContacts() {
  if (!fs.existsSync('data/contacts.json')) return [];
  return lireJson('data/contacts.json');
}

function ecrireContacts(messages) {
  ecrireJson('data/contacts.json', messages);
}

function lireProduits() {
  return lireJson('data/produits.json');
}

/** Produit d'identifiant `id` (comparé comme dans le code d'origine : '1' == 1), ou null. */
function getProduit(id) {
  return lireProduits().find((p) => p.id == id) || null;
}

module.exports = { ecrireJson, lireProduits, getProduit, lireLivreDor, ecrireLivreDor, lireContacts, ecrireContacts };
