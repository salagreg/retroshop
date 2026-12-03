// ==========================================================
//  MEGASHOP 2000  -  serveur de la boutique
//  (c) 2004 Jean-Michel D.  -  NE PAS MODIFIER SANS ME PREVENIR !!!
//  derniere modif : voir CVS (enfin... voir le dossier OLD)
// ==========================================================
var http = require('http');
var fs = require('fs');
var querystring = require('querystring');
var crypto = require('crypto');

// T-24 : modules extraits de ce fichier
var html = require('./lib/html');
var echapper = html.echapper;
var formaterDate = html.formaterDate;
var afficherDate = html.afficherDate;
var recevoirFormulaire = require('./lib/formulaire').recevoirFormulaire;
var envoyer = require('./lib/reponse').envoyer;
var rediriger = require('./lib/reponse').rediriger;
var servirFichier = require('./lib/statique').servirFichier;
var compteur = require('./lib/compteur');
var gabarit = require('./lib/gabarit');
var haut = gabarit.haut;
var bas = gabarit.bas;
var erreurs = require('./lib/erreurs');
var donnees = require('./lib/donnees');
var config = require('./lib/config');   // T-23 : port et chemins des fichiers
var livredor = require('./pages/livredor');
var contact = require('./pages/contact');
var accueil = require('./pages/accueil');
var catalogue = require('./pages/catalogue');
var produit = require('./pages/produit');
var recherche = require('./pages/recherche');
var prix = require('./lib/prix');
var montant = prix.montant;
var ttc = prix.ttc;

// T-24 : pages deja sorties de ce fichier (pages/), appelees avec (req, res, q).
// Les autres pages sont encore dans la chaine de if de traiter().
var PAGES = {
  accueil: accueil.afficher,
  catalogue: catalogue.afficher,
  produit: produit.afficher,
  recherche: recherche.afficher,
  livredor: livredor.afficher,
  livredor_ajout: livredor.ajouter,
  contact: contact.afficher,
  contact_envoi: contact.enregistrer
};

var PORT = config.PORT;   // T-23 · C2 : variable d'environnement PORT, 8080 par defaut
// Frais de port, seuil et calcul des totaux : lib/prix.js (T-12)
var calculerTotaux = prix.calculerTotaux;
// A3 : codes promo autorises et leur remise en %. Le cookie ne garde que le code :
// la remise est toujours retrouvee ici, et un seul code s'applique a la fois.
var CODES_PROMO = { 'NOEL10': 10, 'BIENVENUE5': 5 };
var ADMIN_PASS = "admin123";

// ----------------------------------------------------------
//  FONCTIONS (on les a mises en haut c'est plus facile)
// ----------------------------------------------------------
var lireProduits = donnees.lireProduits;   // T-24 : lecture deplacee dans lib/donnees.js
var getProduit = donnees.getProduit;

function ecrireProduits(p) {
  donnees.ecrireJson(config.fichier('produits.json'), p);   // A7 : ecriture atomique
}

function lireCommandes() {
  var contenu = fs.readFileSync(config.fichier('commandes.json'), 'utf8');
  return JSON.parse(contenu);
}

// B7 : numero d'une nouvelle commande = plus grand numero existant + 1.
// (nombre de commandes + 1 redonnait un numero existant apres une suppression)
function prochainNumero(cmds) {
  var max = 0;
  for (var i = 0; i < cmds.length; i++) {
    if (Number(cmds[i].id) > max) { max = Number(cmds[i].id); }
  }
  return max + 1;
}

function ecrireCommandes(c) {
  donnees.ecrireJson(config.fichier('commandes.json'), c);  // A7 : ecriture atomique
}

// A6 : sessions d'administration, en memoire (perdues au redemarrage du serveur)
// jeton de session (cookie) -> { csrf : jeton anti-CSRF des formulaires, expire : date limite }
var sessions_admin = Object.create(null);

// C10 : une session expire apres 30 min sans activite (reglable pour les tests)
var DUREE_SESSION_ADMIN_MS = Number(process.env.RETROSHOP_DUREE_SESSION_ADMIN_MS) || 30 * 60 * 1000;

function ouvrirSessionAdmin() {
  var maintenant = Date.now();
  for (var jeton in sessions_admin) {          // C10 : purge des sessions expirees
    if (sessions_admin[jeton].expire < maintenant) { delete sessions_admin[jeton]; }
  }
  var nouveau = crypto.randomBytes(32).toString('hex');
  sessions_admin[nouveau] = { csrf: crypto.randomBytes(32).toString('hex'), expire: maintenant + DUREE_SESSION_ADMIN_MS };
  return nouveau;
}

