/* Phosphorama : spectre vivant, salle d'écoute, mur, lettre du jour, visionneuse, spectacle, allumage, veille, garde-fou. Les modules signature ont leur fichier : regie, vectorscope, bande. */
(function () {
"use strict";
var D = document, H = D.documentElement, S = window.SITE;
if (!S || H.hasAttribute("data-lecteur")) return;
var MOD = window.MODULES || {}, CAP = window.CAPACITES || {}, ALPH = S.ALPH, REM = window.REMARQUABLES || [], PAGE = H.getAttribute("data-page") || "";
var E = window.EFFETS = window.EFFETS || {}, esc = S.esc, reduit = S.reduit;
function $(id) { return D.getElementById(id); }
function nb(n) { return n.toLocaleString("fr-FR"); }
function cite(t) { return "«\xa0" + t + "\xa0»"; }
function pluriel(n, mot) { return nb(n) + "\xa0" + mot + (n > 1 ? "s" : ""); }
function remarquable() { return S.lettre(REM[Math.floor(Math.random() * REM.length)]); }

/* État partagé avec le moteur de lumière */
var etat = E.etat = { lettre: null, vedette: null, joue: null, bandes: new Float32Array(16), niveau: 0, veille: 0 };
etat.courant = function () { return etat.joue || etat.vedette || etat.lettre; };
etat.couleurs = function () {
  var s = etat.courant(), cs = H.style, g = ["--g1", "--g2", "--g3"].map(function (n) { return cs.getPropertyValue(n).trim() || "#39ff6a"; });
  if (s && (S.lire("cameleon") === "1" || etat.joue)) return [s.c1, s.c2, s.c3];
  return s ? [g[0], g[1], s.c1] : g; // la palette garde la main ; l'image regardée teinte une couleur sur trois
};
var dernierC = "";
function majCouleurs() { var c = etat.couleurs(), k = c.join(); if (k !== dernierC) { dernierC = k; c.forEach(function (v, j) { H.style.setProperty("--c" + (j + 1), v); }); } }
D.addEventListener("ambiance", majCouleurs); E.majCouleurs = majCouleurs;

/* Spectre vivant : la seule boucle d'image de la lecture */
var spectre = E.spectre = { bandes: etat.bandes, audio: null, son: null, sp: null, trame: -1, images: 0 }, bouclage = 0;
function suivre(audio, s) {
  var neuf = spectre.son !== s; spectre.audio = audio; spectre.son = s; // avant S.spectre, qui répond tout de suite si le paquet est déjà là
  if (neuf) { spectre.sp = null; etat.bandes.fill(0); S.spectre(s, function (sp) { if (spectre.son === s) spectre.sp = sp; }); }
  etat.joue = s; majCouleurs(); media(s);
  if (!bouclage) bouclage = requestAnimationFrame(boucleSpectre);
}
/* Platine d'une autre fenêtre : ses bandes sont recalculées ici */
var distant = null;
function lireDistant() {
  var v = null; try { v = JSON.parse(S.lire("piste") || "null"); } catch (e) { v = null; }
  var s = v && S.lire("lecture") === "1" ? S.musique(v.sp) : null;
  if (!s || v.n !== s.nom) { distant = null; return; } // le lecteur d'un autre site
  distant = { s: s, t: +v.t || 0, at: +v.at || Date.now(), sp: distant && distant.s === s ? distant.sp : null };
  S.spectre(s, function (sp) { if (distant && distant.s === s) distant.sp = sp; });
  if (!bouclage) bouclage = requestAnimationFrame(boucleSpectre);
}
addEventListener("storage", function (e) { if (e.key === "piste" || e.key === "lecture") lireDistant();
  if (e.key === "musique-ici" || e.key === "lecture" && e.newValue === "1") D.querySelectorAll(".piste audio").forEach(function (a) { a.pause(); }); // une seule musique à la fois, toutes fenêtres confondues
});
E.distant = function () { return distant && { id: distant.s.id, pret: !!distant.sp }; };
var posees = {};
function poser(n, v) { v = v.toFixed(2); if (posees[n] !== v) { posees[n] = v; H.style.setProperty(n, v); } } // chaque écriture recalcule tous les styles
function boucleSpectre() {
  bouclage = 0;
  var a = spectre.audio, s = spectre.son, sp = null, t = 0;
  if (a && !a.paused && !a.ended) { sp = spectre.sp; t = a.currentTime; }
  else if (distant) { s = distant.s; sp = distant.sp; t = distant.t + (Date.now() - distant.at) / 1000; }
  else {
    etat.niveau = 0; etat.bandes.fill(0); poser("--niveau", 0);
    if (etat.joue) { etat.joue = null; majCouleurs(); }
    return;
  }
  if (etat.joue !== s) { etat.joue = s; majCouleurs(); }
  if (sp) {
    spectre.trame = S.bandesA(sp, t, etat.bandes);
    var b = etat.bandes, niv = 0; for (var j = 0; j < 16; j++) niv += b[j];
    etat.niveau = niv / 16; spectre.images++;
    poser("--niveau", reduit() ? 0 : etat.niveau);
    if (!reduit()) { var dq = spectre.images % 3 === 0 && D.querySelector(".piste.joue .disque canvas"); if (dq) S.oeil(dq, s, b); }
  }
  if (!bouclage) bouclage = requestAnimationFrame(boucleSpectre);
}
function media(s) { if (navigator.mediaSession && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: s.nom, artist: "Phosphorama", album: "La salle d’écoute" }); }
if (navigator.mediaSession) [["play", function () { if (spectre.audio) spectre.audio.play(); }], ["pause", function () { if (spectre.audio) spectre.audio.pause(); }]].forEach(function (x) { try { navigator.mediaSession.setActionHandler(x[0], x[1]); } catch (e) { /* touche inconnue du navigateur */ } });

/* Salle d'écoute : chaque disque est un œil magique, ses seize secteurs sont les seize bandes */
function regler(o, t, d) { // valeurs lues par les lecteurs d'écran : une fois par seconde au plus
  o.style.setProperty("--prog", d ? Math.min(1, t / d).toFixed(4) : 0); var v = t.toFixed(0); if (o._v === v) return; o._v = v;
  o.setAttribute("aria-valuemax", d.toFixed(0)); o.setAttribute("aria-valuenow", v); o.setAttribute("aria-valuetext", S.mmss(t) + " sur " + S.mmss(d)); if (o._t) o._t.textContent = S.mmss(t) + " / " + S.mmss(d);
}
function reglette(o, duree, place, vers) { // clic et clavier ; vers(secondes, lire)
  o.addEventListener("click", function (e) { var r = o.getBoundingClientRect(); vers(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * duree(), true); });
  o.addEventListener("keydown", function (e) {
    var d = duree(), pas = d > 100 ? 5 : d / 20, n = { ArrowRight: pas, ArrowUp: pas, ArrowLeft: -pas, ArrowDown: -pas, PageUp: d / 10, PageDown: -d / 10, Home: -1e9, End: 1e9 }[e.key];
    if (!n || e.ctrlKey || e.altKey || e.metaKey) return; e.preventDefault(); e.stopPropagation(); vers(Math.max(0, Math.min(d * 0.995, place() + n)), false);
  });
}
function houle(o, v) { // l'onde réelle, en houle ; --prog découpe la partie jouée
  var n = v.length, h = "", b = "";
  for (var k = 0; k < n; k++) { var y = 3 + v[k] * 45; h += (k ? "L" : "M") + k + " " + (50 - y).toFixed(1); b = "L" + k + " " + (50 + y).toFixed(1) + b; }
  o.innerHTML = '<svg viewBox="0 0 ' + Math.max(1, n - 1) + ' 100" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="' + h + b + 'z"/><path class="joue-part" fill="currentColor" d="' + h + b + 'z"/></svg>';
}
function etiqueter(b, joue, nom) { b.firstChild.textContent = joue ? "❚❚" : "▶"; b.setAttribute("aria-label", (joue ? "Pause " : "Écouter ") + cite(nom)); }
function salleEcoute() {
  D.querySelectorAll(".onde[data-pics]").forEach(function (o) { houle(o, o.getAttribute("data-pics").split("").map(function (x) { return parseInt(x, 36) / 35; })); });
  D.querySelectorAll(".piste audio").forEach(function (a) {
    var p = a.closest(".piste"), s = S.musique(p.getAttribute("data-son")), cv = p.querySelector("canvas"); if (!s) return; S.oeil(cv, s);
    var b = p.querySelector(".piste-jouer"), o = p.querySelector(".onde-cliquable"); o._t = p.querySelector(".piste-temps");
    function duree() { return a.duration || s.d; }
    function lire() { var q = a.play(); if (q) q.catch(function (x) { if (x.name === "AbortError") return; a.pause(); S.toast("Lecture impossible : " + cite(s.nom) + ". Le dossier musique doit être à côté du site."); }); }
    a.addEventListener("play", function () { D.querySelectorAll("audio").forEach(function (x) { if (x !== a && !x.paused) x.pause(); }); p.classList.add("joue"); S.ecrire("musique-ici", String(Date.now())); suivre(a, s); etiqueter(b, true, s.nom); D.dispatchEvent(new CustomEvent("son")); });
    a.addEventListener("pause", function () { p.classList.remove("joue"); S.oeil(cv, s); etiqueter(b, false, s.nom); D.dispatchEvent(new CustomEvent("son")); }); // « pause » précède toujours « ended »
    a.addEventListener("timeupdate", function () { regler(o, a.currentTime, duree()); });
    b.addEventListener("click", function () { if (a.paused) lire(); else a.pause(); });
    reglette(o, duree, function () { return a.currentTime; }, function (t, l) { a.currentTime = t; regler(o, t, duree()); if (l && a.paused) lire(); });
  });
}

/* Carte d'une image (mêmes balises que carte() dans generer.py) */
function carte(l, sansId) {
  return '<article class="piece"' + (sansId ? "" : ' id="' + l.id + '"') + ' data-i="' + l.i + '" style="--c1:' + l.c1 + ";--c2:" + l.c2 + '"><a class="piece-lien" data-voir data-i="' + l.i + '" href="' + esc(S.lien(l)) + '"><span class="piece-fig ' + ALPH[l.a].fond + '">' +
    '<img src="' + esc(S.src(l)) + '" alt="" width="' + l.w + '" height="' + l.h + '" loading="lazy" decoding="async"></span><span class="piece-nom"><b>' + esc(l.t) + "</b> " + esc(ALPH[l.a].nom) + '</span><small class="piece-meta">' + esc(S.fiche(l)) + "</small></a></article>";
}
E.carte = carte;
function construireCartes() {
  D.addEventListener("click", function (e) { // toute image s'ouvre sur place (Ctrl + clic garde le lien)
    var c = e.target.closest && e.target.closest("a[data-voir][data-i]"); if (!c || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); vision.ouvrir(+c.getAttribute("data-i"), c.closest("#visionneuse") ? null : c);
  }, true);
}

/* Figer les lettres : un GIF ne sait pas s'arrêter seul (WCAG 2.2.2) ; sa première vue est copiée sur une toile posée à sa place */
var images = E.images = { figees: S.REDUIT, basculer: function () { images.figees = !images.figees; S.ecrire("images", images.figees ? "figees" : "vives"); figer(); S.toast(images.figees ? "Lettres figées" : "Lettres animées"); } }, veilleur = null; images.copier = copie;
function copie(im) {
  if (!im.complete || !im.naturalWidth || !im.parentNode) return; var c = im._fige, m = FIGES[im.src.split("/image/").pop()], f;
  if (!c) { c = im._fige = D.createElement("canvas"); c.setAttribute("aria-hidden", "true"); im.insertAdjacentElement("afterend", c); }
  if (c._src === im.src) return; c._src = im.src; c.className = "fige" + (im.closest(".ruban-loupe") ? " " + im.className : "");
  function poser(x) { if (c._src !== im.src) return; c.width = x.naturalWidth; c.height = x.naturalHeight; c.getContext("2d").drawImage(x, 0, 0); }
  if (!m) return poser(im); f = new Image(); f.onload = function () { poser(f); }; f.onerror = function () { poser(im); }; f.src = S.R + "_site/fixes/" + (m - 1) + ".png"; // leur première vue est vide, coupée ou sans lettre
}
var FIGES = {}; (window.FIGES || []).forEach(function (i) { var l = S.lettre(i); if (l) FIGES[S.src(l).split("/image/").pop()] = i + 1; });
var ANIMEES = [".piece-fig", ".canal-fig", ".enseigne", ".vi-scene", ".vi-vignette", ".cs-image", ".sp-scene", ".bd-lettre", ".rg-vif", ".ruban-loupe", ".etq-image", ".vt-tube"].map(function (x) { return x + " img"; }).join();
function figer() {
  H.classList.toggle("images-figees", images.figees);
  D.querySelectorAll("[data-figer]").forEach(function (b) { b.textContent = images.figees ? "▶ Animer les lettres" : "❚❚ Figer les lettres"; });
  D.dispatchEvent(new CustomEvent("figer")); if (!images.figees) return; // les modules suivent
  var l = [].slice.call(D.querySelectorAll(ANIMEES)); (function lot() { l.splice(0, 24).forEach(copie); if (l.length && images.figees) requestAnimationFrame(lot); })(); // par lots : le bouton répond tout de suite
  if (!veilleur) { veilleur = true; D.addEventListener("load", function (e) { if (images.figees && e.target.matches && e.target.matches(ANIMEES)) copie(e.target); }, true); } // images chargées plus tard, au défilement
}
function construireFiger() {
  var v = S.lire("images"); if (v) images.figees = v === "figees"; if (images.figees) figer();
  D.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("[data-figer]")) images.basculer(); }); figer();
}

