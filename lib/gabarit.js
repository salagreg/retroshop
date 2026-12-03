'use strict';
// Gabarit commun à toutes les pages : haut (menu) et bas de page (extrait de server.js en T-24).
// Le HTML d'origine est conservé tel quel ; sa modernisation est l'objet de T-26 et T-27.
const compteur = require('./compteur');
// B11 : le bandeau affiche le seuil réellement appliqué par le calcul (il annonçait 40 €)
const { SEUIL_GRATUIT } = require('./prix');

// ----------------------------------------------------------
//  HTML : le haut de page
// ----------------------------------------------------------
function haut(titre) {
  let h = '';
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
  h = h + '<TR><TD COLSPAN=3><IMG SRC="/img/banniere.jpg" WIDTH=780 HEIGHT=88 BORDER=0 ALT="MEGASHOP 2000"></TD></TR>\n';
  h = h + '<TR><TD COLSPAN=3 BGCOLOR=#FF0000 ALIGN=center><MARQUEE BEHAVIOR=scroll SCROLLAMOUNT=4 WIDTH=770><FONT FACE="Arial" SIZE=2 COLOR=#FFFF00><B>*** PROMO NOEL : -10% avec le code NOEL10 *** Livraison GRATUITE a partir de ' + SEUIL_GRATUIT + ' euros d\'achat *** Paiement par cheque accepte *** Nouveaux produits toutes les semaines ***</B></FONT></MARQUEE></TD></TR>\n';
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
  let h = '';
  h = h + '</TD></TR></TABLE></TD>\n';
  // ---- colonne de droite ----
  h = h + '<TD WIDTH=170 VALIGN=top BGCOLOR=#000066 ALIGN=center><BR>\n';
  h = h + '<TABLE BORDER=3 BORDERCOLOR=#FFFF00 CELLPADDING=4 BGCOLOR=#FF0000 WIDTH=150><TR><TD ALIGN=center><FONT COLOR=#FFFFFF SIZE=2><B>PROMO DU JOUR</B></FONT><BR><IMG SRC="/img/new.gif" WIDTH=32 HEIGHT=16><BR><FONT COLOR=#FFFF00 SIZE=2>Modem 56K externe<BR>a saisir !!!</FONT><BR><A HREF="/?page=produit&id=8"><FONT SIZE=1>cliquez ici</FONT></A></TD></TR></TABLE><BR>\n';
  h = h + '<FONT SIZE=2 COLOR=#00FF00>Vous etes le visiteur n&deg;<BR><B>' + compteur.valeur() + '</B></FONT><BR><BR>\n';
  h = h + '<SCRIPT LANGUAGE="JavaScript">document.write("<FONT SIZE=1>Nous sommes le " + dateDuJour() + "</FONT>");</SCRIPT><BR><BR>\n';
  h = h + '<A HREF="#" onClick="this.style.behavior=\'url(#default#homepage)\';this.setHomePage(\'http://www.megashop2000.fr\');return false;"><FONT SIZE=1>Definir comme page d\'accueil</FONT></A><BR>\n';
  h = h + '<A HREF="javascript:favoris()"><FONT SIZE=1>Ajouter aux favoris</FONT></A><BR><BR>\n';
  h = h + '<IMG SRC="/img/ie.gif" WIDTH=88 HEIGHT=31><BR><IMG SRC="/img/res800.gif" WIDTH=88 HEIGHT=31><BR><IMG SRC="/img/notepad.gif" WIDTH=88 HEIGHT=31><BR>\n';
  h = h + '</TD></TR>\n';
  h = h + '<TR><TD COLSPAN=3 BGCOLOR=#000066 ALIGN=center><FONT SIZE=1 COLOR=#999999>(c) 1999-2004 MEGASHOP 2000 - Tous droits reserves - Site optimise pour Internet Explorer 6 en 800x600 - <A HREF="/?page=mentions">Mentions legales</A> - <A HREF="/?page=admin">.</A></FONT></TD></TR>\n';
  h = h + '</TABLE>\n</CENTER>\n</BODY>\n</HTML>\n';
  return h;
}

module.exports = { haut, bas };