function sessionAdmin(req) {
  var c = lireCookies(req);
  var s = c.admin ? sessions_admin[c.admin] : null;
  if (!s) { return null; }
  if (s.expire < Date.now()) {                 // C10 : session expiree
    delete sessions_admin[c.admin];
    return null;
  }
  s.expire = Date.now() + DUREE_SESSION_ADMIN_MS;   // chaque requete prolonge la session
  return { jeton: c.admin, csrf: s.csrf };
}

function formulaireAdmin() {
  return '<FORM ACTION="/?page=admin" METHOD=POST><LABEL FOR="admin-pass">Mot de passe : </LABEL><INPUT TYPE=password NAME=pass ID="admin-pass" SIZE=10 AUTOCOMPLETE="current-password"> <INPUT TYPE=submit VALUE="OK"></FORM>\n';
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

// B2 : raisons de refuser une commande (liste vide si elle est valide).
// Les messages sont des textes fixes : aucune donnee du client n'y est recopiee.
function champVide(valeur) {
  return String(valeur == null ? '' : valeur).trim() == '';
}

function verifierCommande(f, panier, produits) {
  var erreurs = [];
  if (panier.length == 0) { erreurs.push('Votre panier est vide.'); }
  if (champVide(f.nom)) { erreurs.push('Le nom est obligatoire.'); }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(f.email || '').trim())) { erreurs.push('L\'adresse email est invalide.'); }
  if (champVide(f.adresse)) { erreurs.push('L\'adresse est obligatoire.'); }
  if (!/^\d{5}$/.test(String(f.cp || '').trim())) { erreurs.push('Le code postal doit faire 5 chiffres.'); }
  if (champVide(f.ville)) { erreurs.push('La ville est obligatoire.'); }
  for (var i = 0; i < panier.length; i++) {
    for (var j = 0; j < produits.length; j++) {
      if (produits[j].id == panier[i].id) {
        var dispo = Number(produits[j].stock);   // stock en texte (saisi dans l'admin) : NaN, donc refuse
        if (!(panier[i].qte <= dispo)) {
          erreurs.push('Stock insuffisant pour ' + produits[j].nom + ' : ' + (dispo > 0 ? dispo : 0) + ' disponible(s).');
        }
      }
    }
  }
  return erreurs;
}

// B2 : formulaire de commande, vide ou pre-rempli avec les valeurs deja saisies
// (apres un refus). Toute valeur est echappee : elle vient du client (A4).
var CHAMPS_COMMANDE = [
  ['nom', 'Nom', 30, 'name'],
  ['email', 'Email', 30, 'email'],
  ['adresse', 'Adresse', 30, 'street-address'],
  ['cp', 'Code postal', 6, 'postal-code'],
  ['ville', 'Ville', 20, 'address-level2']
];

function formulaireCommande(f) {
  var h = '<FORM ACTION="/?page=valider" METHOD=POST onSubmit="return verif(this)">\n<TABLE CELLPADDING=3>';
  for (var i = 0; i < CHAMPS_COMMANDE.length; i++) {
    var c = CHAMPS_COMMANDE[i];
    h = h + '<TR><TD><LABEL FOR="commande-' + c[0] + '">' + c[1] + ' :</LABEL></TD><TD><INPUT TYPE=text NAME=' + c[0] + ' ID="commande-' + c[0] + '" SIZE=' + c[2] + ' AUTOCOMPLETE="' + c[3] + '" VALUE="' + echapper(f[c[0]]) + '"></TD></TR>\n';
  }
  return h + '<TR><TD COLSPAN=2 ALIGN=center><INPUT TYPE=submit VALUE="Valider la commande"></TD></TR></TABLE></FORM>\n';
}

// B2 : stock saisi dans l'admin : entier >= 0, sinon null (refuse)
function stockValide(texte) {
  var t = String(texte == null ? '' : texte).trim();
  return /^\d+$/.test(t) ? Number(t) : null;
}

function panierEnCookie(panier) {
  var s = '';
  for (var i = 0; i < panier.length; i++) {
    if (i > 0) { s = s + '|'; }
    s = s + panier[i].id + ':' + panier[i].qte + ':' + panier[i].prix;
  }
  return 'panier=' + escape(s) + '; path=/';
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
      erreurs.erreurInterne(res);
    }
  }
});