/* Le mur : les 48 premières cartes sont déjà dans la page */
var mur = E.mur = { resultats: 0, liste: null, ref: null, etat: { car: "", alpha: -1, q: "", tri: "ordre", mouv: 0, genre: 0 }, maj: function () {} };
var TRIS = [["ordre", "Alphabet après alphabet"], ["signe", "De A à Z, puis les chiffres"], ["teinte", "Par couleur"], ["vif", "La plus rapide d’abord"], ["lent", "La plus lente d’abord"], ["vues", "Le plus de vues d’abord"], ["grand", "La plus grande d’abord"], ["proche", "Par ressemblance avec la dernière image ouverte"]];
var MOUV = [["Toutes", function () { return true; }], ["Animées", function (l) { return l.ips > 0; }], ["Fixes", function (l) { return !l.ips; }]];
var SORTES = [["Tous les signes", ""], ["Majuscules", "maj"], ["Minuscules", "min"], ["Chiffres", "chiffre"], ["Autres signes", "signe"]];
function teinte(h) { var c = S.hexRgb(h).map(function (v) { return v / 255; }), M = Math.max.apply(0, c), m = Math.min.apply(0, c), d = M - m; if (d < 0.09) return 7 + M; return ((M === c[0] ? (c[1] - c[2]) / d + 6 : M === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4) % 6); } // les gris à la fin
function construireMur() {
  var g = $("mur-grille"); if (!g || !MOD.mur) return;
  var e = mur.etat, LOT = 48, liste = [], tempo = 0, dejaTri = "ordre", cq = $("mur-recherche"), ct = $("mur-tri"), ca = $("mur-alphabet"), cm = $("mur-mouv"), cg = $("mur-genres"), dit = D.querySelector(".mur-compte"), touches = D.querySelectorAll(".touche"), tous = [].map.call(g.children, function (c) { return +c.getAttribute("data-i"); });
  function options(l, k) { return l.map(function (t, n) { return '<button type="button" class="filtre" data-n="' + n + '" aria-pressed="' + !n + '">' + t[0] + "</button>"; }).join(""); }
  ct.innerHTML = TRIS.map(function (t) { return '<option value="' + t[0] + '">' + t[1] + "</option>"; }).join("");
  ca.innerHTML = '<option value="-1">Les ' + ALPH.length + " alphabets</option>" + ALPH.map(function (a) { return '<option value="' + a.a + '">' + a.num + " ·\xa0" + esc(a.nom) + "</option>"; }).join("");
  cm.innerHTML = options(MOUV); cg.innerHTML = options(SORTES);
  addEventListener("pageshow", function () { ct.value = e.tri; cq.value = e.q; ca.value = e.alpha; }); // champs rendus par le navigateur après F5
  function trier(l) {
    var C = { vif: function (x) { return -x.ips; }, lent: function (x) { return x.ips || 1e6; }, vues: function (x) { return -x.n; }, grand: function (x) { return -x.w * x.h; }, teinte: function (x) { return teinte(x.c1); }, signe: function (x) { return { maj: 0, min: 0, chiffre: 100, signe: 200 }[x.g] + S.sansAccent(x.car).charCodeAt(0) / 200; } }[e.tri], v = {};
    if (e.tri === "proche") { S.cousins(mur.ref, S.N).forEach(function (k, n) { v[k] = n + 1; }); v[mur.ref] = 0; } else if (C) l.forEach(function (k) { v[k] = C(S.lettre(k)); });
    return C || e.tri === "proche" ? l.sort(function (a, b) { return v[a] - v[b] || a - b; }) : l; // sinon : ordre de la collection, ou pertinence de la recherche
  }
  function calculer(garder) {
    var q = e.q.trim(), n = {}; if (tous.length < S.N) { var vus = new Set(tous); for (var k = 0; k < S.N; k++) if (!vus.has(k)) tous.push(k); }
    if (garder !== "garder") tous.sort(function (a, b) { return a - b; }); // la vitrine mélangée ne sert qu'à l'ouverture
    var l = (q ? S.trouver(q) : tous).filter(function (k) { var x = S.lettre(k), ok = MOUV[e.mouv][1](x) && (!e.genre || x.g === SORTES[e.genre][1]) && (e.alpha < 0 || x.a === e.alpha), c = S.sansAccent(x.car).toUpperCase(); if (ok) n[c] = (n[c] || 0) + 1; return ok; });
    touches.forEach(function (b) { var c = b.getAttribute("data-car"); b.setAttribute("aria-pressed", String(c === e.car)); b.querySelector("small").textContent = nb(n[c] || 0); b.classList.toggle("vide", !n[c]); });
    if (e.car) l = l.filter(function (k) { return S.sansAccent(S.lettre(k).car).toUpperCase() === e.car; });
    mur.liste = l.length < S.N ? l : null; liste = trier(l.slice()); mur.resultats = l.length;
  }
  function html(a, b) { return liste.slice(a, b).map(function (k) { return carte(S.lettre(k)); }).join(""); }
  function rendre() {
    var avant = {}, haut = innerHeight + 200;
    function vue(r) { return r.bottom > -200 && r.top < haut; }
    if (!reduit()) [].forEach.call(g.children, function (c) { avant[c.getAttribute("data-i")] = c.getBoundingClientRect(); });
    g.innerHTML = html(0, LOT) || '<p class="mur-vide">Aucune image ne répond. Essayez une autre lettre, un autre alphabet ou un autre mot.</p>';
    if (!reduit()) [].forEach.call(g.children, function (c) { // FLIP, pour les seules cartes à l'écran
      var a = avant[c.getAttribute("data-i")], b = c.getBoundingClientRect(); if (!vue(b)) return;
      c.animate([{ transform: a && vue(a) ? "translate(" + (a.left - b.left) + "px," + (a.top - b.top) + "px)" : "translateY(40px)" }, { transform: "none" }], { duration: 460, easing: "cubic-bezier(.2,.9,.25,1.1)" });
    });
  }
  function compter() {
    var n = g.querySelectorAll(".piece").length, r = liste.length; $("mur-plus").parentNode.hidden = n >= r;
    dit.textContent = pluriel(r, "image") + " sur " + nb(S.N) + (n < r ? ", " + pluriel(n, "affichée") : "") + (e.tri === "proche" ? ", les plus proches de " + cite(S.lettre(mur.ref).titre) + " d’abord" : "");
  }
  function maj(garder) { S.index(function (c) { if (!c) { dit.textContent = S.MANQUE; return; } calculer(garder); if (garder !== "garder") rendre(); compter(); if (mur.montre) montrer(); }); }
  function montrer() { return E.regie && E.regie.montrer ? E.regie.montrer(mur.liste) : 0; }
  mur.maj = maj; mur.suivre = function (i) { if (e.tri !== "proche" || mur.ref === i) return; mur.ref = i; maj(); setTimeout(function () { var a = g.querySelector("a"); if (a && D.activeElement === D.body) a.focus({ preventScroll: true }); }, 60); }; // une autre image vient d'être ouverte
  touches.forEach(function (b) { b.addEventListener("click", function () { var c = b.getAttribute("data-car"); e.car = e.car === c ? "" : c; maj(); }); });
  [[cm, "mouv"], [cg, "genre"]].forEach(function (z) { z[0].addEventListener("click", function (x) { var b = x.target.closest("[data-n]"); if (!b) return; e[z[1]] = +b.getAttribute("data-n"); [].forEach.call(z[0].children, function (y) { y.setAttribute("aria-pressed", String(y === b)); }); maj(); }); });
  cq.addEventListener("input", function () { e.q = cq.value; clearTimeout(tempo); tempo = setTimeout(maj, 140); });
  ca.addEventListener("change", function () { e.alpha = +ca.value; maj(); });
  ct.addEventListener("change", function () {
    if (ct.value === "proche") { mur.ref = vision.i; if (mur.ref === null) { ct.value = dejaTri; S.toast("Ouvrez d’abord une image : les autres se rangeront par ressemblance avec elle"); return; } }
    e.tri = dejaTri = ct.value; maj();
  });
  $("mur-plus").addEventListener("click", function () { var n = g.children.length; g.insertAdjacentHTML("beforeend", html(n, n + LOT)); compter(); var c = g.children[n]; if (c) c.querySelector("a").focus(); });
  $("mur-tubes").addEventListener("click", function () { mur.montre = true; var n = montrer(), z = $("regie"); if (z) z.scrollIntoView({ block: "center", behavior: reduit() ? "instant" : "smooth" }); S.toast(!mur.liste ? "Choisissez d’abord une lettre, un alphabet ou un mot : le mur allumera votre sélection" : !mur.liste.length ? "Aucune image ne répond : le mur reste entier" : n ? pluriel(n, "tube") + (n > 1 ? " allumés" : " allumé") : "Les tubes chauffent encore : réessayez dans un instant"); });
  (window.requestIdleCallback || setTimeout)(function () { maj("garder"); });
}

