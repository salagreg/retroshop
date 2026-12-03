'use strict';
// Compteur de visites (extrait de server.js en T-24). B6 : +1 par page vue.
const fs = require('node:fs');
const config = require('./config');

const FICHIER = config.fichier('compteur.txt');   // T-23 · C2
let visites = 0;
try {
  visites = parseInt(fs.readFileSync(FICHIER));
} catch (e) {
  visites = 0;
}

function valeur() {
  return visites;
}

function compterVisite() {
  visites++;
  fs.writeFileSync(FICHIER, '' + visites);
}

module.exports = { valeur, compterVisite };