function traiter(req, res) {
  // C3 : URL (standard WHATWG) remplace url.parse(), deprecie. Les parametres sont
  // toujours lus par querystring, pour garder exactement le meme comportement.
  var u;
  try {
    u = new URL(req.url, 'http://localhost');
  } catch (e) {                    // adresse mal formee (ex. //[) : url.parse l'acceptait
    erreurs.introuvable(res);
    return;
  }
  var pathname = u.pathname;
  var q = querystring.parse(u.search.substring(1));

  console.log(new Date() + ' ' + req.method + ' ' + req.url);

  // ---- fichiers statiques (css, js, images...) ----
  if (pathname != '/' && pathname != '/index.html' && servirFichier(res, pathname)) {
    return;
  }

  var page = q.page || 'accueil';

  // B6 : +1 par page vue, pas pour les fichiers (css, images...), les envois de
  // formulaires ni les liens qui ne font que rediriger
  if ((pathname == '/' || pathname == '/index.html') && req.method == 'GET' && page != 'ajout' && page != 'suppr' && page != 'code') {
    compteur.compterVisite();
  }

  // =================== PAGES DU SITE =======================
  if (pathname == '/' || pathname == '/index.html') {
    if (Object.prototype.hasOwnProperty.call(PAGES, page)) {
      PAGES[page](req, res, q);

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
          h = h + '<TR><TD><FONT SIZE=2>' + p.nom + '</FONT></TD><TD><FONT SIZE=2>' + montant(panier[i].prix) + '</FONT></TD><TD><FONT SIZE=2>' + panier[i].qte + '</FONT></TD><TD><FONT SIZE=2>' + montant(sous) + '</FONT></TD><TD><A HREF="/?page=suppr&id=' + panier[i].id + '" onClick="return confirm(\'Etes vous sur ??\')"><FONT SIZE=1>supprimer</FONT></A></TD></TR>\n';
        }
        h = h + '</TABLE><BR>\n';
        var code = codePromo(req);
        var t = calculerTotaux(panier, remiseDuClient(req));
        h = h + '<FONT SIZE=2>Sous-total : ' + montant(t.sousTotal) + ' &euro;<BR>Remise : ' + t.remise + ' %' + (code != '' ? ' (code ' + code + ')' : '') + '<BR>Frais de port : ' + montant(t.port) + ' &euro;<BR></FONT><FONT COLOR=#00FF00 SIZE=3><B>TOTAL A PAYER : ' + montant(t.apayer) + ' &euro;</B></FONT><BR><BR>\n';
        h = h + '<FORM ACTION="/" METHOD=GET><INPUT TYPE=hidden NAME=page VALUE=code><LABEL FOR="code-promo">Code promo : </LABEL><INPUT TYPE=text NAME=code ID="code-promo" SIZE=10> <INPUT TYPE=submit VALUE="OK"></FORM><BR>\n';
        h = h + '<A HREF="/?page=commande" CLASS="bouton">Passer la commande</A>\n';   // T-26 : bouton CSS (était un GIF)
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
      h = h + '<FONT SIZE=2>Remplissez le formulaire ci-dessous pour valider votre commande.</FONT><BR><BR>\n';
      h = h + formulaireCommande({});
      h = h + bas();
      envoyer(res, h);

    // ================= VALIDATION COMMANDE ===================
    } else if (page == 'valider') {
      recevoirFormulaire(req, res, function (f) {   // A7 : erreurs -> page 500
        var panier = lirePanier(req);
        var c = lireCookies(req);
        var cmds = lireCommandes();
        var produits = lireProduits();

        // B2 : la commande est verifiee AVANT tout enregistrement ; si elle est
        // refusee, rien n'est ecrit et le panier est conserve
        var erreurs = verifierCommande(f, panier, produits);
        if (erreurs.length > 0) {
          var h = haut('Commander');
          h = h + '<FONT SIZE=2 COLOR=#FF0000><B>La commande n\'a pas ete enregistree :</B></FONT><UL>\n';
          for (var e = 0; e < erreurs.length; e++) {
            h = h + '<LI><FONT SIZE=2>' + erreurs[e] + '</FONT></LI>\n';
          }
          h = h + '</UL>\n' + formulaireCommande(f) + '<A HREF="/?page=panier">Voir le panier</A>\n';
          h = h + bas();
          envoyer(res, h, null, 400);   // B2 : requete refusee
          return;
        }

        for (var i = 0; i < panier.length; i++) {
          for (var j = 0; j < produits.length; j++) {
            if (produits[j].id == panier[i].id) {
              produits[j].stock = produits[j].stock - panier[i].qte;
            }
          }
        }
        var apayer = calculerTotaux(panier, remiseDuClient(req)).apayer;
        var d = new Date();
        var cmd = {
          id: prochainNumero(cmds),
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
        // A7 : la commande est enregistree AVANT le stock. Si son ecriture echoue,
        // le stock n'est pas touche (avant : stock decremente, commande perdue).
        ecrireCommandes(cmds);
        ecrireProduits(produits);
        // TODO envoyer un mail de confirmation (marche pas sur le serveur de l'ecole)
        var h = haut('Commande enregistree');
        h = h + '<FONT SIZE=3 COLOR=#00FF00><B>Merci ' + echapper(f.nom) + ' !</B></FONT><BR><BR>\n';
        h = h + '<FONT SIZE=2>Votre commande n&deg;' + cmd.id + ' du ' + cmd.date + ' a bien ete enregistree.<BR>Montant : <B>' + montant(apayer) + ' &euro;</B><BR>Nous preparons votre colis : livraison sous 48 h.</FONT><BR>\n';
        h = h + bas();
        envoyer(res, h, { 'Set-Cookie': ['panier=; path=/', 'code=; path=/; Max-Age=0'] });
      });

    // ===================== RECHERCHE =========================
    // ================== MENTIONS LEGALES =====================
    } else if (page == 'mentions') {
      var h = haut('Mentions legales');
      h = h + '<FONT SIZE=2>MEGASHOP 2000 - SARL au capital de 7 622 euros - RCS Lille B 123 456 789.<BR>Directeur de la publication : Jean-Michel D.<BR>Hebergeur : le PC du salon.<BR>Les prix sont indiques TTC (TVA a ' + prix.TVA + ' %). Les photos ne sont pas contractuelles.<BR>Conformement a la loi Informatique et Libertes, vous disposez d\'un droit d\'acces a vos donnees (declaration CNIL en cours).</FONT>\n';
      h = h + bas();
      envoyer(res, h);

    // ======================= ADMIN ===========================
    // A6 : le mot de passe est envoye en POST (plus dans l'URL), la connexion
    // ouvre une session (cookie HttpOnly, SameSite=Strict) et chaque action
    // se fait en POST avec le jeton anti-CSRF de la session.
    } else if (page == 'admin') {
      var session = sessionAdmin(req);
      if (req.method == 'POST') {
        recevoirFormulaire(req, res, function (f) {   // A7 : erreurs -> page 500
          if (f.pass != null) {
            if (f.pass == ADMIN_PASS) {
              var jeton = ouvrirSessionAdmin();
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
            // B2 : un stock negatif, decimal ou en texte est refuse (stock inchange)
            var nouveau = stockValide(f.val);
            if (nouveau == null) {
              rediriger(res, '/?page=admin&erreur=stock');
              return;
            }
            var produits = lireProduits();
            for (var i = 0; i < produits.length; i++) {
              if (produits[i].id == f.id) { produits[i].stock = nouveau; }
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
          if (q.erreur == 'stock') {
            h = h + '<FONT SIZE=2 COLOR=#FF0000><B>Stock invalide : saisissez un nombre entier positif ou nul. Le stock n\'a pas ete modifie.</B></FONT><BR><BR>\n';
          }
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
            h = h + '<TR><TD><FONT SIZE=1>' + produits[i].nom + '</FONT></TD><TD><FONT SIZE=1>' + echapper(produits[i].stock) + '</FONT></TD><TD><FORM ACTION="/?page=admin" METHOD=POST>' + csrf + '<INPUT TYPE=hidden NAME=action VALUE=stock><INPUT TYPE=hidden NAME=id VALUE=' + produits[i].id + '><INPUT TYPE=text NAME=val SIZE=3 ARIA-LABEL="Nouveau stock de ' + echapper(produits[i].nom) + '"><INPUT TYPE=submit VALUE="ok"></FORM></TD></TR>\n';
          }
          h = h + '</TABLE><BR>\n';
          var contacts = donnees.lireContacts();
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
      erreurs.introuvable(res);     // B10 : page inconnue
    }
  } else {
    erreurs.introuvable(res);       // B10 : fichier inconnu
  }
}

server.listen(PORT);
console.log('MEGASHOP 2000 demarre sur le port ' + PORT);