/* Visionneuse : visionneuse.js et .css, chargées à la première ouverture */
var vision = E.visionneuse = { ouvert: false, i: null }, enRoute = null;
vision.ouvrir = function (i, depuis) {
  depuis = depuis || (vision.ouvert ? null : D.activeElement); enRoute = [i, depuis];
  if (vision.montrer) return partir(); if (vision.charge) return; vision.charge = true;
  ["vectorscope", "visionneuse"].forEach(function (f) { S.style(S.R + "_site/" + f + ".css", function () {}); });
  S.script(S.R + "_site/vectorscope.js", function () { S.script(S.R + "_site/visionneuse.js", function (ok) { if (ok) partir(); else { vision.charge = false; S.toast("La visionneuse ne s’ouvre pas : _site/visionneuse.js est introuvable"); } }); });
  function partir() { var v = enRoute; enRoute = null; var l = v && S.lettre(v[0]); if (l) vision.montrer(l, v[1]); else if (v) S.toast(S.MANQUE); }
};
function ancre() { var m = /^#i(\d+)$/.exec(location.hash), c = m && PAGE === "alphabet" && $("i" + m[1]); if (c) vision.ouvrir(m[1] - 1, c.querySelector("a")); }

/* La lettre du jour (change chaque jour sans régénérer) */
function decrire(l) { // tout vient des mesures, rien n'est deviné
  var a = ALPH[l.a], taille = l.w + "\xa0×\xa0" + l.h + "\xa0pixels", m = l.mouv;
  return a.texte + ". " + (l.ips ? "Ses " + l.n + " vues défilent à " + S.cadence(l) + " et la boucle dure " + S.duree(l.ms / 1000) + ". " + (m > 0.25 ? "Presque toute l’image bouge." : m > 0.06 ? "Une partie de l’image bouge, le reste tient en place." : "Le mouvement est discret.") : "L’image est fixe\xa0: son tube ne vacille pas.") + " Elle mesure " + taille + ".";
}
E.decrire = decrire;
function duJour() {
  var z = $("lettre-du-jour"); if (!z || !MOD.du_jour || !REM.length) return;
  var j0 = new Date(new Date().getFullYear(), 0, 0), k = Math.floor((new Date() - j0) / 864e5) % REM.length, l = S.lettre(REM[k]); if (!l) { z.textContent = S.MANQUE; return; }
  z.innerHTML = carte(l, true) + '<div><p class="jour-titre">' + esc(l.titre) + '</p><p class="intro">' + esc(decrire(l)) + '</p><p class="actions"><a class="bouton" href="pages/' + esc(ALPH[l.a].page) + '">Voir tout l’alphabet</a></p></div>'; E.duJour = { id: l.id, indice: k };
}

/* Spectacle : une image remarquable toutes les 7 s, le même signe des autres alphabets tourne autour */
var spectacle = E.spectacle = { ouvert: false, vues: 0, ouvrir: ouvrirSpectacle }, sp = null, spTimer = 0, spPause = false, verrou = null, spHist = [];
function ouvrirSpectacle(depuis) {
  if (!MOD.spectacle) return; if (!REM.length || !S.lettre(0)) return S.toast(S.MANQUE);
  if (!sp) {
    sp = S.dialogue("spectacle", "sp-titre", '<div class="sp-scene"><div class="sp-ronde" aria-hidden="true"></div><img class="sp-lettre" alt=""><img class="sp-lettre" alt=""><div class="sp-legende"><h2 id="sp-titre"></h2><p></p><i class="sp-temps" aria-hidden="true"></i></div>' +
      '<div class="sp-commandes"><button type="button" class="mini" data-sp="-1" aria-label="Précédente">←</button><button type="button" class="mini" data-sp="pause" autofocus>❚❚ Pause</button><button type="button" class="mini" data-sp="1" aria-label="Suivante">→</button><button type="button" class="mini dlg-fermer">✕ Fermer</button></div></div>', "spectacle");
    sp.addEventListener("click", function (e) { var b = e.target.closest("[data-sp]"); if (!b) return; var v = b.getAttribute("data-sp"); if (v === "pause") { spPause = !spPause; b.textContent = spPause ? "▶ Reprendre" : "❚❚ Pause"; programmer(); } else suivante(+v); });
    sp.addEventListener("keydown", function (e) { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); suivante(e.key === "ArrowRight" ? 1 : -1); } else if (e.key === " " && !e.target.closest("button")) { e.preventDefault(); sp.querySelector("[data-sp=pause]").click(); } });
    sp.addEventListener("ferme", function () { spectacle.ouvert = false; clearTimeout(spTimer); if (verrou) { verrou.release().catch(function () {}); verrou = null; } if (D.fullscreenElement) D.exitFullscreen().catch(function () {}); etat.vedette = null; majCouleurs(); });
    D.addEventListener("visibilitychange", function () { if (!D.hidden && sp.open) eveiller(); });
    D.addEventListener("fullscreenchange", function () { var f = spectacle.pleinEcran = sp.contains(D.fullscreenElement); if (D.fullscreenElement && !f) return; if (f && !sp.open) D.exitFullscreen().then(sp._rendre, function () {}); else if (!f && sp.open && !(D.activeElement && D.activeElement.closest("dialog[open]:not(#spectacle)"))) sp.close(); }); // un seul Échap ferme tout
  }
  spectacle.ouvert = true; S.ouvrirDlg(sp, depuis && depuis.focus ? depuis : D.activeElement);
  var scene = sp.querySelector(".sp-scene"); // la norme interdit le plein écran sur <dialog>
  setTimeout(function () { // après la première image : le clic répond tout de suite
    if (sp.open && scene.requestFullscreen && !reduit()) scene.requestFullscreen().catch(function () { /* refusé : le dialogue occupe déjà toute la fenêtre */ });
  }, 300);
  eveiller(); suivante(1);
}
function eveiller() { if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (v) { if (sp.open) verrou = v; else v.release(); }, function () { /* refusé */ }); } // le navigateur lâche ce verrou quand l'onglet est caché
function suivante(sens) {
  var l; if (sens < 0 && spHist.length > 1) { spHist.pop(); l = spHist.pop(); } else do l = remarquable(); while (REM.length > 1 && l === spHist[spHist.length - 1]);
  spHist.push(l); if (spHist.length > 50) spHist.shift();
  var freres = S.memes(l), pas = Math.max(1, Math.floor(freres.length / 12)), cur = sp.querySelector(".sp-lettre.vue"), nxt = sp.querySelector(".sp-lettre:not(.vue)");
  sp.querySelector(".sp-ronde").innerHTML = "<div>" + freres.filter(function (x, n) { return n % pas === 0; }).slice(0, 12).map(function (k, n, t) { return '<i style="--a:' + (n / t.length * 360).toFixed(1) + 'deg"><img src="' + esc(S.src(S.lettre(k))) + '" alt=""></i>'; }).join("") + "</div>";
  nxt.src = S.src(l); nxt.alt = l.titre; nxt.classList.add("vue"); if (cur) cur.classList.remove("vue");
  sp.querySelector("#sp-titre").textContent = l.titre; sp.querySelector(".sp-legende p").textContent = ALPH[l.a].texte + " ·\xa0" + S.fiche(l);
  sp.style.setProperty("--c1", l.c1); sp.style.setProperty("--c2", l.c2); etat.vedette = l; majCouleurs(); spectacle.vues++; programmer();
}
function programmer() { clearTimeout(spTimer); var b = sp.querySelector(".sp-temps"); b.classList.remove("court"); void b.offsetWidth; if (!spPause && spectacle.ouvert) { b.classList.add("court"); spTimer = setTimeout(function () { suivante(1); }, 7000); } }

