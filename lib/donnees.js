'use strict';
// Accès aux fichiers de data/ (extraction en T-24 : livre d'or, contacts, lecture des produits).
// T-23 · C2 : chemins calculés par lib/config.js, plus relatifs au dossier de lancement.
const fs = require('node:fs');
const { fichier: cheminDonnee } = require('./config');

// T-23 · C4 : le catalogue relisait produits.json sur le disque à chaque page.
// Il est gardé en mémoire et remplacé à chaque écriture par le site. Chaque lecture
// reçoit une copie : modifier le résultat sans l'écrire ne change pas le cache.
const EN_MEMOIRE = new Set([cheminDonnee('produits.json')]);
const cache = new Map();

function lireJson(fichier) {
  if (!EN_MEMOIRE.has(fichier)) return JSON.parse(fs.readFileSync(fichier, 'utf8'));
  if (!cache.has(fichier)) cache.set(fichier, JSON.parse(fs.readFileSync(fichier, 'utf8')));
  return structuredClone(cache.get(fichier));
}

// A7 : écriture atomique. Le contenu est d'abord écrit dans un fichier temporaire,
// puis renommé : un arrêt pendant l'écriture laisse l'ancien fichier intact au lieu
// d'un fichier à moitié écrit, illisible au redémarrage (le renommage est atomique
// sur un même disque).
function ecrireJson(fichier, valeur) {
  const temporaire = fichier + '.tmp';
  fs.writeFileSync(temporaire, JSON.stringify(valeur));
  fs.renameSync(temporaire, fichier);
  if (EN_MEMOIRE.has(fichier)) cache.set(fichier, structuredClone(valeur));
}

function lireLivreDor() {
  return lireJson(cheminDonnee('livredor.json'));
}

function ecrireLivreDor(messages) {
  ecrireJson(cheminDonnee('livredor.json'), messages);
}

// B8 : messages du formulaire de contact ; le fichier est créé au premier message.
function lireContacts() {
  if (!fs.existsSync(cheminDonnee('contacts.json'))) return [];
  return lireJson(cheminDonnee('contacts.json'));
}

function ecrireContacts(messages) {
  ecrireJson(cheminDonnee('contacts.json'), messages);
}

function lireProduits() {
  return lireJson(cheminDonnee('produits.json'));
}

/** Produit d'identifiant `id` (comparé comme dans le code d'origine : '1' == 1), ou null. */
function getProduit(id) {
  return lireProduits().find((p) => p.id == id) || null;
}

module.exports = { ecrireJson, lireProduits, getProduit, lireLivreDor, ecrireLivreDor, lireContacts, ecrireContacts };
