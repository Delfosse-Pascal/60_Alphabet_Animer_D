/* Phosphorama — la bande : un message perforé en code Baudot (ITA2), écrit avec les vraies lettres, joué en deux notes (45,45 bauds, 2125 et 2295 Hz) et relu depuis un fichier son.
   EFFETS.bande : coder(texte) → codes ; decoder(codes) → texte ; signal(codes, cadence) → son ; relire(son, cadence) → codes. Ces quatre fonctions sont pures, essayées à part. */
(function () {
"use strict";
var D = document, S = window.SITE, E = window.EFFETS = window.EFFETS || {};
var LETTRES = "\0E\nA SIU\rDRJNFCKTZLWHYPQOBG\x0eMXV\x0f", CHIFFRES = "\x003\n- '87\r\x054\x07,!:(5+)2£6019?&\x0e./=\x0f", FIGS = 27, LTRS = 31, ESPACE = 4; // l'indice est le code : trou 1 = 1, trou 2 = 2, trou 3 = 4…
var BAUD = 45.45, MARQUE = 2125, REPOS = 2295, SIGNE = 7.5 / BAUD, AMORCE = 0.4;
console.assert(LETTRES.length === 32 && CHIFFRES.length === 32 && LETTRES[16] === "T" && CHIFFRES[1] === "3", "bande.js : tables");

function propre(t) { return String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘]/g, "'").replace(/œ/gi, "OE").replace(/æ/gi, "AE").replace(/[«»"]/g, "").toUpperCase(); }
function coder(t) { // les signes absents du code deviennent un espace
  var r = [], haut = false; propre(t).split("").forEach(function (c) {
    var l = c === " " ? ESPACE : LETTRES.indexOf(c), f = l < 1 ? CHIFFRES.indexOf(c) : -1; if (/[\0-\x1f]/.test(c)) l = ESPACE; if (l === ESPACE || l < 1 && f < 1) return r.push(ESPACE);
    if (f > 0 !== haut) { haut = !haut; r.push(haut ? FIGS : LTRS); } r.push(f > 0 ? f : l);
  }); return r;
}
function decoder(codes) { var haut = false, t = ""; codes.forEach(function (k) { if (k === FIGS) haut = true; else if (k === LTRS) haut = false; else { var c = (haut ? CHIFFRES : LETTRES)[k]; t += k === ESPACE ? " " : c < " " ? "" : c; } }); return t; }
function signal(codes, sr) { // départ, cinq trous, arrêt d'un bit et demi ; la phase ne saute jamais, donc aucun clic
  var n = Math.ceil((AMORCE * 2 + codes.length * SIGNE) * sr), s = new Float32Array(n), ph = 0; for (var i = 0; i < n; i++) {
    var t = i / sr - AMORCE, k = Math.floor(t / SIGNE), haut = true; if (t >= 0 && k < codes.length) { var b = Math.floor((t - k * SIGNE) * BAUD); haut = b === 0 ? false : b > 5 ? true : !!(codes[k] >> b - 1 & 1); }
    ph += 2 * Math.PI * (haut ? MARQUE : REPOS) / sr; s[i] = 0.5 * Math.sin(ph) * Math.min(1, i / (0.02 * sr), (n - i) / (0.02 * sr));
  } return s;
}
function relire(s, sr) { // compare l'énergie des deux notes sur une fenêtre glissante, puis cherche les bits de départ
  var pas = Math.max(1, Math.floor(sr / 2000)), fen = Math.round(sr / BAUD * 0.62), n = Math.floor((s.length - fen) / pas), d = new Float32Array(Math.max(0, n)), force = new Float32Array(Math.max(0, n)), max = 0, i, k;
  function glisser(f) { var c = 0, q = 0, w = 2 * Math.PI * f / sr, r = new Float32Array(Math.max(0, n)); for (i = 0; i < n * pas + fen && i < s.length; i++) { c += s[i] * Math.cos(w * i); q += s[i] * Math.sin(w * i); if (i >= fen) { c -= s[i - fen] * Math.cos(w * (i - fen)); q -= s[i - fen] * Math.sin(w * (i - fen)); } if (i >= fen - 1 && (i - fen + 1) % pas === 0) { k = (i - fen + 1) / pas; if (k < n) r[k] = c * c + q * q; } } return r; }
  var a = glisser(MARQUE), b = glisser(REPOS); for (i = 0; i < n; i++) { force[i] = a[i] + b[i]; max = Math.max(max, force[i]); d[i] = a[i] - b[i]; }
  var bit = sr / BAUD / pas, codes = [], seuil = max * 0.08; i = 1;
  while (i < n - bit * 6) {
    if (d[i] < 0 && d[i - 1] >= 0 && force[i] > seuil) { // passage à la note basse : le départ d'un signe
      var o = i + bit * 0.5, v = 0, j; if (d[Math.round(o)] < 0) { for (j = 0; j < 5; j++) if (d[Math.round(o + bit * (j + 1))] > 0) v |= 1 << j; if (d[Math.round(Math.min(n - 1, o + bit * 6))] > 0) { codes.push(v); i = Math.round(i + bit * 6.6); continue; } }
    } i++;
  } return codes;
}
var api = E.bande = { coder: coder, decoder: decoder, signal: signal, relire: relire };
var hote = D && D.getElementById("bande"); if (!S || !hote) return;
if (!S.lettre(0)) { hote.textContent = S.MANQUE; return; }

/* ---- le poste */
hote.innerHTML = '<div class="bd-saisie panneau"><label class="bd-champ"><span>Votre message</span><input type="text" maxlength="48" autocomplete="off" spellcheck="false"></label><label class="champ">Alphabet <select><option value="-1">Tous mélangés</option>' + S.ALPH.map(function (a) { return '<option value="' + a.a + '">' + a.num + " ·\xa0" + S.esc(a.nom) + "</option>"; }).join("") + '</select></label><button type="button" class="mini bd-autres">⚄ D’autres lettres</button></div>' +
  '<div class="bd-machine"><div class="bd-piste" tabindex="-1"><div class="bd-ruban" role="group" aria-label="La bande perforée : flèches pour se déplacer, Entrée pour percer ou reboucher"></div><i class="bd-tete" aria-hidden="true"></i></div></div><p class="bd-lu" role="status"></p>' +
  '<div class="actions bd-actions"><button type="button" class="bouton bouton-plein bd-jouer">▶ Transmettre</button><button type="button" class="bouton bd-wav">Enregistrer le son (WAV)</button><label class="bouton bd-ouvrir"><input type="file" accept="audio/*,.wav" class="visuellement-cache">Relire un enregistrement</label><label class="bd-vol">Volume <input type="range" min="0" max="100" value="25"></label></div>' +
  '<details class="bd-code panneau"><summary>Lire la bande</summary><p>Chaque colonne est un signe : cinq places de trou, et un petit trou d’entraînement qui ne compte pas. Un signe spécial, « 1 2 3 », annonce les chiffres ; « A B C » ramène les lettres. Cliquez sur un trou pour le percer ou le reboucher : le message change aussitôt.</p><p>Le code n’a ni minuscules ni accents. « É » devient « E » ; un signe inconnu devient un espace.</p></details>';
function q(s) { return hote.querySelector(s); }
var champ = q(".bd-champ input"), choix = q("select"), ruban = q(".bd-ruban"), piste = q(".bd-piste"), lu = q(".bd-lu"), jouer = q(".bd-jouer"), vol = q(".bd-vol input"), fichier = q("input[type=file]"), codes = [], tour = 0, col = 0, ligne = 0;
var PAR = {}; for (var i = 0; i < S.N; i++) { var c0 = S.sansAccent(S.lettre(i).car).toUpperCase(); (PAR[c0] = PAR[c0] || []).push(i); }
function image(c, k) { // la lettre dans l'alphabet choisi ; absente, dans un autre
  var l = PAR[c] || [], a = +choix.value, m = l.filter(function (i) { return S.lettre(i).a === a; }); if (!l.length) return null; return S.lettre(m.length ? m[(k + tour) % m.length] : l[(k * 17 + tour * 29 + 5) % l.length]);
}
function dessiner() {
  var haut = false, nb = 0; ruban.innerHTML = codes.map(function (v, k) {
    var c = "", mot = ""; if (v === FIGS) { haut = true; mot = "1 2 3"; } else if (v === LTRS) { haut = false; mot = "A B C"; } else c = v === ESPACE ? " " : (haut ? CHIFFRES : LETTRES)[v];
    if (c && c < " ") { mot = v === 2 || v === 8 ? "↵" : v === 0 ? "vide" : "?"; c = ""; } var l = c && c !== " " ? image(c, nb++) : null, t = "";
    for (var b = 0; b < 5; b++) t += (b === 2 ? '<i class="bd-entrain"></i>' : "") + '<button type="button" class="bd-trou" tabindex="' + (k === col && b === ligne ? 0 : -1) + '" data-k="' + k + '" data-b="' + b + '" aria-pressed="' + !!(v >> b & 1) + '" aria-label="Signe ' + (k + 1) + ", trou " + (b + 1) + '"></button>';
    return '<div class="bd-col">' + (l ? '<a class="bd-lettre ' + S.ALPH[l.a].fond + '" data-voir data-i="' + l.i + '" href="' + S.esc(S.lien(l)) + '" aria-label="' + S.esc(l.titre) + '" tabindex="-1"><img src="' + S.esc(S.src(l)) + '" alt=""></a>' : '<span class="bd-lettre bd-muet">' + (c === " " ? "␣" : S.esc(mot || c)) + "</span>") + '<div class="bd-trous">' + t + "</div></div>";
  }).join(""); var t = decoder(codes); api.texte = t; api.codes = codes.slice(); lu.textContent = codes.length ? "La bande dit : « " + t + " »  ·  " + codes.length + (codes.length > 1 ? " signes, " : " signe, ") + S.duree(codes.length * SIGNE) : "La bande est vierge : écrivez un message."; jouer.disabled = q(".bd-wav").disabled = !codes.length;
}
function ecrire(t, garder) { arreter(); codes = coder(t.slice(0, 48)); col = ligne = 0; if (!garder) champ.value = t; dessiner(); }
champ.addEventListener("input", function () { ecrire(champ.value, true); });
choix.addEventListener("change", function () { dessiner(); history.replaceState(null, "", +choix.value < 0 ? "#" : "#a=" + S.ALPH[+choix.value].num); }); q(".bd-autres").addEventListener("click", function () { tour++; if (+choix.value >= 0) choix.value = Math.floor(Math.random() * S.ALPH.length); dessiner(); });
function trou(k, b) { return ruban.querySelector('[data-k="' + k + '"][data-b="' + b + '"]'); }
function percer(k, b) { arreter(); codes[k] ^= 1 << b; col = k; ligne = b; dessiner(); champ.value = decoder(codes); trou(k, b).focus({ preventScroll: true }); }
ruban.addEventListener("click", function (e) { var t = e.target.closest(".bd-trou"); if (t) percer(+t.getAttribute("data-k"), +t.getAttribute("data-b")); });
ruban.addEventListener("keydown", function (e) {
  var t = e.target.closest(".bd-trou"), d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]; if (!t || !d && e.key !== "Home" && e.key !== "End") return; e.preventDefault(); t.tabIndex = -1;
  col = e.key === "Home" ? 0 : e.key === "End" ? codes.length - 1 : Math.max(0, Math.min(codes.length - 1, col + d[0])); if (d) ligne = Math.max(0, Math.min(4, ligne + d[1])); t = trou(col, ligne); t.tabIndex = 0; t.focus(); t.scrollIntoView({ block: "nearest", inline: "nearest" });
});

/* ---- transmettre : la tête de lecture suit l'horloge du son */
var ac = null, son = null, gain = null, raf = 0;
function arreter() { if (!son) return; son.onended = null; try { son.stop(); } catch (e) { /* déjà fini */ } fini(); }
function fini() { son = null; api.joue = false; cancelAnimationFrame(raf); hote.classList.remove("bd-active"); ruban.querySelectorAll(".lue").forEach(function (c) { c.classList.remove("lue"); }); jouer.textContent = "▶ Transmettre"; }
jouer.addEventListener("click", function () {
  if (son) return arreter(); if (!codes.length) return; D.querySelectorAll("audio").forEach(function (a) { a.pause(); }); ac = ac || new AudioContext(); if (ac.state === "suspended") ac.resume();
  var s = signal(codes, ac.sampleRate), b = ac.createBuffer(1, s.length, ac.sampleRate), t0, vu = -1, cols = ruban.children; b.copyToChannel(s, 0); gain = gain || ac.createGain(); gain.gain.value = vol.value / 100 * 0.6; gain.connect(ac.destination); son = ac.createBufferSource(); son.buffer = b; son.connect(gain); son.onended = fini; t0 = ac.currentTime + 0.05; son.start(t0); api.joue = true; hote.classList.add("bd-active"); jouer.textContent = "❚❚ Arrêter";
  (function suivre() { if (!son) return; var k = Math.floor((ac.currentTime - t0 - AMORCE) / SIGNE); if (k !== vu && cols[k]) { if (cols[vu]) cols[vu].classList.remove("lue"); vu = api.lue = k; cols[k].classList.add("lue"); piste.scrollTo({ left: cols[k].offsetLeft + cols[k].offsetWidth / 2 - piste.clientWidth / 2, behavior: S.reduit() ? "instant" : "smooth" }); } raf = requestAnimationFrame(suivre); })();
});
vol.addEventListener("input", function () { if (gain) gain.gain.value = vol.value / 100 * 0.6; });
function wav(s, sr) { // 16 bits, une voie
  var b = new ArrayBuffer(44 + s.length * 2), d = new DataView(b); [["RIFF", 0], ["WAVE", 8], ["fmt ", 12], ["data", 36]].forEach(function (x) { for (var i = 0; i < 4; i++) d.setUint8(x[1] + i, x[0].charCodeAt(i)); });
  d.setUint32(4, 36 + s.length * 2, true); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, sr, true); d.setUint32(28, sr * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); d.setUint32(40, s.length * 2, true); for (var i = 0; i < s.length; i++) d.setInt16(44 + i * 2, Math.round(s[i] * 32767), true); return b;
} api.wav = wav;
q(".bd-wav").addEventListener("click", function () { var a = D.createElement("a"), nom = "bande-" + (S.nettoyer(api.texte).replace(/ /g, "-").slice(0, 30) || "message") + ".wav", u = URL.createObjectURL(new Blob([wav(signal(codes, 22050), 22050)], { type: "audio/wav" })); a.href = u; a.download = nom; a.click(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); S.toast("Enregistré : " + nom); });
var LONG = "Cet enregistrement dépasse deux minutes";
api.ouvrir = function (tampon) { // un son → un message ; rien n'est envoyé nulle part
  ac = ac || new AudioContext(); return ac.decodeAudioData(tampon).then(function (b) { if (b.duration > 120) throw new Error("trop long"); var r = relire(b.getChannelData(0), b.sampleRate).slice(0, 96), t = decoder(r); if (!t.trim()) throw new Error("rien"); arreter(); codes = r; col = ligne = 0; champ.value = t.slice(0, 48); dessiner(); S.toast("Message relu : " + t); return t; })
    .catch(function (e) { S.toast(e.message === "trop long" ? LONG : "Aucun message de téléscripteur dans ce fichier"); return ""; });
};
fichier.addEventListener("change", function () { // la durée est lue avant le décodage : une heure de son décodée tiendrait un gigaoctet
  var f = fichier.files[0], u = f && URL.createObjectURL(f), a = f && new Audio(); fichier.value = ""; if (!f) return;
  a.onloadedmetadata = a.onerror = function (e) { var long = e.type !== "error" && a.duration > 120 && a.duration < Infinity; a.onloadedmetadata = a.onerror = null; a.removeAttribute("src"); URL.revokeObjectURL(u); if (long) return S.toast(LONG); f.arrayBuffer().then(api.ouvrir, function () { S.toast("Ce fichier ne se lit pas"); }); };
  a.preload = "metadata"; a.src = u;
});
function ancre() { var m = /^#a=(\d+)$/.exec(location.hash), a = m && S.ALPH.filter(function (x) { return x.num === m[1]; })[0]; choix.value = a ? a.a : -1; dessiner(); }
addEventListener("hashchange", ancre); ecrire("BONSOIR 2084"); ancre();
})();