/* Sons d'interface : coupés par défaut, muets avant un geste et pendant une lecture ; une image rapide sonne plus haut */
var sons = E.sons = { actif: S.lire("sons") === "1", ctx: null, notes: 0 };
function note(f, d, v, retard) {
  if (!sons.actif || etat.joue || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return; var ac = sons.ctx = sons.ctx || new (window.AudioContext || window.webkitAudioContext)(), o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + (retard || 0);
  o.type = "sine"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.02); sons.notes++;
}
sons.basculer = function () { sons.actif = !sons.actif; S.ecrire("sons", sons.actif ? "1" : "0"); S.toast("Sons d’interface " + (sons.actif ? "activés" : "coupés")); note(330, 0.4, 0.08); };
function construireSons() {
  D.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("a, button")) note(240, 0.14, 0.05); });
  D.addEventListener("mouseover", function (e) { var c = e.target.closest && e.target.closest(".piece"); if (c && !c.contains(e.relatedTarget)) { var l = S.lettre(+c.getAttribute("data-i")); if (l) note(260 + Math.min(l.ips, 24) * 22, 0.1, 0.018); } });
  D.addEventListener("ambiance", function () { if (D.hidden) return; var c = S.hexRgb(etat.couleurs()[0]), f = 140 + (c[0] - c[2] + 255) * 0.3; [1, 1.25, 1.5].forEach(function (m, n) { note(f * m, 0.9, 0.035, n * 0.05); }); }); // accord tiré de la teinte
}

