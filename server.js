// ==========================================================
//  MEGASHOP 2000  -  serveur de la boutique
//  (c) 2004 Jean-Michel D.  -  NE PAS MODIFIER SANS ME PREVENIR !!!
//  derniere modif : voir CVS (enfin... voir le dossier OLD)
// ==========================================================
var http = require('http');
var fs = require('fs');
var url = require('url');
var querystring = require('querystring');
var crypto = require('crypto');

var PORT = 8080;
var TVA = 19.6;            // taux de TVA
var tva = 0.196;           // pareil mais en decimal (ne pas toucher)
var FRAIS_PORT = 5.9;
var SEUIL_GRATUIT = 50;
// A3 : codes promo autorises et leur remise en %. Le cookie ne garde que le code :
// la remise est toujours retrouvee ici, et un seul code s'applique a la fois.
var CODES_PROMO = { 'NOEL10': 10, 'BIENVENUE5': 5 };
var ADMIN_PASS = "admin123";
var EURO_EN_FRANCS = 6.55957;
var nb_visites = 0;

try {
  nb_visites = parseInt(fs.readFileSync('data/compteur.txt'));
} catch (e) {
  nb_visites = 0;
}

// ----------------------------------------------------------
//  FONCTIONS (on les a mises en haut c'est plus facile)
// ----------------------------------------------------------
function lireProduits() {
  var contenu = fs.readFileSync('data/produits.json', 'utf8');
  return JSON.parse(contenu);
}

function ecrireProduits(p) {
  fs.writeFileSync('data/produits.json', JSON.stringify(p));
}

function lireCommandes() {
  var contenu = fs.readFileSync('data/commandes.json', 'utf8');
  return JSON.parse(contenu);
}

function ecrireCommandes(c) {
  fs.writeFileSync('data/commandes.json', JSON.stringify(c));
}

function lireLivreDor() {
  var contenu = fs.readFileSync('data/livredor.json', 'utf8');
  return JSON.parse(contenu);
}

// A6 : sessions d'administration, en memoire (perdues au redemarrage du serveur)
// jeton de session (cookie) -> jeton anti-CSRF (champ cache des formulaires)
var sessions_admin = Object.create(null);

function sessionAdmin(req) {
  var c = lireCookies(req);
  if (c.admin && sessions_admin[c.admin]) {
    return { jeton: c.admin, csrf: sessions_admin[c.admin] };
  }
  return null;
}

function formulaireAdmin() {
  return '<FORM ACTION="/?page=admin" METHOD=POST><FONT SIZE=2>Mot de passe : </FONT><INPUT TYPE=password NAME=pass SIZE=10> <INPUT TYPE=submit VALUE="OK"></FORM>\n';
}

function lireContacts() {
  if (!fs.existsSync('data/contacts.json')) { return []; }
  return JSON.parse(fs.readFileSync('data/contacts.json', 'utf8'));
}

function formulaireContact(email, message) {
  return '<FORM ACTION="/?page=contact_envoi" METHOD=POST><FONT SIZE=2>Votre email : </FONT><INPUT TYPE=text NAME=email SIZE=25 VALUE="' + echapper(email) + '"><BR><TEXTAREA NAME=message COLS=40 ROWS=5>' + echapper(message) + '</TEXTAREA><BR><INPUT TYPE=submit VALUE="Envoyer"></FORM>\n';
}

// B9 : les pages sont en ISO-8859-1, donc les navigateurs envoient les formulaires
// en ISO-8859-1 (e = %E9). querystring decode en UTF-8 par defaut, ce qui corrompait
// les accents : on decode chaque %XX comme un caractere ISO-8859-1.
// ATTENTION (T-26) : juste tant que les pages sont en ISO-8859-1. Si le site passe en
// UTF-8, changer DANS LE MEME COMMIT le charset de envoyer() et ce decodage (repasser
// a querystring.parse par defaut), sinon les accents redeviendront illisibles (e accent aigu affiche en 2 caracteres).
// Le test B9 de test/livredor.test.js le detectera.
function decoderLatin1(texte) {
  return texte.replace(/%([0-9A-Fa-f]{2})/g, function (tout, hex) { return String.fromCharCode(parseInt(hex, 16)); });
}

function lireFormulaire(corps) {
  return querystring.parse(corps, null, null, { decodeURIComponent: decoderLatin1 });
}

function getProduit(id) {
  var p = lireProduits();
  for (var i = 0; i < p.length; i++) {
    if (p[i].id == id) {
      return p[i];
    }
  }
  return null;
}

