'use strict';
// Fichiers statiques de public/ : css, js, images... (extrait de server.js en T-24).
const fs = require('node:fs');
const path = require('node:path');
const { DOSSIER_PUBLIC } = require('./config');

const TYPES = {
  css: 'text/css',
  js: 'text/javascript',
  gif: 'image/gif',
  jpg: 'image/jpeg',
  png: 'image/png',
  svg: 'image/svg+xml',
  bmp: 'image/bmp',
  html: 'text/html',
};

/** Sert le fichier demandé s'il existe dans public/. Renvoie false si ce n'est pas un fichier connu. */
function servirFichier(res, chemin) {
  if (chemin.indexOf('..') != -1) {   // sécurité
    res.writeHead(403);
    res.end('Interdit');
    return true;
  }
  const fichier = path.join(DOSSIER_PUBLIC, chemin);   // T-23 · C2
  if (!fs.existsSync(fichier) || !fs.statSync(fichier).isFile()) return false;
  const ext = chemin.substring(chemin.lastIndexOf('.') + 1);
  // Object.hasOwn : une extension comme « toString » ne doit pas trouver une fonction héritée.
  res.writeHead(200, { 'Content-Type': Object.hasOwn(TYPES, ext) ? TYPES[ext] : 'text/plain' });
  // T-23 · C4 : envoyé par morceaux, sans bloquer le serveur pendant la lecture.
  fs.createReadStream(fichier).pipe(res);
  return true;
}

module.exports = { servirFichier };