/* Caméléon : les couleurs de l'image au centre de l'écran */
function cameleon() {
  var t = 0;
  function centre() {
    t = 0; if (vision.ouvert) return; var best = null, bd = 1e9, cy = innerHeight / 2;
    D.querySelectorAll("main .piece[data-i], main .piste[data-son]").forEach(function (e) { var r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; var d = Math.abs(r.top + r.height / 2 - cy); if (d < bd) { bd = d; best = e; } });
    var hero = $("regie"), rh = hero && hero.getBoundingClientRect();
    etat.lettre = rh && rh.bottom > cy * 0.6 || !best ? null : S.element(best);
    majCouleurs();
  }
  addEventListener("scroll", function () { if (!t) t = setTimeout(centre, 250); }, { passive: true });
  centre();
}

/* Révélations, compteurs, barre de lecture (repli), décodage */
function revelations() {
  var cibles = D.querySelectorAll(".revele"), vu = function (c) { c.classList.add("vu"); };
  if (!CAP.defilement || !H.classList.contains("cap-defilement")) {
    if (!("IntersectionObserver" in window) || reduit()) cibles.forEach(vu);
    else {
      H.classList.add("js-revele");
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { vu(e.target); io.unobserve(e.target); } }); }, { threshold: 0.08 });
      cibles.forEach(function (c) { io.observe(c); });
    }
    var fil = $("barre-lecture"), raf = 0;
    if (fil && !(window.CSS && CSS.supports("animation-timeline: scroll()"))) addEventListener("scroll", function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; var h = H.scrollHeight - innerHeight; fil.style.setProperty("--p", h > 0 ? (scrollY / h).toFixed(4) : 0); }); }, { passive: true });
  } else cibles.forEach(vu);
  var cpt = D.querySelectorAll("[data-compte]");
  if (!reduit() && "IntersectionObserver" in window) {
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; io2.unobserve(e.target);
        var el = e.target, fin = +el.getAttribute("data-compte"), t0 = performance.now(); el.style.cssText = "display:inline-block;text-align:right;min-width:" + Math.ceil(el.getBoundingClientRect().width) + "px"; // la ligne ne se recoupe pas pendant le compte
        (function pas(t) { var u = Math.max(0, Math.min(1, (t - t0) / 1100)); el.textContent = nb(Math.round(fin * (1 - Math.pow(1 - u, 3)))); if (u < 1) requestAnimationFrame(pas); })(t0);
      });
    });
    cpt.forEach(function (c) { io2.observe(c); });
  } else cpt.forEach(function (c) { c.textContent = nb(+c.getAttribute("data-compte")); });
  var lettres = D.querySelectorAll(".titre-cinetique .l").length;
  E.decodage = { fini: reduit(), duree: lettres * 25 + 600 };
  setTimeout(function () { E.decodage.fini = true; }, reduit() ? 0 : lettres * 25 + 650);
}

