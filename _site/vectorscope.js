/* Phosphorama — le vectorscope : le contour d'une lettre, vue par vue, redessiné par un seul point lumineux et joué en stéréo (gauche = x, droite = y). Demande gif.js et les paquets.
   Le dessin tourne dans un Worker (OffscreenCanvas) ; repli : la même fonction sur le fil principal.
   EFFETS.vectorscope.monter(zone, lettre) → {detruire(), etat} ; .tracer(gif) et .wav(voies, cadence) sont des fonctions pures, essayées à part. */
(function () {
"use strict";
var D = document, S = window.SITE, E = window.EFFETS = window.EFFETS || {};
if (E.vectorscope) return;
var CADENCE = 48000, POINTS = 960, TOURS = CADENCE / POINTS; // un tour de contour = 960 points = un cinquantième de seconde

/* ---- du dessin au contour */
function masques(px, w, h) { // la silhouette, puis ses zones sombres (yeux, cernes, lettre posée sur un décor)
  var n = w * h, i, vide = 0, m = new Uint8Array(n), lum = new Uint8Array(n), histo = new Float64Array(256), nb = 0;
  for (i = 0; i < n; i++) { if (px[i * 4 + 3] < 128) vide++; else m[i] = 1; lum[i] = (px[i * 4] * 54 + px[i * 4 + 1] * 183 + px[i * 4 + 2] * 19) >> 8; }
  if (vide < n * 0.02) { // fond opaque : on efface ce qui, depuis les bords, ressemble au coin
    var pile = [], pr = function (i) { return Math.abs(px[i * 4] - px[0]) + Math.abs(px[i * 4 + 1] - px[1]) + Math.abs(px[i * 4 + 2] - px[2]) < 70; }, voir = function (i) { if (m[i] && pr(i)) { m[i] = 0; pile.push(i); } };
    for (i = 0; i < w; i++) { voir(i); voir(n - 1 - i); } for (i = 0; i < h; i++) { voir(i * w); voir(i * w + w - 1); }
    while (pile.length) { i = pile.pop(); if (i % w) voir(i - 1); if (i % w < w - 1) voir(i + 1); if (i >= w) voir(i - w); if (i < n - w) voir(i + w); }
  }
  for (i = 0; i < n; i++) if (m[i]) { histo[lum[i]]++; nb++; }
  var s = 0, sb = 0, wb = 0, best = -1, seuil = 0; for (i = 0; i < 256; i++) s += i * histo[i]; // seuil d'Otsu
  for (i = 0; i < 255; i++) { wb += histo[i]; if (!wb || wb === nb) continue; sb += i * histo[i]; var e = sb / wb - (s - sb) / (nb - wb), v = wb * (nb - wb) * e * e; if (v > best) { best = v; seuil = i; } }
  var d = new Uint8Array(n); for (i = 0; i < n; i++) d[i] = m[i] && lum[i] <= seuil ? 1 : 0;
  return best > nb * nb * 220 ? [m, d] : [m]; // image presque unie : pas de seconde zone
}
function boucles(m, w, h) { // suit les arêtes entre dedans et dehors ; chaque boucle est fermée
  var L = w + 1, suiv = new Map(), res = [], x, y;
  function a(p, q) { var t = suiv.get(p); if (t) t.push(q); else suiv.set(p, [q]); }
  for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (m[y * w + x]) {
    var p = y * L + x; if (!y || !m[(y - 1) * w + x]) a(p, p + 1); if (x === w - 1 || !m[y * w + x + 1]) a(p + 1, p + 1 + L); if (y === h - 1 || !m[(y + 1) * w + x]) a(p + 1 + L, p + L); if (!x || !m[y * w + x - 1]) a(p + L, p);
  }
  suiv.forEach(function (_, dep) { while (suiv.get(dep) && suiv.get(dep).length) { var b = [], c = dep, l; do { b.push(c % L, Math.floor(c / L)); l = suiv.get(c); c = l.pop(); } while (c !== dep && suiv.get(c).length); if (b.length >= 16) res.push(b); } });
  return res;
}
function lisser(b) { // les marches d'escalier s'arrondissent, la forme reste
  for (var t = 0; t < 2; t++) { var n = b.length / 2, r = new Float32Array(b.length); for (var i = 0; i < n; i++) for (var k = 0; k < 2; k++) r[i * 2 + k] = (b[((i + n - 1) % n) * 2 + k] + 2 * b[i * 2 + k] + b[((i + 1) % n) * 2 + k]) / 4; b = r; } return b;
}
function longueur(b) { var s = 0, n = b.length / 2; for (var i = 0; i < n; i++) { var j = (i + 1) % n; s += Math.hypot(b[j * 2] - b[i * 2], b[j * 2 + 1] - b[i * 2 + 1]); } return s; }
function contours(v, w, h) {
  var l = []; masques(v.px, w, h).forEach(function (m) { l = l.concat(boucles(m, w, h).map(lisser)); });
  l = l.map(function (b) { return { b: b, l: longueur(b) }; }).sort(function (a, b) { return b.l - a.l; }).slice(0, 26); // le faisceau ne peut pas tout faire en un tour
  var tri = [l.shift()], fin; while (l.length && tri[0]) { fin = tri[tri.length - 1].b; var k = 0, bd = 1e9; l.forEach(function (o, i) { var d = Math.hypot(o.b[0] - fin[0], o.b[1] - fin[1]); if (d < bd) { bd = d; k = i; } }); tri.push(l.splice(k, 1)[0]); } return tri.filter(Boolean); // sauts courts
}
function tour(tri, w, h) { // 960 points répartis selon la longueur ; un saut entre deux boucles prend 2 points
  var P = new Float32Array(POINTS * 2), allume = new Uint8Array(POINTS), e = 0.92 * 2 / Math.max(w, h), k = 0, tot = tri.reduce(function (s, o) { return s + o.l; }, 0), libre = POINTS - tri.length * 2, vu = 0;
  tri.forEach(function (o) {
    var fin = k + 2, n, i, j = 0, fait = 0, m = o.b.length / 2, seg; vu += o.l; n = Math.max(1, Math.round(libre * vu / tot) + 2 * (tri.indexOf(o) + 1) - fin);
    function pose(q, x, y, on) { if (q >= POINTS) return; P[q * 2] = (x - w / 2) * e; P[q * 2 + 1] = (h / 2 - y) * e; allume[q] = on; }
    pose(k, o.b[0], o.b[1], 0); pose(k + 1, o.b[0], o.b[1], 0); k = fin;
    for (i = 0; i < n; i++) { var but = o.l * i / Math.max(1, n - 1); for (;;) { var a = j % m, b = (j + 1) % m; seg = Math.hypot(o.b[b * 2] - o.b[a * 2], o.b[b * 2 + 1] - o.b[a * 2 + 1]); if (fait + seg >= but || j >= m) break; fait += seg; j++; } var u = seg ? Math.min(1, (but - fait) / seg) : 0; a = j % m; b = (j + 1) % m; pose(k++, o.b[a * 2] + (o.b[b * 2] - o.b[a * 2]) * u, o.b[a * 2 + 1] + (o.b[b * 2 + 1] - o.b[a * 2 + 1]) * u, 1); }
  });
  for (; k < POINTS && k > 0; k++) { P[k * 2] = P[k * 2 - 2]; P[k * 2 + 1] = P[k * 2 - 1]; }
  return { P: P, on: allume };
}
function tracer(g) { return { w: g.w, h: g.h, vues: g.vues.map(function (v) { var t = contours(v, g.w, g.h), r = tour(t, g.w, g.h); return { P: r.P, on: r.on, ms: v.ms, boucles: t.map(function (o) { return o.b; }) }; }) }; }
function voies(tr) { // toute l'animation, chaque vue répétée le temps qu'elle dure
  var tours = tr.vues.map(function (v) { return tr.vues.length > 1 ? Math.max(1, Math.round(v.ms / 1000 * TOURS)) : TOURS; }), n = tours.reduce(function (a, b) { return a + b; }, 0) * POINTS, G = new Float32Array(n), R = new Float32Array(n), o = 0;
  tr.vues.forEach(function (v, k) { for (var t = tours[k]; t--;) for (var i = 0; i < POINTS; i++, o++) { G[o] = v.P[i * 2]; R[o] = v.P[i * 2 + 1]; } }); return [G, R];
}
function wav(c, cadence) { // 16 bits, une ou deux voies
  var n = c[0].length, nc = c.length, b = new ArrayBuffer(44 + n * nc * 2), d = new DataView(b), o = 44; function mot(p, t) { for (var i = 0; i < 4; i++) d.setUint8(p + i, t.charCodeAt(i)); }
  mot(0, "RIFF"); d.setUint32(4, 36 + n * nc * 2, true); mot(8, "WAVE"); mot(12, "fmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, nc, true); d.setUint32(24, cadence, true); d.setUint32(28, cadence * nc * 2, true); d.setUint16(32, nc * 2, true); d.setUint16(34, 16, true); mot(36, "data"); d.setUint32(40, n * nc * 2, true);
  for (var i = 0; i < n; i++) for (var k = 0; k < nc; k++, o += 2) d.setInt16(o, Math.round(Math.max(-1, Math.min(1, c[k][i])) * 32767), true); return b;
}
var api = E.vectorscope = { tracer: tracer, voies: voies, wav: wav, contours: contours, CADENCE: CADENCE, POINTS: POINTS };
if (!S || !D) return;

/* ---- le faisceau : fonction autonome, envoyée telle quelle au Worker */
function faisceau(cv, dire) {
  var c = cv.getContext("2d"), T = null, o = { vitesse: 50, remanence: 0.25, c1: "#39ff6a", c2: "#b6ffc9", fixe: false }, pos = 0, avant = 0, temps = 0, id = 0, images = 0;
  var image = self.requestAnimationFrame ? function (f) { return self.requestAnimationFrame(f); } : function (f) { return setTimeout(function () { f(performance.now()); }, 16); };
  function trait(v, a, n, force) { // n points à partir de a ; les sauts restent éteints
    var W = cv.width, H = cv.height, R = Math.min(W, H) / 2, NP = v.on.length, pas = [[9, 0.10, o.c1], [4, 0.28, o.c1], [1.5, 0.95, o.c2]];
    c.beginPath(); for (var i = 0; i < n; i++) { var k = (a + i) % NP, x = W / 2 + v.P[k * 2] * R, y = H / 2 - v.P[k * 2 + 1] * R; if (!i || !v.on[k]) c.moveTo(x, y); else c.lineTo(x, y); }
    c.globalCompositeOperation = "lighter"; c.lineJoin = c.lineCap = "round"; pas.forEach(function (p) { c.lineWidth = p[0] * R / 300; c.globalAlpha = p[1] * force; c.strokeStyle = p[2]; c.stroke(); }); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
  }
  function dessiner(now) {
    id = 0; if (!T) return; var dt = Math.min(0.05, (now - avant) / 1000 || 0.016); avant = now; temps += dt * 1000;
    var tot = T.reduce(function (s, v) { return s + v.ms; }, 0), t = temps % tot, k = 0; while (k < T.length - 1 && t >= T[k].ms) t -= T[k++].ms; if (o.fixe) k = Math.min(o.vue || 0, T.length - 1);
    var v = T[k], NP = v.on.length; c.globalCompositeOperation = "destination-out"; c.globalAlpha = o.fixe ? 1 : 1 - Math.exp(-dt / o.remanence); c.fillStyle = "#000"; c.fillRect(0, 0, cv.width, cv.height); c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    if (o.fixe || o.vitesse * dt >= 0.5) trait(v, 0, NP, o.fixe ? 1 : Math.min(1, dt / o.remanence * 1.6)); else { var n = Math.max(2, Math.ceil(o.vitesse * dt * NP) + 1); trait(v, Math.floor(pos), n, 1); pos = (pos + o.vitesse * dt * NP) % NP; var q = Math.floor(pos), R = Math.min(cv.width, cv.height) / 2; c.fillStyle = "#e6ffec"; c.beginPath(); c.arc(cv.width / 2 + v.P[q * 2] * R, cv.height / 2 - v.P[q * 2 + 1] * R, R / 60, 0, 6.2832); c.fill(); }
    images++; if (images === 1 || images % 30 === 0) dire({ images: images, vue: k }); if (!o.fixe && !o.pause) id = image(dessiner);
  }
  return function (m) { if (m.taille) { cv.width = m.taille[0]; cv.height = m.taille[1]; } if (m.vues) { T = m.vues; temps = pos = 0; } if (m.o) for (var x in m.o) o[x] = m.o[x]; if (!id) { avant = performance.now(); id = image(dessiner); } };
}

function telecharger(donnees, type, nom) { var a = D.createElement("a"), u = URL.createObjectURL(new Blob([donnees], { type: type })); a.href = u; a.download = nom; a.click(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); S.toast("Enregistré : " + nom); }
api.telecharger = telecharger;
function svg(v, w, h, c) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '"><path fill="none" stroke="' + c + '" stroke-width="1" stroke-linejoin="round" d="' + v.boucles.map(function (b) { var d = "M"; for (var i = 0; i < b.length; i += 2) d += (i ? "L" : "") + b[i].toFixed(1) + " " + b[i + 1].toFixed(1); return d + "Z"; }).join("") + '"/></svg>'; }
api.svg = svg;

api.monter = function (zone, l) {
  var etat = { pret: false, joue: false, worker: false, images: 0, boucles: 0, vues: 0, erreur: "" }, mort = false, tr = null, son = null, ac = null, gain = null, ouvrier = null, envoi = null, voie = null, nom = (S.ALPH[l.a].num + "-" + S.nettoyer(l.t).replace(/ /g, "-")) || "lettre";
  zone.innerHTML = '<div class="vs"><div class="vs-ecran" role="img"><canvas></canvas></div><div class="vs-pupitre"><p class="vs-info" role="status">Le contour se calcule…</p>' +
    '<label class="vs-regle"><span>Vitesse du faisceau</span><input type="range" class="vs-v" min="0" max="100" value="100"><output></output></label><label class="vs-regle"><span>Rémanence</span><input type="range" class="vs-r" min="0" max="100" value="22"><output></output></label><label class="vs-regle"><span>Volume</span><input type="range" class="vs-g" min="0" max="100" value="30"><output></output></label>' +
    '<div class="actions"><button type="button" class="bouton bouton-plein vs-son" disabled>▶ Entendre le contour</button><button type="button" class="bouton vs-wav" disabled>Son (WAV)</button><button type="button" class="bouton vs-svg" disabled>Tracé (SVG)</button></div></div></div>';
  function q(s) { return zone.querySelector(".vs-" + s); }
  var cv = zone.querySelector("canvas"), ecran = q("ecran"), v = q("v"), r = q("r"), g = q("g"), b = q("son"), info = q("info"), W = 0; ecran.setAttribute("aria-label", "Contour lumineux de " + l.titre);
  function recu(m) { etat.images = m.images; etat.vue = m.vue; }
  function vit() { return 0.2 * Math.pow(250, v.value / 100); } function rem() { return 0.05 * Math.pow(80, r.value / 100); }
  function regler() {
    var x = vit(), y = rem(); v.nextElementSibling.textContent = (x < 10 ? x.toFixed(1).replace(".", ",") : Math.round(x)) + (x < 2 ? "\xa0tour/s" : "\xa0tours/s"); r.nextElementSibling.textContent = y.toFixed(2).replace(".", ",") + "\xa0s"; g.nextElementSibling.textContent = g.value + "\xa0%"; if (gain) gain.gain.value = g.value / 100 * 0.5;
    if (envoi) envoi({ o: { vitesse: x, remanence: y, fixe: S.reduit(), vue: l.v || 0, c1: S.lumineux(l.c1), c2: "#e6ffec" } });
  }
  [v, r, g].forEach(function (x) { x.addEventListener("input", regler); }); regler();
  function mesure() { var c = Math.round(ecran.clientWidth * Math.min(window.devicePixelRatio || 1, 1.5)); if (envoi && c && c !== W) { W = c; envoi({ taille: [c, c] }); } }
  var ro = new ResizeObserver(mesure); ro.observe(ecran);
  function demarrer() {
    if (window.CAPACITES && CAPACITES.horsEcran) try { // hors du fil principal : la page peut travailler, le faisceau ne saute pas
      var u = URL.createObjectURL(new Blob(["var moteur=null;" + faisceau + ";onmessage=function(e){if(e.data.cv)moteur=faisceau(e.data.cv,function(m){postMessage(m)});else moteur(e.data)}"], { type: "text/javascript" })); ouvrier = new Worker(u);
      var off = cv.transferControlToOffscreen(); ouvrier.onmessage = function (e) { recu(e.data); }; ouvrier.postMessage({ cv: off }, [off]); envoi = function (m) { ouvrier.postMessage(m); }; etat.worker = true;
    } catch (e) { if (ouvrier) ouvrier.terminate(); ouvrier = null; envoi = null; var c2 = D.createElement("canvas"); cv.replaceWith(c2); cv = c2; }
    if (!envoi) envoi = faisceau(cv, recu);
    envoi({ vues: tr.vues.map(function (x) { return { P: x.P, on: x.on, ms: x.ms }; }) }); mesure(); regler();
  }
  function couper() { if (son) { try { son.stop(); } catch (e) { /* déjà arrêté */ } son = null; } etat.joue = false; b.textContent = "▶ Entendre le contour"; b.setAttribute("aria-pressed", "false"); }
  b.addEventListener("click", function () {
    if (son) return couper(); D.querySelectorAll("audio").forEach(function (a) { a.pause(); }); ac = ac || new AudioContext(); if (ac.state === "suspended") ac.resume(); if (!gain) { gain = ac.createGain(); gain.connect(ac.destination); }
    var t = ac.createBuffer(2, voie[0].length, CADENCE); t.copyToChannel(voie[0], 0); t.copyToChannel(voie[1], 1); son = ac.createBufferSource(); son.buffer = t; son.loop = true; son.connect(gain); regler(); son.start(); etat.joue = true; b.textContent = "❚❚ Couper le son"; b.setAttribute("aria-pressed", "true");
  });
  q("wav").addEventListener("click", function () { var n = voie[0].length, f = Math.max(1, Math.ceil(3 * CADENCE / n)), c = voie.map(function (x) { var y = new Float32Array(n * f); for (var i = 0; i < f; i++) y.set(x, i * n); return y; }); telecharger(wav(c, CADENCE), "audio/wav", "vectorscope-" + nom + ".wav"); });
  q("svg").addEventListener("click", function () { telecharger(svg(tr.vues[Math.min(l.v || 0, tr.vues.length - 1)], tr.w, tr.h, l.c1), "image/svg+xml", "contour-" + nom + ".svg"); });
  function lire() {
    window.GIF.lettre(l).then(function (gif) { return new Promise(function (ok) { setTimeout(function () { ok(gif); }, 0); }); }).then(function (gif) {
      if (mort) return; tr = tracer(gif); voie = voies(tr); etat.vues = tr.vues.length; etat.boucles = tr.vues[Math.min(l.v || 0, tr.vues.length - 1)].boucles.length; demarrer(); etat.pret = true; [b, q("wav"), q("svg")].forEach(function (x) { x.disabled = false; });
      info.textContent = l.titre + " ·\xa0" + etat.boucles + (etat.boucles > 1 ? " contours" : " contour") + ", " + POINTS + " points par tour, " + (etat.vues > 1 ? etat.vues + " vues" : "une seule vue");
    }).catch(function (e) { if (mort) return; etat.erreur = e.name || "erreur"; info.textContent = e.name === "PaquetManquant" ? e.message : "Le contour de cette image n’a pas pu être calculé."; });
  }
  if (window.GIF) lire(); else S.script(S.R + "_site/gif.js", function (ok) { if (ok) lire(); else { etat.erreur = "gif.js"; info.textContent = "_site/gif.js est introuvable."; } });
  function theme() { regler(); } var calme = matchMedia("(prefers-reduced-motion: reduce)"); calme.addEventListener("change", theme); D.addEventListener("palier", theme); D.addEventListener("ambiance", theme); D.addEventListener("son", pause); function pause() { if (son && D.querySelector(".piste.joue")) couper(); }
  return { etat: etat, trace: function () { return tr; }, detruire: function () { mort = true; couper(); if (ac) ac.close(); ro.disconnect(); calme.removeEventListener("change", theme); D.removeEventListener("palier", theme); D.removeEventListener("ambiance", theme); D.removeEventListener("son", pause); if (ouvrier) ouvrier.terminate(); else if (envoi) envoi({ o: { pause: true } }); zone.textContent = ""; } };
};

/* ---- la page du poste : choisir une lettre */
var hote = D.getElementById("vectorscope"); if (!hote) return;
if (!S.lettre(0)) { hote.textContent = S.MANQUE; return; }
hote.innerHTML = '<div class="vs-choix panneau"><label class="champ">Alphabet <select class="vs-alpha"></select></label><label class="champ">Lettre <select class="vs-lettre"></select></label><button type="button" class="mini vs-hasard">⚄ Une autre</button><a class="mini vs-fiche" href="#">↗ Sa fiche</a></div><div class="vs-zone"></div>';
var sa = hote.querySelector(".vs-alpha"), sl = hote.querySelector(".vs-lettre"), lien = hote.querySelector(".vs-fiche"), zone = hote.querySelector(".vs-zone");
sa.innerHTML = S.ALPH.map(function (a) { return '<option value="' + a.a + '">' + a.num + " ·\xa0" + S.esc(a.nom) + "</option>"; }).join("");
function poser(i, ecrire) {
  var l = S.lettre(i), a = S.ALPH[l.a], t = []; for (var k = 0; k < a.nb; k++) t.push(S.lettre(a.debut + k)); t.sort(function (x, y) { return x.p - y.p; });
  sa.value = l.a; sl.innerHTML = t.map(function (x) { return '<option value="' + x.i + '">' + S.esc(x.t) + "</option>"; }).join(""); sl.value = i; lien.href = S.lien(l); lien.setAttribute("data-voir", ""); lien.setAttribute("data-i", i);
  if (api.poste) api.poste.detruire(); api.poste = api.monter(zone, l); api.lettre = i; if (ecrire) history.replaceState(null, "", "#i" + (i + 1));
}
sa.addEventListener("change", function () { var a = S.ALPH[+sa.value], car = S.lettre(api.lettre).car, i = a.debut; for (var k = 0; k < a.nb; k++) if (S.sansAccent(S.lettre(a.debut + k).car) === S.sansAccent(car)) i = a.debut + k; poser(i, true); });
sl.addEventListener("change", function () { poser(+sl.value, true); }); hote.querySelector(".vs-hasard").addEventListener("click", function () { poser(Math.floor(Math.random() * S.N), true); });
function ancre() { var m = /^#i(\d+)$/.exec(location.hash), i = m ? m[1] - 1 : -1; if (!S.lettre(i)) { var R = window.REMARQUABLES || [0]; i = R[new Date().getDate() * 11 % R.length]; } if (i !== api.lettre) poser(i); }
addEventListener("hashchange", ancre); ancre();
})();
