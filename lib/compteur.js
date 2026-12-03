'use strict';
// Compteur de visites (extrait de server.js en T-24). B6 : +1 par page vue.
// Le fichier reste relatif au répertoire courant comme avant (C2, traité en T-23).
const fs = require('node:fs');

const FICHIER = 'data/compteur.txt';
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
