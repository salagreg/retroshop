'use strict';
// Préchargé par l'outil de test avec `node -r` : le port 8080 écrit en dur dans server.js
// est remplacé par un port libre choisi par le système, puis ce port est transmis
// au processus de test. server.js n'est pas modifié.
const http = require('node:http');

const ecouterOriginal = http.Server.prototype.listen;

http.Server.prototype.listen = function () {
  this.once('listening', () => process.send({ port: this.address().port }));
  return ecouterOriginal.call(this, 0, '127.0.0.1');
};
