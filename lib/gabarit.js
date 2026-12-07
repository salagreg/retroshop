'use strict';
// Gabarit commun à toutes les pages : haut (bandeau d'infos, en-tête, rubriques) et bas (pied).
// Extrait de server.js en T-24. T-26 (C6) : front 2026 inspiré des grands sites marchands
// (recherche dans l'en-tête, panier toujours visible, rubriques), avec des clins d'œil
// discrets à l'an 2000 (logo chromé, compteur de visites). Style : public/css/style.css.
const compteur = require('./compteur');
// B11 :le bandeau affiche le seuil réellement appliqué par le calcul (il annonçait 40 €)
const { SEUIL_GRATUIT } = require('./prix');

const RUBRIQUES = [
  ['stockage', 'Stockage'],
  ['peripheriques', 'Périphériques'],
  ['reseau', 'Réseau'],
  ['consommables', 'Consommables'],
];

const INFOS = "<span>Livraison GRATUITE a partir de " + SEUIL_GRATUIT + " euros d'achat</span>"
  + '<span>-10% sur tout le site avec le code NOEL10</span>'
  + '<span>Service client à Lille, du lundi au vendredi</span>';

const ICONE_PANIER = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.2L21 7H6"/></svg>';
const ICONE_LOUPE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Zm5.4-2.1L21 21"/></svg>';

/**
 * Haut de page. `options.titreVisible` (vrai par défaut) affiche le titre en <h1> ;
 * les pages qui composent leur propre en-tête (accueil, fiche produit) le désactivent.
 */
function haut(titre, options = {}) {
  const titreVisible = options.titreVisible !== false;
  const rubriques = RUBRIQUES.map(([cat, libelle]) => `<li><a href="/?page=catalogue&cat=${cat}">${libelle}</a></li>`).join('');
  return '<!DOCTYPE html>\n<html lang="fr">\n<head>\n'
    + '<meta charset="utf-8">\n'
    + '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
    + '<TITLE>MEGASHOP 2000 - ' + titre + ' - L\'informatique pas cher depuis 1999</TITLE>\n'
    + '<meta name="description" content="Matériel informatique pas cher, depuis 1999. Livraison en 48 h.">\n'
    + '<meta name="theme-color" content="#1534b8">\n'
    + '<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n'   // T-31 · C12 : plus de /favicon.ico en 404
    + '<link rel="stylesheet" href="/css/style.css">\n'
    + '<script src="/js/scripts.js" defer></script>\n'
    + '</head>\n<body>\n'
    + '<a class="evitement" href="#contenu">Aller au contenu</a>\n'
    + '<div class="infos"><p>' + INFOS + '</p></div>\n'
    + '<header class="entete"><div class="entete-int">\n'
    + '<a class="logo" href="/" aria-label="MEGASHOP 2000, accueil">MEGASHOP<span>2000</span></a>\n'
    + '<form class="recherche" action="/" method="get" role="search">'
    + '<input type="hidden" name="page" value="recherche">'
    + '<label class="evitement" for="mot-entete">Rechercher un produit</label>'
    + '<input id="mot-entete" type="search" name="mot" placeholder="Clé USB, souris, écran…" autocomplete="off">'
    + '<button type="submit" aria-label="Chercher">' + ICONE_LOUPE + '<span>Chercher</span></button></form>\n'
    + '<a class="panier" href="/?page=panier">' + ICONE_PANIER + '<span>Panier</span>'
    + '<b class="pastille" id="nb-articles" hidden></b></a>\n'
    + '</div></header>\n'
    + '<nav class="rubriques" aria-label="Rubriques"><ul>'
    + '<li><a href="/?page=catalogue">Tout le catalogue</a></li>' + rubriques
    + '<li class="a-droite"><a href="/?page=livredor">Livre d\'or</a></li><li><a href="/?page=contact">Contact</a></li>'
    + '</ul></nav>\n'
    + '<main id="contenu" class="contenu">\n'
    + (titreVisible ? '<h1 class="titre-page">' + titre + '</h1>\n' : '');
}

function bas() {
  return '</main>\n'
    + '<section class="reassurance" aria-label="Nos engagements"><ul>'
    + '<li><b>Livré en 48 h</b><span>Expédition depuis Lille</span></li>'
    + '<li><b>Service client</b><span>03 20 00 00 00, de 9 h à 12 h</span></li>'
    + '<li><b>Depuis 1999</b><span>27 ans de matériel pas cher</span></li>'
    + '</ul></section>\n'
    + '<footer class="pied"><div class="pied-int">\n'
    + '<div><p class="logo logo-pied">MEGASHOP<span>2000</span></p>'
    + '<p>12 rue des Lilas, 59000 Lille</p></div>\n'
    + '<nav aria-label="Boutique"><p class="pied-titre">Boutique</p><ul>'
    + '<li><a href="/?page=catalogue">Catalogue</a></li><li><a href="/?page=recherche">Recherche</a></li>'
    + '<li><a href="/?page=panier">Panier</a></li></ul></nav>\n'
    + '<nav aria-label="Aide"><p class="pied-titre">Aide</p><ul>'
    + '<li><a href="/?page=contact">Contact</a></li><li><a href="/?page=livredor">Livre d\'or</a></li>'
    + '<li><a href="/?page=mentions">Mentions légales</a></li></ul></nav>\n'
    + '</div>\n'
    + '<div class="pied-bas"><p>© 1999-2026 MEGASHOP 2000 · <a href="/?page=admin">Administration</a></p>'
    + '<p class="compteur">Vous êtes le visiteur n°<b>' + compteur.valeur() + '</b></p></div>\n'
    + '</footer>\n'
    + '</body>\n</html>\n';
}

module.exports = { haut, bas };
