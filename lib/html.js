'use strict';
// Utilitaires pour construire le HTML des pages (extraits de server.js en T-24).

// A4, A5 : toute donnée venant d'un utilisateur passe par ici avant d'être mise dans le HTML.
function echapper(texte) {
  return String(texte == null ? '' : texte)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// B3 : date au format jj/mm/aaaa (getMonth() commence à 0, getYear() renvoie année - 1900).
function formaterDate(d) {
  return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
}

// B3 : les dates déjà enregistrées avec l'ancien bug (ex. 15/9/104 pour le 15/10/2004)
// sont corrigées à l'affichage, les données ne sont pas modifiées.
function afficherDate(texte) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{3})$/.exec(String(texte));
  if (m == null) return texte;
  return formaterDate(new Date(Number(m[3]) + 1900, Number(m[2]), Number(m[1])));
}

module.exports = { echapper, formaterDate, afficherDate };
