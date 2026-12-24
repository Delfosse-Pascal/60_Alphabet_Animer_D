/* Phosphorama — la visionneuse d'une image : grande vue, mesures, couleurs, voisines, et le vectorscope (vectorscope.js). Chargée à la première ouverture. */
(function () {
"use strict";
var D = document, S = window.SITE, E = window.EFFETS, V = E && E.visionneuse, esc = S && S.esc;
if (!S || !V) return;
var d = null, scope = null, ouverte = false; // ouverte : le vectorscope reste déplié d'une image à l'autre
function $(s) { return d.querySelector(s); }
function nb(n) { return n.toLocaleString("fr-FR"); }
function vignette(l, mot) { return '<li><a class="vi-vignette" data-voir data-i="' + l.i + '" href="' + esc(S.lien(l)) + '" aria-label="' + esc(l.titre) + '"><span class="' + S.ALPH[l.a].fond + '"><img src="' + esc(S.src(l)) + '" alt="" loading="lazy" decoding="async"></span>' + (mot ? "<small>" + esc(mot) + "</small>" : "") + "</a></li>"; }
function construire() {
  d = S.dialogue("visionneuse", "vi-titre", '<div class="vi-boite">' + S.FERMER +
    '<div class="vi-haut"><div class="vi-scene"></div><div class="vi-texte"><p class="sur-titre"></p><h2 id="vi-titre" class="vi-titre" tabindex="-1"></h2><p class="intro vi-phrase"></p><dl class="vi-mesures"></dl>' +
    '<ul class="vi-couleurs" aria-label="Ses trois couleurs principales"></ul><div class="actions vi-actions"></div></div></div>' +
    '<div class="vi-vecteur" hidden></div><nav class="vi-voisins" aria-label="Images voisines"><button type="button" class="bouton" data-pas="-1"></button><button type="button" class="bouton" data-pas="1"></button></nav>' +
    '<div class="vi-bas"><section aria-labelledby="vi-t1"><h3 id="vi-t1">Celles qui lui ressemblent</h3><ul class="vi-liste vi-cousines"></ul></section><section aria-labelledby="vi-t2"><h3 id="vi-t2"></h3><ul class="vi-liste vi-memes"></ul></section></div></div>');
  d.addEventListener("click", function (e) {
    var b = e.target.closest("[data-pas], .vi-monter"); if (!b) return;
    if (b.hasAttribute("data-pas")) return V.voisin(+b.getAttribute("data-pas"));
    ouverte = !ouverte; brancher(); if (ouverte) $(".vi-vecteur").scrollIntoView({ block: "nearest", behavior: S.reduit() ? "instant" : "smooth" });
  });
  d.addEventListener("keydown", function (e) {
    if (!/^Arrow(Left|Right)$/.test(e.key) || e.ctrlKey || e.altKey || e.metaKey || e.target.closest("[role=slider], input, select, .vi-vecteur")) return;
    e.preventDefault(); V.voisin(e.key === "ArrowRight" ? 1 : -1);
  });
  d.addEventListener("ferme", function () { V.ouvert = false; demonter(); E.etat.vedette = null; E.majCouleurs(); if (E.mur.suivre) E.mur.suivre(V.i); });
}
function demonter() { if (scope) { scope.detruire(); scope = null; } }
function brancher() {
  var z = $(".vi-vecteur"), b = $(".vi-monter"), l = S.lettre(V.i), oui = ouverte; demonter(); z.hidden = !oui; b.setAttribute("aria-expanded", String(oui)); b.textContent = oui ? "▾ Replier le vectorscope" : "∿ Passer au vectorscope";
  if (!oui) return;
  if (E.vectorscope) scope = E.vectorscope.monter(z, l); else z.textContent = "Le vectorscope n’est pas disponible : _site/vectorscope.js est introuvable.";
}
V.montrer = function (l, depuis) {
  if (!d) construire();
  var a = S.ALPH[l.a], im = new Image(), n = Math.min(l.w < 60 ? 4 : 3, 340 / l.w, 320 / l.h), av = voisine(l, -1), ap = voisine(l, 1), theme = S.themeProche(l.c1), memes = S.memes(l);
  V.i = l.i; V.ouvert = true; d.style.setProperty("--c1", l.c1); d.style.setProperty("--c2", l.c2);
  $(".vi-scene").className = "vi-scene " + a.fond; $(".vi-scene").replaceChildren(im); im.src = S.src(l); im.alt = l.titre; im.width = Math.round(l.w * n); im.height = Math.round(l.h * n); im.classList.toggle("vi-pixels", n > 2.2);
  $(".sur-titre").textContent = "Alphabet " + a.num + " ·\xa0image " + (l.p + 1) + " sur " + a.nb; $(".vi-titre").textContent = l.titre; $(".vi-phrase").textContent = E.decrire(l);
  $(".vi-mesures").innerHTML = [["Vues", l.n], ["Cadence", S.cadence(l)], ["Boucle", l.ms ? S.duree(l.ms / 1000) : "aucune"], ["Taille", l.w + " × " + l.h + " px"], ["Poids", l.o < 1024 ? nb(l.o) + " octets" : (l.o / 1024).toFixed(1).replace(".", ",") + " Ko"], ["Fichier", l.rel.split("/").slice(1).join("/")]].map(function (x) { return "<div><dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd></div>"; }).join("");
  $(".vi-couleurs").innerHTML = [l.c1, l.c2, l.c3].map(function (c) { return '<li><button type="button" class="mini" data-copier="' + c + '"><i style="background:' + c + '" aria-hidden="true"></i>' + c + "</button></li>"; }).join("");
  $(".vi-actions").innerHTML = '<button type="button" class="bouton bouton-plein vi-monter" aria-expanded="false"></button><a class="bouton" href="' + S.R + "pages/bande.html#a=" + a.num + '">✎ Perforer un message</a><button type="button" class="bouton" data-adopter="' + theme + '">◐ En faire mon thème</button><a class="bouton" target="_blank" rel="noopener" href="' + esc(S.src(l)) + '">Image d’origine</a>';
  var b = d.querySelectorAll(".vi-voisins button"); b[0].textContent = "← " + av.titre; b[1].textContent = ap.titre + " →";
  $(".vi-cousines").innerHTML = S.cousins(l.i, 6).map(function (k) { var c = S.lettre(k); return vignette(c, c.t); }).join("");
  $("#vi-t2").textContent = memes.length ? cite(l.car) + " ailleurs dans la collection (" + memes.length + ")" : ""; $(".vi-memes").innerHTML = memes.map(function (k) { var c = S.lettre(k); return vignette(c, S.ALPH[c.a].num); }).join(""); $(".vi-memes").parentNode.hidden = !memes.length;
  brancher(); E.etat.vedette = l; E.majCouleurs();
  if (!d.open) { S.ouvrirDlg(d, depuis); $(".vi-titre").focus({ preventScroll: true }); } else if (!d.contains(D.activeElement)) $(".vi-titre").focus({ preventScroll: true });
  d.scrollTop = 0;
};
function cite(t) { return "«\xa0" + t + "\xa0»"; }
V.voisin = function (n) { V.montrer(voisine(S.lettre(V.i), n)); };
var suite = null; // toute la collection dans l'ordre des pages : A à Z, chiffres, autres signes
function voisine(l, n) {
  if (!suite) { suite = []; for (var i = 0; i < S.N; i++) { var x = S.lettre(i); suite[S.ALPH[x.a].debut + x.p] = i; } }
  return S.lettre(suite[(S.ALPH[l.a].debut + l.p + n + S.N) % S.N]);
}
})();
