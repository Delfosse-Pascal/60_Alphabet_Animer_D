/* Phosphorama : lire les vues d'un GIF, pixel par pixel. window.GIF, sans dépendance.
   GIF.lire(octets) → {w, h, ms, vues: [{px: RGBA composé, ms}]}
   GIF.lettre(l) → promesse {b64, w, h, ms, vues} pour une lettre de SITE, tirée de paquets/NN.js */
(function () {
"use strict";
var LONG = 4096; // un code LZW tient sur 12 bits

function octets(b64) { var s = atob(b64), o = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; }

/* ------------------------------ lecture */
// Remplit `ix` (un indice de couleur par pixel) ; rend le nombre de pixels lus, moindre si le fichier est coupé
function delzw(o, p, ix) {
  var taille = o[p++], efface = 1 << taille, fin = efface + 1, larg = taille + 1, libre = fin + 1, av = -1, premier = 0, acc = 0, bits = 0, n = 0, bloc = 0, code, c, h;
  var pere = delzw.pere, car = delzw.car, pile = delzw.pile;
  for (c = 0; c < efface; c++) { pere[c] = -1; car[c] = c; }
  for (;;) {
    while (bits < larg) {
      if (!bloc) { bloc = o[p++]; if (!bloc) return n; } // bloc vide ou fin du fichier (undefined)
      if (p >= o.length) return n;
      acc |= o[p++] << bits; bits += 8; bloc--;
    }
    code = acc & ((1 << larg) - 1); acc >>>= larg; bits -= larg;
    if (code === efface) { larg = taille + 1; libre = fin + 1; av = -1; continue; }
    if (code === fin || code > libre || (code === libre && av < 0)) return n; // code impossible : la suite est corrompue
    h = 0; c = code;
    if (code === libre) { pile[h++] = premier; c = av; }
    while (c >= 0) { pile[h++] = car[c]; c = pere[c]; }
    premier = pile[h - 1];
    if (av >= 0 && libre < LONG) { pere[libre] = av; car[libre] = premier; libre++; if (libre === 1 << larg && larg < 12) larg++; }
    av = code;
    while (h && n < ix.length) ix[n++] = pile[--h];
    if (n >= ix.length) return n;
  }
}
delzw.pere = new Int16Array(LONG + 1); delzw.car = new Uint8Array(LONG + 1); delzw.pile = new Uint8Array(LONG + 2);

function sauter(o, p) { while (p < o.length && o[p]) p += o[p] + 1; return p + 1; } // suite de sous-blocs jusqu'au bloc vide

function lire(o) {
  if (!o || o.length < 13 || o[0] !== 71 || o[1] !== 73 || o[2] !== 70) throw new Error("Ce fichier n’est pas un GIF");
  var u16 = function (q) { return o[q] | o[q + 1] << 8; }, w = u16(6), h = u16(8), p = 13, globale = -1, toile = new Uint8ClampedArray(w * h * 4), vues = [], ctl = null;
  if (o[10] & 128) { globale = p; p += 3 << (o[10] & 7) + 1; }
  while (p < o.length) {
    var genre = o[p++];
    if (genre === 0x21) {
      if (o[p] === 0xf9) ctl = { eff: o[p + 2] >> 2 & 7, tr: o[p + 2] & 1 ? o[p + 5] : -1, d: u16(p + 3) * 10 };
      p = sauter(o, p + 1); continue;
    }
    if (genre !== 0x2c) break; // fin du fichier, ou octets parasites : les navigateurs s'arrêtent là aussi
    var x0 = u16(p), y0 = u16(p + 2), lw = u16(p + 4), lh = u16(p + 6), f = o[p + 8], table = globale, avant = null, ix, lus, x, y, i, t, d, q;
    p += 9; if (f & 128) { table = p; p += 3 << (f & 7) + 1; }
    if (p >= o.length || !lw || !lh) break;
    ix = new Uint8Array(lw * lh); lus = delzw(o, p, ix); p = sauter(o, p + 1);
    if (lus < ix.length && vues.length) break; // vue tronquée : les précédentes suffisent
    ctl = ctl || { eff: 0, tr: -1, d: 0 };
    if (ctl.eff === 3) avant = toile.slice();
    var rang = f & 64 ? entrelace(lh) : null;
    for (i = 0; i < lus; i++) {
      t = ix[i]; if (t === ctl.tr || table < 0) continue;
      y = i / lw | 0; x = x0 + i - y * lw; y = y0 + (rang ? rang[y] : y); if (x >= w || y >= h) continue;
      d = (y * w + x) * 4; q = table + t * 3; toile[d] = o[q]; toile[d + 1] = o[q + 1]; toile[d + 2] = o[q + 2]; toile[d + 3] = 255;
    }
    vues.push({ px: toile.slice(), ms: ctl.d <= 10 ? 100 : ctl.d }); // 0 ou 10 ms : 100 ms, comme les navigateurs
    if (ctl.eff === 2) for (y = y0; y < Math.min(h, y0 + lh); y++) toile.fill(0, (y * w + x0) * 4, (y * w + Math.min(w, x0 + lw)) * 4);
    else if (avant) toile = avant;
    ctl = null;
  }
  if (!vues.length) throw new Error("Ce GIF ne contient aucune vue lisible");
  return { w: w, h: h, vues: vues, ms: vues.length > 1 ? vues.reduce(function (s, v) { return s + v.ms; }, 0) : 0 };
}
function entrelace(h) { var r = []; [[0, 8], [4, 8], [2, 4], [1, 2]].forEach(function (a) { for (var y = a[0]; y < h; y += a[1]) r.push(y); }); return r; }

/* ------------------------------ paquets : les octets d'une lettre du site */
var enCours = {};
function lettre(l) {
  var S = window.SITE, a = S.ALPH[l.a], num = a.num;
  enCours[num] = enCours[num] || new Promise(function (oui, non) {
    if (window.PAQUETS && window.PAQUETS[num]) return oui();
    S.script(S.chemin("_site/paquets/" + num + ".js"), function () {
      if (window.PAQUETS && window.PAQUETS[num]) return oui();
      delete enCours[num]; // un nouvel essai reste possible après le calcul des paquets
      var e = new Error("Les images de «\xa0" + a.nom + "\xa0» ne sont pas prêtes\xa0: lancez python _site/paquets.py"); e.name = "PaquetManquant"; non(e);
    });
  });
  return enCours[num].then(function () { var b64 = window.PAQUETS[num][l.r], g = lire(octets(b64)); g.b64 = b64; return g; });
}

window.GIF = { octets: octets, lire: lire, lettre: lettre };
})();
