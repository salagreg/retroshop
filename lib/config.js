'use strict';
// T-23 · C2 : configuration du site en un seul endroit.
// Les dossiers sont calculés à partir de l'emplacement du code, et non plus du dossier
// d'où la commande est lancée (le README d'origine prévenait : « sinon ça plante »).
const path = require('node:path');

const RACINE = path.resolve(__dirname, '..');
const DOSSIER_DONNEES = path.join(RACINE, 'data');
const DOSSIER_PUBLIC = path.join(RACINE, 'public');
const PORT = Number(process.env.PORT) || 8080;

/** Chemin complet d'un fichier de data/. */
function fichier(nom) {
  return path.join(DOSSIER_DONNEES, nom);
}

module.exports = { RACINE, DOSSIER_DONNEES, DOSSIER_PUBLIC, PORT, fichier };
