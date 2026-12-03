'use strict';
// Fichiers statiques de public/ : css, js, images... (extrait de server.js en T-24).
// Le dossier reste relatif au répertoire courant comme avant (C2, traité en T-23).
const fs = require('node:fs');

const TYPES = {
  css: 'text/css',
  js: 'text/javascript',
  gif: 'image/gif',
  jpg: 'image/jpeg',
  png: 'image/png',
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
  const fichier = 'public' + chemin;
  if (!fs.existsSync(fichier) || !fs.statSync(fichier).isFile()) return false;
  const ext = chemin.substring(chemin.lastIndexOf('.') + 1);
  // Object.hasOwn : une extension comme « toString » ne doit pas trouver une fonction héritée.
  res.writeHead(200, { 'Content-Type': Object.hasOwn(TYPES, ext) ? TYPES[ext] : 'text/plain' });
  res.end(fs.readFileSync(fichier));
  return true;
}

module.exports = { servirFichier };