/* Allumage : le spot, le trait, puis l'écran qui s'ouvre (1,2 s, une fois par session) */
E.allumage = { joue: false, vu: false };
function allumage() {
  if (PAGE !== "accueil" || !MOD.allumage || reduit()) return;
  var deja = null; try { deja = sessionStorage.getItem("allumage"); sessionStorage.setItem("allumage", "1"); } catch (e) { deja = "1"; }
  if (deja) return;
  var a = D.createElement("div"); a.id = "allumage"; a.setAttribute("aria-hidden", "true"); a.innerHTML = '<i class="al-haut"></i><i class="al-bas"></i><b class="al-trait"></b><p><span>0</span> tubes allumés</p>';
  D.body.appendChild(a); E.allumage.joue = E.allumage.vu = true;
  var spn = a.querySelector("span"), t0 = performance.now();
  function fin() { if (!a.isConnected) return; a.remove(); E.allumage.joue = false; D.removeEventListener("keydown", fin); D.removeEventListener("pointerdown", fin); }
  (function pas(t) { var u = Math.max(0, Math.min(1, (t - t0) / 700)); spn.textContent = nb(Math.round(S.N * u * u)); if (u < 1 && a.isConnected) requestAnimationFrame(pas); })(t0);
  setTimeout(fin, 1180); D.addEventListener("keydown", fin); D.addEventListener("pointerdown", fin);
}

