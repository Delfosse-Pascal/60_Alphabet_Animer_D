/* Phosphorama — la vitrine de l'accueil : l'enseigne écrit un mot avec les vraies images animées ; un tube après l'autre change de chaîne, la lettre reste la même.
   Sans ce fichier, l'enseigne et les deux rangées sont déjà dans la page.   EFFETS.vitrine : {mot, ecrire(texte), zapper()} */
(function () {
"use strict";
var D = document, S = window.SITE, E = window.EFFETS = window.EFFETS || {}, zone = D.querySelector(".vt-mot"), champ = D.getElementById("vt-champ"); if (!S || !zone || !S.lettre(0)) return;
var DEPART = zone.getAttribute("data-mot"), grandes = {}, toutes = {}, tour = 0, visible = true, api = E.vitrine = { mot: DEPART };
for (var i = 0; i < S.N; i++) { var l = S.lettre(i), c = S.sansAccent(l.car).toUpperCase(); (toutes[c] = toutes[c] || []).push(i); if (l.ips && l.ips < 25 && Math.max(l.w, l.h) >= 130) (grandes[c] = grandes[c] || []).push(i); } // nettes en grand, sans clignotement rapide
function tirer(c, sauf) { var p = (grandes[c] || toutes[c]).filter(function (i) { return sauf.indexOf(i) < 0; }); if (!p.length) p = toutes[c]; return p[Math.floor(Math.random() * p.length)]; }
function montrees() { return [].map.call(zone.querySelectorAll(".vt-tube"), function (t) { return +t.getAttribute("data-i"); }); }
function habiller(t, l) { t.className = "vt-tube " + S.ALPH[l.a].fond; t.style.setProperty("--c1", l.c1); t.style.setProperty("--c2", l.c2); t.setAttribute("data-i", l.i); t.href = S.lien(l); t.setAttribute("aria-label", l.titre); }
function poser(t, i, zap) { // l'image est chargée avant d'être montrée : jamais de tube vide
  var l = S.lettre(i), im = new Image(); im.alt = ""; im.onload = function () { if (!t.isConnected) return; t.textContent = ""; t.appendChild(im); habiller(t, l); if (zap) { void t.offsetWidth; t.classList.add("zappe"); } if (E.images && E.images.figees) E.images.copier(im); }; im.src = S.src(l);
}
api.ecrire = function (texte) {
  var t = S.sansAccent(String(texte)).toUpperCase().split("").map(function (c) { return toutes[c] ? c : " "; }).join("").replace(/ +/g, " ").trim().slice(0, 16) || DEPART, pris = []; if (t === api.mot) return t; api.mot = t;
  zone.style.setProperty("--n", Math.max(5, Math.min(10, Math.max.apply(0, t.split(" ").map(function (m) { return m.length; }))))); zone.textContent = "";
  t.split(" ").forEach(function (m) { var s = D.createElement("span"); s.className = "vt-m"; m.split("").forEach(function (c) { var b = D.createElement("span"), a = D.createElement("a"), n = D.createElement("b"), i = tirer(c, pris); pris.push(i); b.className = "vt-lettre"; a.tabIndex = -1; a.setAttribute("data-voir", ""); habiller(a, S.lettre(i)); n.textContent = c; b.appendChild(a); b.appendChild(n); s.appendChild(b); poser(a, i, true); }); zone.appendChild(s); });
  return t;
};
api.zapper = function () { var l = zone.querySelectorAll(".vt-tube"), t = l[tour++ * 3 % l.length]; if (l.length % 3 === 0) t = l[tour % l.length]; poser(t, tirer(t.nextElementSibling.textContent, montrees()), true); };
if (champ) { var attente = 0; champ.addEventListener("input", function () { clearTimeout(attente); attente = setTimeout(function () { api.ecrire(champ.value); }, 220); }); }
new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(zone);
setInterval(function () { if (visible && !D.hidden && !S.reduit() && !(E.images && E.images.figees) && !zone.matches(":hover") && !D.documentElement.classList.contains("veille")) api.zapper(); }, 1100);
})();
