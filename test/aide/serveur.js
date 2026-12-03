'use strict';
// Outil de test commun (T-02) : lance le site sur une COPIE temporaire du dépôt,
// sur un port libre. Les données du dépôt (data/) ne sont jamais modifiées et
// plusieurs serveurs peuvent tourner en même temps.

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const RACINE = path.resolve(__dirname, '..', '..');
const PRECHARGEMENT = path.join(__dirname, 'port-libre.js');
const EXCLUS = new Set(['.git', 'node_modules']);
const DELAI_DEMARRAGE_MS = 5000;

function copierDepot() {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'retroshop-test-'));
  fs.cpSync(RACINE, dossier, {
    recursive: true,
    filter: (source) => !path.relative(RACINE, source).split(path.sep).some((partie) => EXCLUS.has(partie)),
  });
  return dossier;
}

// Le corps est décodé avec le charset annoncé par le serveur (ISO-8859-1 à l'origine,
// UTF-8 depuis T-26) ; UTF-8 par défaut.
function charsetDe(reponse) {
  const m = /charset=([^;]+)/i.exec(reponse.headers.get('content-type') || '');
  return m ? m[1].trim() : 'utf-8';
}

async function lireReponse(reponse) {
  return {
    statut: reponse.status,
    entetes: reponse.headers,
    cookies: reponse.headers.getSetCookie(),
    corps: new TextDecoder(charsetDe(reponse)).decode(await reponse.arrayBuffer()),
  };
}

/**
 * Lance le serveur sur une copie du dépôt. `options.depuis` : dossier d'où la commande
 * est lancée (par défaut, le dossier de la copie, comme le demandait le README d'origine).
 */
async function demarrerServeur(options = {}) {
  const dossier = copierDepot();
  const processus = spawn(process.execPath, ['-r', PRECHARGEMENT, path.join(dossier, 'server.js')], {
    cwd: options.depuis || dossier,
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  let journal = '';
  processus.stdout.on('data', (d) => { journal += d; });
  processus.stderr.on('data', (d) => { journal += d; });
  const arret = new Promise((resoudre) => processus.once('exit', resoudre));

  const port = await new Promise((resoudre, rejeter) => {
    const minuterie = setTimeout(() => rejeter(new Error(`Le serveur ne démarre pas :\n${journal}`)), DELAI_DEMARRAGE_MS);
    processus.once('message', (m) => { clearTimeout(minuterie); resoudre(m.port); });
    processus.once('exit', () => { clearTimeout(minuterie); rejeter(new Error(`Le serveur s'est arrêté au démarrage :\n${journal}`)); });
  });
  const base = `http://127.0.0.1:${port}`;

  return {
    url: base,
    dossier,
    /** Numéro du processus du serveur (pour simuler un arrêt brutal). */
    pid: processus.pid,

    /** GET sans suivre les redirections. `cookie` : en-tête Cookie brut, ex. 'panier=1:1:29.6'. */
    async get(chemin, { cookie } = {}) {
      const entetes = cookie ? { cookie } : {};
      return lireReponse(await fetch(base + chemin, { headers: entetes, redirect: 'manual' }));
    },

    /** POST d'un formulaire (objet → application/x-www-form-urlencoded). */
    async post(chemin, champs, { cookie } = {}) {
      const entetes = { 'content-type': 'application/x-www-form-urlencoded' };
      if (cookie) entetes.cookie = cookie;
      const corps = new URLSearchParams(champs).toString();
      return lireReponse(await fetch(base + chemin, { method: 'POST', headers: entetes, body: corps, redirect: 'manual' }));
    },

    /** Contenu d'un fichier de data/ dans la copie (JSON décodé si .json). */
    lireDonnee(nom) {
      const texte = fs.readFileSync(path.join(dossier, 'data', nom), 'utf8');
      return nom.endsWith('.json') ? JSON.parse(texte) : texte;
    },

    /** true tant que le processus du serveur tourne. */
    enVie() {
      return processus.exitCode === null && processus.signalCode === null;
    },

    /** Attend l'arrêt du serveur (après un plantage) ; false si toujours en vie après `ms`. */
    async attendreArret(ms = 1000) {
      return Promise.race([arret.then(() => true), new Promise((r) => setTimeout(() => r(false), ms))]);
    },

    /** Tout ce que le serveur a écrit sur la console (erreurs comprises). */
    journal() {
      return journal;
    },

    async arreter() {
      if (this.enVie()) {
        processus.kill();
        await arret;
      }
      fs.rmSync(dossier, { recursive: true, force: true });
    },
  };
}

module.exports = { demarrerServeur, RACINE };