/* Veille : le mur de tubes passe en plein écran et donne l'heure (75 s sans action) */
var veille = E.veille = { active: false };
function initVeille() {
  if (PAGE !== "accueil" || !MOD.veille) return;
  var minut = 0, tour = 0, avant = null, i0 = 0;
  function mural(v) { if (E.regie && E.regie.plein) E.regie.plein(v); }
  function armer() { clearTimeout(minut); if (!reduit()) minut = setTimeout(function () { if (reduit()) return; if (!D.hidden && !D.querySelector("dialog[open]") && !(D.activeElement && D.activeElement.matches("input, textarea, select"))) lancer(); else armer(); }, 75000); }
  function lancer() {
    if (veille.active) return; if (reduit()) return S.toast("La veille est coupée : les animations sont réduites");
    veille.active = true; etat.veille = 1; avant = { y: scrollY, amb: S.ambianceActive() }; H.classList.add("veille"); mural(true);
    var A = window.AMBIANCES;
    function pas() {
      etat.vedette = remarquable(); majCouleurs(); i0++;
      if (A && A.ordre.length) window.appliquerAmbiance(A.ordre[(A.ordre.indexOf(avant.amb[0]) + i0) % A.ordre.length], avant.amb[1]);
      D.dispatchEvent(new CustomEvent("ambiance"));
    }
    S.index(function (c) { if (!c || !veille.active) return; pas(); tour = setInterval(pas, 9000); });
    setTimeout(function () { ["mousemove", "keydown", "pointerdown", "touchstart", "wheel"].forEach(function (ev) { D.addEventListener(ev, arreterVeille, { once: true, capture: true }); }); }, 300);
  }
  // le geste du réveil n'agit pas sur la page cachée (une souris bouge avant le clic)
  var reveil = -1e9, appui = 0;
  D.addEventListener("fullscreenchange", function () { if (!D.fullscreenElement) arreterVeille(); }); // Échap en plein écran : le navigateur garde la touche pour lui
  addEventListener("pointerdown", function (x) { appui = x.timeStamp; if (appui - reveil < 400) x.stopImmediatePropagation(); }, true);
  ["pointerup", "mousedown", "click", "auxclick"].forEach(function (n) { addEventListener(n, function (x) { if ((x.detail || n === "pointerup") && appui - reveil < 400) { x.preventDefault(); x.stopImmediatePropagation(); } }, true); });
  function arreterVeille(e) {
    if (!veille.active) return;
    if (e && (e.key === "Enter" || e.key === " ")) {
      var stop = function (x) { if (x === e || x.repeat) { x.preventDefault(); x.stopPropagation(); } }; stop(e); // touche tenue : ses répétitions aussi
      addEventListener("keydown", stop, true); addEventListener("keyup", function () { removeEventListener("keydown", stop, true); }, { once: true, capture: true });
    }
    else if (e) { reveil = e.timeStamp; if (e.type === "pointerdown" || e.key === "Escape") e.stopPropagation(); }
    veille.active = false; etat.veille = 0; etat.vedette = null; clearInterval(tour); H.classList.remove("veille"); mural(false);
    window.appliquerAmbiance(avant.amb[0], avant.amb[1]); D.dispatchEvent(new CustomEvent("ambiance"));
    scrollTo({ top: avant.y, behavior: "instant" }); armer();
  }
  veille.lancer = lancer; veille.arreter = arreterVeille;
  if (location.hash === "#veille") { history.replaceState(null, "", location.pathname + location.search); setTimeout(lancer, 600); } // demandée depuis une autre page
  addEventListener("storage", function (e) { if (veille.active && /^(ambiance|mode|cameleon)$/.test(e.key)) avant.amb = S.ambianceActive(); }); // changé dans une autre fenêtre
  ["mousemove", "keydown", "pointerdown", "scroll", "touchstart"].forEach(function (ev) { addEventListener(ev, function () { if (!veille.active) armer(); }, { passive: true, capture: ev !== "scroll" }); }); // le mur garde ses touches pour lui
  armer();
}