// A4, A5 : toute donnee venant d'un utilisateur passe par ici avant d'etre mise dans le HTML
function echapper(texte) {
  return String(texte == null ? '' : texte)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// B3 : date au format jj/mm/aaaa (getMonth() commence a 0, getYear() renvoie annee - 1900)
function formaterDate(d) {
  return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();
}

// B3 : les dates deja enregistrees avec l'ancien bug (ex. 15/9/104 pour le 15/10/2004)
// sont corrigees a l'affichage, les donnees ne sont pas modifiees
function afficherDate(texte) {
  var m = /^(\d{1,2})\/(\d{1,2})\/(\d{3})$/.exec(String(texte));
  if (m == null) { return texte; }
  return formaterDate(new Date(Number(m[3]) + 1900, Number(m[2]), Number(m[1])));
}

function ttc(prix_ht) {
  return prix_ht * (1 + TVA / 100);
}

function francs(euros) {
  return euros * EURO_EN_FRANCS;
}

function lireCookies(req) {
  var c = {};
  var h = req.headers.cookie;
  if (h) {
    var parts = h.split(';');
    for (var i = 0; i < parts.length; i++) {
      var kv = parts[i].split('=');
      c[kv[0].replace(' ', '')] = unescape(kv[1]);
    }
  }
  return c;
}

// A3 : true si le code fait partie des codes autorises (hasOwnProperty evite
// que des noms comme "constructor" soient pris pour des codes)
function codeValide(code) {
  return Object.prototype.hasOwnProperty.call(CODES_PROMO, code);
}

// A3 : code promo du client (cookie "code"), ou '' s'il n'en a pas de valide
function codePromo(req) {
  var code = lireCookies(req).code;
  return code && codeValide(code) ? code : '';
}

// remise en % correspondant au code promo du client
function remiseDuClient(req) {
  var code = codePromo(req);
  return code == '' ? 0 : CODES_PROMO[code];
}

// B1 : quantite sous forme de nombre entier >= 1, ou 0 si le texte n'en est pas un
// (les quantites arrivaient en texte : "1" + "1" donnait "11")
function quantite(texte) {
  var n = Number(texte);
  return Number.isInteger(n) && n >= 1 ? n : 0;
}

// le panier est stocke dans un cookie : id:qte:prix|id:qte:prix
// Le prix du cookie est ignore (le client peut le modifier) : il est toujours
// relu dans le catalogue. Une ligne dont le produit n'existe pas, ou dont la
// quantite n'est pas un entier >= 1, est retiree.
function lirePanier(req) {
  var c = lireCookies(req);
  var panier = [];
  if (c.panier && c.panier != '') {
    var lignes = c.panier.split('|');
    for (var i = 0; i < lignes.length; i++) {
      var l = lignes[i].split(':');
      var produit = getProduit(l[0]);
      var qte = quantite(l[1]);
      if (produit != null && qte > 0) {
        panier.push({ id: l[0], qte: qte, prix: ttc(produit.prix) });
      }
    }
  }
  return panier;
}

function panierEnCookie(panier) {
  var s = '';
  for (var i = 0; i < panier.length; i++) {
    if (i > 0) { s = s + '|'; }
    s = s + panier[i].id + ':' + panier[i].qte + ':' + panier[i].prix;
  }
  return 'panier=' + escape(s) + '; path=/';
}

function envoyer(res, html, entetes, statut) {
  var e = { 'Content-Type': 'text/html; charset=iso-8859-1' };
  if (entetes) {
    for (var k in entetes) { e[k] = entetes[k]; }
  }
  res.writeHead(statut || 200, e);
  res.end(Buffer.from(html, 'latin1'));
}

function rediriger(res, adresse, cookies) {
  var e = { 'Location': adresse };
  if (cookies) { e['Set-Cookie'] = cookies; }
  res.writeHead(302, e);
  res.end();
}

// ----------------------------------------------------------
//  HTML : le haut de page
// ----------------------------------------------------------
function haut(titre) {
  var h = '';
  h = h + '<HTML>\n<HEAD>\n';
  h = h + '<TITLE>MEGASHOP 2000 - ' + titre + ' - L\'informatique PAS CHER !!!</TITLE>\n';
  h = h + '<META NAME="keywords" CONTENT="informatique, pas cher, ordinateur, pc, vente en ligne, promo, cd, cdr, disquette, modem, imprimante, souris, clavier, ecran, telephone, mp3, jeux, gratuit, gratuit, gratuit">\n';
  h = h + '<META NAME="description" CONTENT="vente de materiel informatique pas cher">\n';
  h = h + '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=iso-8859-1">\n';
  h = h + '<META NAME="GENERATOR" CONTENT="Notepad">\n';
  h = h + '<LINK REL="stylesheet" HREF="/css/style.css" TYPE="text/css">\n';
  h = h + '<STYLE>\n  TD { font-size: 12px; }\n  .rouge { color: red }\n</STYLE>\n';
  h = h + '<SCRIPT LANGUAGE="JavaScript" SRC="/js/scripts.js"></SCRIPT>\n';
  h = h + '</HEAD>\n';
  h = h + '<BODY BGCOLOR="#000080" TEXT="#FFFFFF" LINK="#FFFF00" VLINK="#FF9900" ALINK="#FF0000" BACKGROUND="/img/bg.gif" onLoad="MM_preloadImages(\'/img/nav_accueil_over.gif\',\'/img/nav_catalogue_over.gif\',\'/img/nav_panier_over.gif\',\'/img/nav_recherche_over.gif\',\'/img/nav_livredor_over.gif\',\'/img/nav_contact_over.gif\');defile();" LEFTMARGIN=0 TOPMARGIN=0 MARGINWIDTH=0 MARGINHEIGHT=0>\n';
  h = h + '<BGSOUND SRC="/son/fond.mid" LOOP=-1>\n';
  h = h + '<CENTER>\n';
  h = h + '<TABLE WIDTH=780 BORDER=0 CELLSPACING=0 CELLPADDING=0 BGCOLOR=#000080>\n';
  h = h + '<TR><TD COLSPAN=3><IMG SRC="/img/banniere.png" WIDTH=780 HEIGHT=88 BORDER=0 ALT="MEGASHOP 2000"></TD></TR>\n';
  h = h + '<TR><TD COLSPAN=3 BGCOLOR=#FF0000 ALIGN=center><MARQUEE BEHAVIOR=scroll SCROLLAMOUNT=4 WIDTH=770><FONT FACE="Arial" SIZE=2 COLOR=#FFFF00><B>*** PROMO NOEL : -10% avec le code NOEL10 *** Livraison GRATUITE des 40 euros d\'achat *** Paiement par cheque accepte *** Nouveaux produits toutes les semaines ***</B></FONT></MARQUEE></TD></TR>\n';
  h = h + '<TR>\n';
  // ---- colonne de gauche (menu) ----
  h = h + '<TD WIDTH=140 VALIGN=top BGCOLOR=#000066 ALIGN=center><BR>\n';
  h = h + '<A HREF="/?page=accueil" onMouseOut="MM_swapImgRestore()" onMouseOver="MM_swapImage(\'Image1\',\'\',\'/img/nav_accueil_over.gif\',1)"><IMG SRC="/img/nav_accueil.gif" NAME="Image1" WIDTH=120 HEIGHT=28 BORDER=0></A><BR><IMG SRC="/img/spacer.gif" WIDTH=1 HEIGHT=6><BR>\n';
  h = h + '<A HREF="/?page=catalogue" onMouseOut="MM_swapImgRestore()" onMouseOver="MM_swapImage(\'Image2\',\'\',\'/img/nav_catalogue_over.gif\',1)"><IMG SRC="/img/nav_catalogue.gif" NAME="Image2" WIDTH=120 HEIGHT=28 BORDER=0></A><BR><IMG SRC="/img/spacer.gif" WIDTH=1 HEIGHT=6><BR>\n';
  h = h + '<A HREF="/?page=panier" onMouseOut="MM_swapImgRestore()" onMouseOver="MM_swapImage(\'Image3\',\'\',\'/img/nav_panier_over.gif\',1)"><IMG SRC="/img/nav_panier.gif" NAME="Image3" WIDTH=120 HEIGHT=28 BORDER=0></A><BR><IMG SRC="/img/spacer.gif" WIDTH=1 HEIGHT=6><BR>\n';
  h = h + '<A HREF="/?page=recherche" onMouseOut="MM_swapImgRestore()" onMouseOver="MM_swapImage(\'Image4\',\'\',\'/img/nav_recherche_over.gif\',1)"><IMG SRC="/img/nav_recherche.gif" NAME="Image4" WIDTH=120 HEIGHT=28 BORDER=0></A><BR><IMG SRC="/img/spacer.gif" WIDTH=1 HEIGHT=6><BR>\n';
  h = h + '<A HREF="/?page=livredor" onMouseOut="MM_swapImgRestore()" onMouseOver="MM_swapImage(\'Image5\',\'\',\'/img/nav_livredor_over.gif\',1)"><IMG SRC="/img/nav_livredor.gif" NAME="Image5" WIDTH=120 HEIGHT=28 BORDER=0></A><BR><IMG SRC="/img/spacer.gif" WIDTH=1 HEIGHT=6><BR>\n';
  h = h + '<A HREF="/?page=contact" onMouseOut="MM_swapImgRestore()" onMouseOver="MM_swapImage(\'Image6\',\'\',\'/img/nav_contact_over.gif\',1)"><IMG SRC="/img/nav_contact.gif" NAME="Image6" WIDTH=120 HEIGHT=28 BORDER=0></A><BR><BR>\n';
  h = h + '<IMG SRC="/img/travaux.gif" WIDTH=60 HEIGHT=60><BR><FONT SIZE=1 COLOR=#FFFF00>Site en constuction<BR>(certaines pages<BR>peuvent ne pas marcher)</FONT><BR><BR>\n';
  h = h + '</TD>\n';
  // ---- colonne du milieu : debut ----
  h = h + '<TD WIDTH=470 VALIGN=top BGCOLOR=#003399><TABLE WIDTH=100% CELLPADDING=8><TR><TD>\n';
  h = h + '<FONT FACE="Comic Sans MS" SIZE=4 COLOR=#FFFF00><B><BLINK>&gt;&gt;</BLINK> ' + titre + '</B></FONT><HR COLOR=#FF0000 WIDTH=100%>\n';
  return h;
}

// ----------------------------------------------------------
//  HTML : le bas de page
// ----------------------------------------------------------
function bas() {
  var h = '';
  h = h + '</TD></TR></TABLE></TD>\n';
  // ---- colonne de droite ----
  h = h + '<TD WIDTH=170 VALIGN=top BGCOLOR=#000066 ALIGN=center><BR>\n';
  h = h + '<TABLE BORDER=3 BORDERCOLOR=#FFFF00 CELLPADDING=4 BGCOLOR=#FF0000 WIDTH=150><TR><TD ALIGN=center><FONT COLOR=#FFFFFF SIZE=2><B>PROMO DU JOUR</B></FONT><BR><IMG SRC="/img/new.gif" WIDTH=32 HEIGHT=16><BR><FONT COLOR=#FFFF00 SIZE=2>Modem 56K externe<BR>a saisir !!!</FONT><BR><A HREF="/?page=produit&id=8"><FONT SIZE=1>cliquez ici</FONT></A></TD></TR></TABLE><BR>\n';
  h = h + '<FONT SIZE=2 COLOR=#00FF00>Vous etes le visiteur n&deg;<BR><B>' + nb_visites + '</B></FONT><BR><BR>\n';
  h = h + '<SCRIPT LANGUAGE="JavaScript">document.write("<FONT SIZE=1>Nous sommes le " + dateDuJour() + "</FONT>");</SCRIPT><BR><BR>\n';
  h = h + '<A HREF="#" onClick="this.style.behavior=\'url(#default#homepage)\';this.setHomePage(\'http://www.megashop2000.fr\');return false;"><FONT SIZE=1>Definir comme page d\'accueil</FONT></A><BR>\n';
  h = h + '<A HREF="javascript:favoris()"><FONT SIZE=1>Ajouter aux favoris</FONT></A><BR><BR>\n';
  h = h + '<IMG SRC="/img/ie.gif" WIDTH=88 HEIGHT=31><BR><IMG SRC="/img/res800.gif" WIDTH=88 HEIGHT=31><BR><IMG SRC="/img/notepad.gif" WIDTH=88 HEIGHT=31><BR>\n';
  h = h + '</TD></TR>\n';
  h = h + '<TR><TD COLSPAN=3 BGCOLOR=#000066 ALIGN=center><FONT SIZE=1 COLOR=#999999>(c) 1999-2004 MEGASHOP 2000 - Tous droits reserves - Site optimise pour Internet Explorer 6 en 800x600 - <A HREF="/?page=mentions">Mentions legales</A> - <A HREF="/?page=admin">.</A></FONT></TD></TR>\n';
  h = h + '</TABLE>\n</CENTER>\n</BODY>\n</HTML>\n';
  return h;
}

// ----------------------------------------------------------
//  LE SERVEUR
// ----------------------------------------------------------
// A1 : une erreur dans une page ne doit plus arreter tout le site.
// Le client recoit une page d'erreur, le detail technique reste dans les logs.
var server = http.createServer(function (req, res) {
  try {
    traiter(req, res);
  } catch (e) {
    console.error('Erreur sur ' + req.method + ' ' + req.url + ' :', e);
    if (!res.headersSent) {
      var h = haut('Erreur');
      h = h + '<FONT SIZE=3 COLOR=#FF0000><B>Une erreur est survenue.</B></FONT><BR><BR>Merci de reessayer plus tard. <A HREF="/?page=accueil">Retour a l\'accueil</A>\n';
      h = h + bas();
      res.writeHead(500, { 'Content-Type': 'text/html; charset=iso-8859-1' });
      res.end(Buffer.from(h, 'latin1'));
    }
  }
});

function traiter(req, res) {
  var u = url.parse(req.url, true);
  var pathname = u.pathname;
  var q = u.query;

  console.log(new Date() + ' ' + req.method + ' ' + req.url);
  // console.log('DEBUG cookies = ' + req.headers.cookie);

  // ---- fichiers statiques (css, js, images...) ----
  if (pathname != '/' && pathname != '/index.html') {
    if (pathname.indexOf('..') != -1) {   // securite
      res.writeHead(403);
      res.end('Interdit');
      return;
    }
    var fichier = 'public' + pathname;
    if (fs.existsSync(fichier) && fs.statSync(fichier).isFile()) {
      var ext = pathname.substring(pathname.lastIndexOf('.') + 1);
      var type = 'text/plain';
      if (ext == 'css') { type = 'text/css'; }
      else if (ext == 'js') { type = 'text/javascript'; }
      else if (ext == 'gif') { type = 'image/gif'; }
      else if (ext == 'jpg') { type = 'image/jpeg'; }
      else if (ext == 'png') { type = 'image/png'; }
      else if (ext == 'bmp') { type = 'image/bmp'; }
      else if (ext == 'html') { type = 'text/html'; }
      res.writeHead(200, { 'Content-Type': type });
      res.end(fs.readFileSync(fichier));
      return;
    }
  }

  var page = q.page || 'accueil';

  // B6 : +1 par page vue, pas pour les fichiers (css, images...), les envois de
  // formulaires ni les liens qui ne font que rediriger
  if ((pathname == '/' || pathname == '/index.html') && req.method == 'GET' && page != 'ajout' && page != 'suppr' && page != 'code') {
    nb_visites++;
    fs.writeFileSync('data/compteur.txt', '' + nb_visites);
  }

  // ======================= ACCUEIL =========================
  if (pathname == '/' || pathname == '/index.html') {
    if (page == 'accueil') {
      var p = lireProduits();
      var h = haut('Accueil');
      h = h + '<CENTER><FONT FACE="Comic Sans MS" SIZE=5 COLOR=#00FF00><B>Bienvenue sur MEGASHOP 2000 !!!</B></FONT><BR>\n';
      h = h + '<FONT SIZE=2>Le site N&deg;1 de l\'informatique pas chere</FONT> <IMG SRC="/img/new.gif" WIDTH=32 HEIGHT=16></CENTER><BR>\n';
      h = h + '<FONT SIZE=2>Vous cherchez du materiel <B>PAS CHER</B> ? Vous etes au bon endroit !!! Plus de 10 produits en stock, livres chez vous en 48h (sauf week-end et jours feries). Paiement par cheque.</FONT><BR><BR>\n';
      h = h + '<CENTER><FONT COLOR=#FFFF00 SIZE=3><B>- Nos produits vedettes -</B></FONT></CENTER><BR>\n';
      h = h + '<TABLE WIDTH=100% BORDER=0><TR>\n';
      for (var i = 0; i < 3; i++) {
        h = h + '<TD ALIGN=center VALIGN=top WIDTH=33%><A HREF="/?page=produit&id=' + p[i].id + '"><IMG SRC="/img/produits/' + p[i].image + '" WIDTH=120 HEIGHT=90 BORDER=2></A><BR><FONT SIZE=2>' + p[i].nom + '</FONT><BR><FONT COLOR=#00FF00 SIZE=2><B>' + ttc(p[i].prix) + ' &euro; TTC</B></FONT></TD>\n';
      }
      h = h + '</TR></TABLE><BR>\n';
      h = h + '<CENTER><A HREF="/old/frames.html"><FONT SIZE=1>Version a frames (ancienne version du site)</FONT></A></CENTER>\n';
      h = h + bas();
      envoyer(res, h);

    // ===================== CATALOGUE =========================
    } else if (page == 'catalogue') {
      var p = lireProduits();
      if (q.tri == 'prix') {
        // B4 : les prix sont stockes en chaines, on les compare comme des nombres
        p.sort(function (a, b) {
          return Number(a.prix) - Number(b.prix);
        });
      }
      var h = haut('Catalogue');
      h = h + '<FONT SIZE=2>Trier par : <A HREF="/?page=catalogue">defaut</A> | <A HREF="/?page=catalogue&tri=prix">prix</A> &nbsp;&nbsp; Categorie : <A HREF="/?page=catalogue&cat=stockage">stockage</A> | <A HREF="/?page=catalogue&cat=peripheriques">peripheriques</A> | <A HREF="/?page=catalogue&cat=reseau">reseau</A> | <A HREF="/?page=catalogue&cat=consommables">consommables</A></FONT><BR><BR>\n';
      h = h + '<TABLE WIDTH=100% BORDER=1 BORDERCOLOR=#FFFF00 CELLSPACING=0 CELLPADDING=4>\n';
      for (var i = 0; i < p.length; i++) {
        if (p[i].cat == q.cat || q.cat == undefined) {
          h = h + '<TR><TD WIDTH=110 ALIGN=center><A HREF="/?page=produit&id=' + p[i].id + '"><IMG SRC="/img/produits/' + p[i].image + '" WIDTH=100 HEIGHT=75 BORDER=0></A></TD>';
          h = h + '<TD VALIGN=top><FONT SIZE=2><B><A HREF="/?page=produit&id=' + p[i].id + '">' + p[i].nom + '</A></B><BR>' + p[i].desc + '</FONT></TD>';
          h = h + '<TD ALIGN=center WIDTH=90><FONT COLOR=#00FF00 SIZE=2><B>' + ttc(p[i].prix) + ' &euro;</B></FONT><BR><FONT SIZE=1>(' + francs(ttc(p[i].prix)) + ' F)</FONT><BR><A HREF="/?page=ajout&id=' + p[i].id + '&qte=1"><FONT SIZE=1>Ajouter</FONT></A></TD></TR>\n';
        }
      }
      h = h + '</TABLE>\n';
      h = h + bas();
      envoyer(res, h);

    // ====================== PRODUIT ==========================
    } else if (page == 'produit') {
      var p = getProduit(q.id);
      var h = haut('Fiche produit');
      if (p == null) {
        h = h + '<FONT COLOR=#FF0000>Produit inconnu !!!</FONT>\n';
      } else {
        h = h + '<TABLE WIDTH=100%><TR><TD WIDTH=210 VALIGN=top><IMG SRC="/img/produits/' + p.image + '" WIDTH=200 HEIGHT=150 BORDER=3></TD>\n';
        h = h + '<TD VALIGN=top><FONT SIZE=3><B>' + p.nom + '</B></FONT><BR><BR><FONT SIZE=2>' + p.desc + '</FONT><BR><BR>\n';
        h = h + '<FONT COLOR=#00FF00 SIZE=4><B>' + ttc(p.prix) + ' &euro; TTC</B></FONT><BR><FONT SIZE=1>soit ' + francs(ttc(p.prix)) + ' F</FONT><BR><BR>\n';
        if (p.stock != 0) {
          h = h + '<FONT COLOR=#00FF00 SIZE=2><B>EN STOCK</B> (' + p.stock + ' disponibles)</FONT><BR><BR>\n';
        } else {
          h = h + '<FONT COLOR=#FF0000 SIZE=2><B>RUPTURE DE STOCK</B></FONT><BR><BR>\n';
        }
        h = h + '<FORM ACTION="/" METHOD=GET><INPUT TYPE=hidden NAME=page VALUE=ajout><INPUT TYPE=hidden NAME=id VALUE=' + p.id + '>Quantite : <INPUT TYPE=text NAME=qte VALUE=1 SIZE=2> <INPUT TYPE=submit VALUE="Ajouter au panier"></FORM>\n';
        h = h + '</TD></TR></TABLE>\n';
      }
      h = h + bas();
      envoyer(res, h, null, p == null ? 404 : 200);   // B10 : produit inconnu

    // ================== AJOUT AU PANIER ======================
    } else if (page == 'ajout') {
      var panier = lirePanier(req);
      var p = getProduit(q.id);
      if (p == null) {
        var h = haut('Mon panier');
        h = h + '<FONT COLOR=#FF0000>Produit inconnu, il n\'a pas ete ajoute au panier.</FONT><BR><BR><A HREF="/?page=catalogue">Retour au catalogue</A>\n';
        h = h + bas();
        envoyer(res, h, null, 404);   // B10 : produit inconnu
        return;
      }
      var trouve = 0;
      var ajoutee = quantite(q.qte) || 1;   // B1 : quantite invalide ou absente -> 1
      for (var i = 0; i < panier.length; i++) {
        if (panier[i].id == q.id) {
          panier[i].qte = panier[i].qte + ajoutee;
          trouve = 1;
        }
      }
      if (trouve == 0) {
        panier.push({ id: q.id, qte: ajoutee, prix: ttc(p.prix) });
      }
      console.log('DEBUG panier = ' + JSON.stringify(panier));
      rediriger(res, '/?page=panier', panierEnCookie(panier));

    // =================== SUPPRIMER UNE LIGNE =================
    } else if (page == 'suppr') {
      var panier = lirePanier(req);
      var nouveau = [];
      for (var i = 0; i < panier.length; i++) {
        if (panier[i].id != q.id) {
          nouveau.push(panier[i]);
        }
      }
      rediriger(res, '/?page=panier', panierEnCookie(nouveau));

    // ======================= PANIER ==========================
    } else if (page == 'panier') {
      var panier = lirePanier(req);
      var c = lireCookies(req);
      var total = 0;
      var h = haut('Mon panier');
      if (q.code_invalide == '1') {
        h = h + '<FONT SIZE=2 COLOR=#FF0000><B>Code promo inconnu.</B></FONT><BR><BR>\n';
      }
      if (panier.length == 0) {
        h = h + '<FONT SIZE=2>Votre panier est vide. <A HREF="/?page=catalogue">Retour au catalogue</A></FONT>\n';
      } else {
        h = h + '<TABLE WIDTH=100% BORDER=1 BORDERCOLOR=#FFFF00 CELLSPACING=0 CELLPADDING=3><TR BGCOLOR=#000066><TD><FONT SIZE=2><B>Produit</B></FONT></TD><TD><FONT SIZE=2><B>Prix</B></FONT></TD><TD><FONT SIZE=2><B>Qte</B></FONT></TD><TD><FONT SIZE=2><B>Total</B></FONT></TD><TD>&nbsp;</TD></TR>\n';
        for (var i = 0; i < panier.length; i++) {
          var p = getProduit(panier[i].id);   // on relit le fichier a chaque ligne
          var sous = panier[i].prix * panier[i].qte;
          total = total + sous;
          h = h + '<TR><TD><FONT SIZE=2>' + p.nom + '</FONT></TD><TD><FONT SIZE=2>' + panier[i].prix + '</FONT></TD><TD><FONT SIZE=2>' + panier[i].qte + '</FONT></TD><TD><FONT SIZE=2>' + sous + '</FONT></TD><TD><A HREF="/?page=suppr&id=' + panier[i].id + '" onClick="return confirm(\'Etes vous sur ??\')"><FONT SIZE=1>supprimer</FONT></A></TD></TR>\n';
        }
        h = h + '</TABLE><BR>\n';
        var code = codePromo(req);
        var remise = remiseDuClient(req);
        var port = 0;
        if (total > SEUIL_GRATUIT) { port = 0; } else { port = FRAIS_PORT; }
        var apayer = total - (total * remise / 100) + port;
        h = h + '<FONT SIZE=2>Sous-total : ' + total + ' &euro;<BR>Remise : ' + remise + ' %' + (code != '' ? ' (code ' + code + ')' : '') + '<BR>Frais de port : ' + port + ' &euro;<BR></FONT><FONT COLOR=#00FF00 SIZE=3><B>TOTAL A PAYER : ' + apayer + ' &euro;</B></FONT><BR><FONT SIZE=1>(soit ' + francs(apayer) + ' F)</FONT><BR><BR>\n';
        h = h + '<FORM ACTION="/" METHOD=GET><INPUT TYPE=hidden NAME=page VALUE=code><FONT SIZE=2>Code promo : </FONT><INPUT TYPE=text NAME=code SIZE=10> <INPUT TYPE=submit VALUE="OK"></FORM><BR>\n';
        h = h + '<A HREF="/?page=commande"><IMG SRC="/img/nav_commander.gif" WIDTH=120 HEIGHT=28 BORDER=0 ALT="Commander"></A>\n';
      }
      h = h + bas();
      envoyer(res, h);

    // ===================== CODE PROMO ========================
    } else if (page == 'code') {
      // A3 : on garde le code (pas la remise) ; un nouveau code remplace l'ancien,
      // un code inconnu est signale et ne change rien
      var saisi = String(q.code || '').trim().toUpperCase();
      if (codeValide(saisi)) {
        rediriger(res, '/?page=panier', 'code=' + saisi + '; path=/');
      } else {
        rediriger(res, '/?page=panier&code_invalide=1');
      }

    // ===================== COMMANDE ==========================
    } else if (page == 'commande') {
      var h = haut('Commander');
      h = h + '<FONT SIZE=2>Remplissez le formulaire ci-dessous. Paiement par cheque a l\'ordre de MEGASHOP 2000 sous 8 jours.</FONT><BR><BR>\n';
      h = h + '<FORM ACTION="/?page=valider" METHOD=POST onSubmit="return verif(this)">\n';
      h = h + '<TABLE CELLPADDING=3><TR><TD><FONT SIZE=2>Nom :</FONT></TD><TD><INPUT TYPE=text NAME=nom SIZE=30></TD></TR>\n';
      h = h + '<TR><TD><FONT SIZE=2>Email :</FONT></TD><TD><INPUT TYPE=text NAME=email SIZE=30></TD></TR>\n';
      h = h + '<TR><TD><FONT SIZE=2>Adresse :</FONT></TD><TD><INPUT TYPE=text NAME=adresse SIZE=30></TD></TR>\n';
      h = h + '<TR><TD><FONT SIZE=2>Code postal :</FONT></TD><TD><INPUT TYPE=text NAME=cp SIZE=6></TD></TR>\n';
      h = h + '<TR><TD><FONT SIZE=2>Ville :</FONT></TD><TD><INPUT TYPE=text NAME=ville SIZE=20></TD></TR>\n';
      h = h + '<TR><TD COLSPAN=2 ALIGN=center><INPUT TYPE=submit VALUE="Valider la commande"></TD></TR></TABLE></FORM>\n';
      h = h + bas();
      envoyer(res, h);

    // ================= VALIDATION COMMANDE ===================
    } else if (page == 'valider') {
      var corps = '';
      req.on('data', function (d) { corps = corps + d; });
      req.on('end', function () {
        var f = lireFormulaire(corps);
        var panier = lirePanier(req);
        var c = lireCookies(req);
        var cmds = lireCommandes();
        var produits = lireProduits();
        var total = 0;
        for (var i = 0; i < panier.length; i++) {
          total = total + panier[i].prix * panier[i].qte;
          for (var j = 0; j < produits.length; j++) {
            if (produits[j].id == panier[i].id) {
              produits[j].stock = produits[j].stock - panier[i].qte;
            }
          }
        }
        ecrireProduits(produits);
        var remise = remiseDuClient(req);
        var port = 0;
        if (total > SEUIL_GRATUIT) { port = 0; } else { port = FRAIS_PORT; }
        var apayer = total - (total * remise / 100) + port;
        var d = new Date();
        var cmd = {
          id: cmds.length + 1,
          date: formaterDate(d),
          nom: f.nom,
          email: f.email,
          adresse: f.adresse,
          cp: f.cp,
          ville: f.ville,
          lignes: panier,
          total: apayer,
          statut: 'nouvelle'
        };
        cmds.push(cmd);
        ecrireCommandes(cmds);
        // TODO envoyer un mail de confirmation (marche pas sur le serveur de l'ecole)
        var h = haut('Commande enregistree');
        h = h + '<FONT SIZE=3 COLOR=#00FF00><B>Merci ' + echapper(f.nom) + ' !</B></FONT><BR><BR>\n';
        h = h + '<FONT SIZE=2>Votre commande n&deg;' + cmd.id + ' du ' + cmd.date + ' a bien ete enregistree.<BR>Montant : <B>' + apayer + ' &euro;</B><BR>Envoyez votre cheque a : MEGASHOP 2000, 12 rue des Lilas, 59000 LILLE.</FONT><BR>\n';
        h = h + bas();
        envoyer(res, h, { 'Set-Cookie': ['panier=; path=/', 'code=; path=/; Max-Age=0'] });
      });

    // ===================== RECHERCHE =========================
    } else if (page == 'recherche') {
      var h = haut('Recherche');
      h = h + '<FORM ACTION="/" METHOD=GET><INPUT TYPE=hidden NAME=page VALUE=recherche><INPUT TYPE=text NAME=mot SIZE=25> <INPUT TYPE=submit VALUE="Chercher"></FORM><BR>\n';
      var mot = q.mot;
      if (mot) {
        // A1 : le mot est cherche tel quel, ses caracteres speciaux ne sont plus interpretes
        var re = new RegExp(mot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
        var p = lireProduits();
        h = h + '<FONT SIZE=2>Resultats pour : <B>' + echapper(mot) + '</B></FONT><BR><BR>\n';
        var nb = 0;
        for (var i = 0; i < p.length; i++) {
          if (re.test(p[i].nom)) {
            nb++;
            h = h + '<TABLE WIDTH=100% BORDER=1 BORDERCOLOR=#FFFF00 CELLSPACING=0 CELLPADDING=4><TR><TD WIDTH=110 ALIGN=center><A HREF="/?page=produit&id=' + p[i].id + '"><IMG SRC="/img/produits/' + p[i].image + '" WIDTH=100 HEIGHT=75 BORDER=0></A></TD>';
            h = h + '<TD VALIGN=top><FONT SIZE=2><B><A HREF="/?page=produit&id=' + p[i].id + '">' + p[i].nom + '</A></B><BR>' + p[i].desc + '</FONT></TD>';
            h = h + '<TD ALIGN=center WIDTH=90><FONT COLOR=#00FF00 SIZE=2><B>' + p[i].prix + ' &euro;</B></FONT></TD></TR></TABLE>\n';
          }
        }
        if (nb == 0) { h = h + '<FONT SIZE=2>Aucun resultat.</FONT>\n'; }
      }
      h = h + bas();
      envoyer(res, h);

    // ==================== LIVRE D'OR =========================
    } else if (page == 'livredor') {
      var m = lireLivreDor();
      var h = haut('Livre d\'or');
      h = h + '<FONT SIZE=2>Laissez-nous un petit mot !</FONT><BR><BR>\n';
      h = h + '<FORM ACTION="/?page=livredor_ajout" METHOD=POST><FONT SIZE=2>Nom : </FONT><INPUT TYPE=text NAME=nom SIZE=20><BR><TEXTAREA NAME=message COLS=40 ROWS=4></TEXTAREA><BR><INPUT TYPE=submit VALUE="Envoyer"></FORM><BR>\n';
      for (var i = m.length - 1; i >= 0; i--) {
        h = h + '<TABLE WIDTH=100% BORDER=1 BORDERCOLOR=#FFFF00 CELLSPACING=0 CELLPADDING=4><TR><TD BGCOLOR=#000066><FONT SIZE=1>' + echapper(m[i].nom) + ' - ' + echapper(afficherDate(m[i].date)) + '</FONT></TD></TR><TR><TD><FONT SIZE=2>' + echapper(m[i].message) + '</FONT></TD></TR></TABLE><BR>\n';
      }
      h = h + bas();
      envoyer(res, h);

    } else if (page == 'livredor_ajout') {
      var corps = '';
      req.on('data', function (d) { corps = corps + d; });
      req.on('end', function () {
        var f = lireFormulaire(corps);
        var m = lireLivreDor();
        var d = new Date();
        m.push({ nom: f.nom, message: f.message, date: formaterDate(d) });
        fs.writeFileSync('data/livredor.json', JSON.stringify(m));
        rediriger(res, '/?page=livredor');
      });

    // ====================== CONTACT ==========================
    } else if (page == 'contact') {
      var h = haut('Contact');
      h = h + '<FONT SIZE=2>MEGASHOP 2000<BR>12 rue des Lilas<BR>59000 LILLE<BR>Tel : 03 20 00 00 00 (de 9h a 12h)<BR>Email : <A HREF="mailto:jm@megashop2000.fr">jm@megashop2000.fr</A></FONT><BR><BR>\n';
      if (q.envoye == '1') {
        h = h + '<FONT SIZE=2 COLOR=#00FF00><B>Merci, votre message a bien ete enregistre. Nous vous repondrons par email.</B></FONT><BR><BR>\n';
      }
      h = h + formulaireContact();
      h = h + bas();
      envoyer(res, h);

    // B8 : le formulaire postait vers /cgi-bin/formmail.pl, qui n'existe pas.
    // Le message est maintenant enregistre dans data/contacts.json et lu dans l'admin
    // (pas d'envoi d'e-mail : il ne marchait pas sur le serveur, cf. TODO de la commande).
    } else if (page == 'contact_envoi') {
      var corps = '';
      req.on('data', function (d) { corps = corps + d; });
      req.on('end', function () {
        var f = lireFormulaire(corps);
        var email = String(f.email || '').trim();
        var message = String(f.message || '').trim();
        if (email.indexOf('@') == -1 || message == '') {
          var h = haut('Contact');
          h = h + '<FONT SIZE=2 COLOR=#FF0000><B>Merci d\'indiquer votre email et votre message.</B></FONT><BR><BR>\n';
          h = h + formulaireContact(email, message);
          h = h + bas();
          envoyer(res, h);
          return;
        }
        var messages = lireContacts();
        messages.push({ email: email, message: message, date: formaterDate(new Date()) });
        fs.writeFileSync('data/contacts.json', JSON.stringify(messages));
        rediriger(res, '/?page=contact&envoye=1');
      });

    // ================== MENTIONS LEGALES =====================
    } else if (page == 'mentions') {
      var h = haut('Mentions legales');
      h = h + '<FONT SIZE=2>MEGASHOP 2000 - SARL au capital de 7 622 euros - RCS Lille B 123 456 789.<BR>Directeur de la publication : Jean-Michel D.<BR>Hebergeur : le PC du salon.<BR>Les prix sont indiques TTC (TVA a 19,6 %). Les photos ne sont pas contractuelles.<BR>Conformement a la loi Informatique et Libertes, vous disposez d\'un droit d\'acces a vos donnees (declaration CNIL en cours).</FONT>\n';
      h = h + bas();
      envoyer(res, h);

    // ======================= ADMIN ===========================
    // A6 : le mot de passe est envoye en POST (plus dans l'URL), la connexion
    // ouvre une session (cookie HttpOnly, SameSite=Strict) et chaque action
    // se fait en POST avec le jeton anti-CSRF de la session.
    } else if (page == 'admin') {
      var session = sessionAdmin(req);
      if (req.method == 'POST') {
        var corps = '';
        req.on('data', function (d) { corps = corps + d; });
        req.on('end', function () {
          var f = lireFormulaire(corps);
          if (f.pass != null) {
            if (f.pass == ADMIN_PASS) {
              var jeton = crypto.randomBytes(32).toString('hex');
              sessions_admin[jeton] = crypto.randomBytes(32).toString('hex');
              rediriger(res, '/?page=admin', 'admin=' + jeton + '; path=/; HttpOnly; SameSite=Strict');
            } else {
              envoyer(res, haut('Administration') + '<FONT SIZE=2 COLOR=#FF0000>Mot de passe incorrect.</FONT><BR><BR>\n' + formulaireAdmin() + bas());
            }
            return;
          }
          if (session == null || f.csrf != session.csrf) {
            res.writeHead(403, { 'Content-Type': 'text/plain' });
            res.end('Interdit');
            return;
          }
          if (f.action == 'deconnexion') {
            delete sessions_admin[session.jeton];
            rediriger(res, '/?page=admin', 'admin=; path=/; HttpOnly; SameSite=Strict; Max-Age=0');
            return;
          }
          if (f.action == 'supprimer') {
            var cmds = lireCommandes();
            for (var i = 0; i < cmds.length; i++) {
              if (cmds[i].id == f.id) { cmds.splice(i, 1); }
            }
            ecrireCommandes(cmds);
          }
          if (f.action == 'stock') {
            var produits = lireProduits();
            for (var i = 0; i < produits.length; i++) {
              if (produits[i].id == f.id) { produits[i].stock = f.val; }
            }
            ecrireProduits(produits);
          }
          rediriger(res, '/?page=admin');
        });
      } else {
        var h = haut('Administration');
        if (session == null) {
          h = h + formulaireAdmin();
        } else {
          var cmds = lireCommandes();
          var produits = lireProduits();
          var csrf = '<INPUT TYPE=hidden NAME=csrf VALUE=' + session.csrf + '>';
          h = h + '<FORM ACTION="/?page=admin" METHOD=POST>' + csrf + '<INPUT TYPE=hidden NAME=action VALUE=deconnexion><INPUT TYPE=submit VALUE="Deconnexion"></FORM><BR>\n';
          h = h + '<FONT SIZE=3><B>Commandes</B></FONT><BR>\n';
          h = h + '<TABLE WIDTH=100% BORDER=1 CELLSPACING=0 CELLPADDING=3><TR BGCOLOR=#000066><TD><FONT SIZE=1>N&deg;</FONT></TD><TD><FONT SIZE=1>Date</FONT></TD><TD><FONT SIZE=1>Client</FONT></TD><TD><FONT SIZE=1>Total</FONT></TD><TD><FONT SIZE=1>Statut</FONT></TD><TD>&nbsp;</TD></TR>\n';
          for (var i = 0; i < cmds.length; i++) {
            h = h + '<TR><TD><FONT SIZE=1>' + cmds[i].id + '</FONT></TD><TD><FONT SIZE=1>' + echapper(afficherDate(cmds[i].date)) + '</FONT></TD><TD><FONT SIZE=1>' + echapper(cmds[i].nom) + ' (' + echapper(cmds[i].email) + ')</FONT></TD><TD><FONT SIZE=1>' + echapper(cmds[i].total) + '</FONT></TD><TD><FONT SIZE=1>' + echapper(cmds[i].statut) + '</FONT></TD><TD><FORM ACTION="/?page=admin" METHOD=POST onSubmit="return confirm(\'Supprimer ??\')">' + csrf + '<INPUT TYPE=hidden NAME=action VALUE=supprimer><INPUT TYPE=hidden NAME=id VALUE=' + cmds[i].id + '><INPUT TYPE=submit VALUE="X"></FORM></TD></TR>\n';
          }
          h = h + '</TABLE><BR>\n';
          h = h + '<FONT SIZE=3><B>Stock</B></FONT><BR>\n';
          h = h + '<TABLE WIDTH=100% BORDER=1 CELLSPACING=0 CELLPADDING=3>\n';
          for (var i = 0; i < produits.length; i++) {
            h = h + '<TR><TD><FONT SIZE=1>' + produits[i].nom + '</FONT></TD><TD><FONT SIZE=1>' + echapper(produits[i].stock) + '</FONT></TD><TD><FORM ACTION="/?page=admin" METHOD=POST>' + csrf + '<INPUT TYPE=hidden NAME=action VALUE=stock><INPUT TYPE=hidden NAME=id VALUE=' + produits[i].id + '><INPUT TYPE=text NAME=val SIZE=3><INPUT TYPE=submit VALUE="ok"></FORM></TD></TR>\n';
          }
          h = h + '</TABLE><BR>\n';
          var contacts = lireContacts();
          h = h + '<FONT SIZE=3><B>Messages de contact</B></FONT><BR>\n';
          h = h + '<TABLE WIDTH=100% BORDER=1 CELLSPACING=0 CELLPADDING=3>\n';
          for (var i = contacts.length - 1; i >= 0; i--) {
            h = h + '<TR><TD><FONT SIZE=1>' + echapper(contacts[i].date) + '</FONT></TD><TD><FONT SIZE=1>' + echapper(contacts[i].email) + '</FONT></TD><TD><FONT SIZE=1>' + echapper(contacts[i].message) + '</FONT></TD></TR>\n';
          }
          h = h + '</TABLE>\n';
        }
        h = h + bas();
        envoyer(res, h);
      }
    // ======================== 404 ============================
    } else {
      var h = haut('Erreur');
      h = h + '<FONT SIZE=3 COLOR=#FF0000><B>Erreur 404 - Page introuvable</B></FONT><BR><BR><A HREF="/?page=accueil">Retour a l\'accueil</A>\n';
      h = h + bas();
      envoyer(res, h, null, 404);   // B10 : page inconnue
    }
  } else {
    var h = haut('Erreur');
    h = h + '<FONT SIZE=3 COLOR=#FF0000><B>Erreur 404 - Page introuvable</B></FONT><BR><BR><A HREF="/?page=accueil">Retour a l\'accueil</A>\n';
    h = h + bas();
    envoyer(res, h, null, 404);     // B10 : fichier inconnu
  }
}

server.listen(PORT);
console.log('MEGASHOP 2000 demarre sur le port ' + PORT);
