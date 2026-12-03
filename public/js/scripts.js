// MEGASHOP 2000 - scripts (chargés en « defer »)
// T-26 (C6) : retirés le préchargement des images du menu (Dreamweaver), le texte défilant
// de la barre d'état, les favoris IE, le blocage du clic droit et le correctif Netscape 4.

// ---- date du jour (étiquette de l'offre du jour) ----
function dateDuJour() {
  var d = new Date();
  var jours = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  return jours[d.getDay()] + ' ' + d.getDate() + ' ' + mois[d.getMonth()] + ' ' + d.getFullYear();  // B3 : getFullYear, pas getYear
}

// ---- nombre d'articles du panier, lu dans le cookie « id:qte:prix|... » ----
function articlesDuPanier(cookie) {
  var m = /(?:^|;\s*)panier=([^;]*)/.exec(cookie || '');
  if (!m) return 0;
  return decodeURIComponent(m[1]).split('|').reduce(function (total, ligne) {
    var qte = parseInt(ligne.split(':')[1], 10);
    return total + (qte > 0 ? qte : 0);
  }, 0);
}

// ---- temps restant avant minuit (fin de l'offre du jour), « hh:mm:ss » ----
function avantMinuit(maintenant) {
  var minuit = new Date(maintenant);
  minuit.setHours(24, 0, 0, 0);
  var s = Math.floor((minuit - maintenant) / 1000);
  var deux = function (n) { return String(n).padStart(2, '0'); };
  return deux(Math.floor(s / 3600)) + ':' + deux(Math.floor(s / 60) % 60) + ':' + deux(s % 60);
}

if (typeof document !== 'undefined' && document.getElementById) {
  var zoneDate = document.getElementById('date-du-jour');
  if (zoneDate) zoneDate.textContent = 'du ' + dateDuJour();

  var pastille = document.getElementById('nb-articles');
  var nb = articlesDuPanier(document.cookie);
  if (pastille && nb > 0) {
    pastille.textContent = nb;
    pastille.hidden = false;
    pastille.parentNode.setAttribute('aria-label', 'Panier, ' + nb + ' article' + (nb > 1 ? 's' : ''));
  }

  var minuteur = document.getElementById('minuteur');
  if (minuteur) {
    var majMinuteur = function () { minuteur.textContent = avantMinuit(new Date()); };
    majMinuteur();
    setInterval(majMinuteur, 1000);
  }
}

// ---- vérification du formulaire de commande (le serveur vérifie aussi, B2) ----
function verif(f) {
  if (f.nom.value == '') {
    alert('Vous devez remplir le champ NOM !!!');
    f.nom.focus();
    return false;
  }
  if (f.email.value.indexOf('@') == -1) {
    alert('Adresse email invalide !!!');
    f.email.focus();
    return false;
  }
  if (f.adresse.value == '') {
    alert('Vous devez remplir le champ ADRESSE !!!');
    return false;
  }
  if (f.cp.value.length != 5) {
    alert('Code postal invalide !!!');
    return false;
  }
  return true;
}