/* Garde-fou de fluidité (paliers P0 → P3, hystérésis) */
var gardeFou = E.gardeFou = { palier: 0, ips: 60, simule: null, actif: S.lire("garde-fou") !== "non" };
E.simuler = function (ips) { gardeFou.simule = ips; };
Object.defineProperty(E, "palier", { get: function () { return gardeFou.palier; } });
function poserPalier(p) {
  gardeFou.palier = p;
  H.classList.toggle("palier-1", p === 1); H.classList.toggle("palier-2", p >= 2); H.classList.toggle("effets-reduits", p >= 3);
  D.dispatchEvent(new CustomEvent("palier", { detail: p }));
}
function surveiller() {
  if (!gardeFou.actif || S.REDUIT) return;
  if ((navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || (navigator.deviceMemory && navigator.deviceMemory <= 4)) poserPalier(2);
  var images = [], haut = 0, bas = 0, monte = -1e9, patience = 6000; // une remontée qui échoue quadruple l’attente de la suivante
  (function boucle(t) {
    if (!D.hidden) {
      images.push(t); while (images.length && t - images[0] > 2000) images.shift();
      var ips = gardeFou.simule != null ? gardeFou.simule : images.length > 10 ? (images.length - 1) / ((t - images[0]) / 1000) : 60;
      gardeFou.ips = ips;
      if (images.length > 20 || gardeFou.simule != null) {
        if (ips < 50) { haut = 0; if (!bas) bas = t; if (t - bas > 2000 && gardeFou.palier < 3) { if (t - monte < 15000) patience *= 4; poserPalier(gardeFou.palier + 1); images = []; bas = t; } } // 2 s sous 50 i/s
        else if (ips > 58) { bas = 0; if (!haut) haut = t; if (t - haut > patience && gardeFou.palier > 0) { poserPalier(gardeFou.palier - 1); haut = 0; monte = t; } }
        else haut = bas = 0;
      }
    }
    requestAnimationFrame(boucle);
  })(performance.now());
}

function init() {
  revelations(); allumage(); surveiller(); construireCartes(); construireFiger(); duJour(); construireMur(); construireSons(); salleEcoute(); initVeille(); cameleon(); lireDistant();
  addEventListener("hashchange", ancre); ancre();
}
if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", init); else init();
})();
