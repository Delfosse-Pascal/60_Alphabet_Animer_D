/* Phosphorama — la régie : un mur de tubes cathodiques, un par image, dans #regie (WebGL2, repli canvas 2D). Une touche allume tous les tubes d'une lettre ; un mot tapé s'affiche en grosses lettres dont chaque point est un tube.
   EFFETS.regie : {pret, rendu, mode, nb, ecrire(texte), lettre(signe), montrer(liste | null), ranger(nom), zoomer(f), plein(oui), position(i), etat()} */
(function () {
"use strict";
var D = document, H = D.documentElement, S = window.SITE, E = window.EFFETS = window.EFFETS || {}, hote = D.getElementById("regie");
if (!S || !hote || !(window.MODULES || {}).regie) return;
var N = S.N, reduit = S.reduit, SALLE = hote.getAttribute("data-vue") === "salle", api = E.regie = { pret: false, rendu: "", mode: "repos", nb: N, images: 0 };
if (!S.lettre(0)) { hote.textContent = S.MANQUE; return; }
var RANGS = [["couleur", "Par couleur"], ["alphabet", "Par alphabet"], ["lettre", "De A à Z"], ["cadence", "Par cadence"], ["ressemblance", "Par ressemblance"]];
hote.innerHTML = '<div class="rg-scene" tabindex="0" role="application" aria-label="Le mur de tubes" aria-describedby="rg-aide"><canvas class="rg-mur" aria-hidden="true"></canvas><div class="rg-vifs" aria-hidden="true"></div><p class="rg-info" aria-live="polite">Les tubes chauffent…</p></div>' +
  '<div class="rg-barre"><label class="rg-champ"><span>Écrire sur le mur</span><input type="text" maxlength="24" autocomplete="off" spellcheck="false" placeholder="BONSOIR"></label><button type="button" class="mini" data-rg="effacer" hidden>✕ Effacer</button>' +
  '<div class="filtres" role="group" aria-label="Ranger les tubes">' + RANGS.map(function (r, k) { return '<button type="button" class="filtre" data-rang="' + r[0] + '" aria-pressed="' + !k + '">' + r[1] + "</button>"; }).join("") + "</div>" +
  '<div class="rg-loupe" role="group" aria-label="Zoom"><button type="button" class="mini" data-rg="moins" aria-label="Dézoomer">−</button><button type="button" class="mini" data-rg="plus" aria-label="Zoomer">+</button>' + (SALLE ? '<button type="button" class="mini" data-rg="ecran">⛶ Plein écran</button>' : "") + '</div></div><p class="rg-aide" id="rg-aide"></p>';
hote.querySelector(".rg-aide").textContent = hote.getAttribute("data-aide") || "";
function q(s) { return hote.querySelector(s); }
var scene = q(".rg-scene"), cv = q("canvas"), vifs = q(".rg-vifs"), info = q(".rg-info"), champ = q("input"), effacer = q("[data-rg=effacer]");

/* ---- les lettres faites de tubes : 5 × 7 points, une ligne par chiffre en base 32 */
var POINTS = {}; "AehhhvhhBuhhuhhuCehgggheDsihhhisEvgguggvFvggugggGehgnhhfHhhhvhhhIe44444eJ72222icKhikokihLggggggvMhrllhhhNhhpljhhOehhhhhePuhhugggQehhhlidRuhhukihSfgge11uTv444444UhhhhhheVhhhhha4WhhhlllaXhha4ahhYhhha444Zv1248gv".replace(/([A-Z])([0-9a-v]{7})/g, function (_, c, l) { POINTS[c] = l; });
[["0", "ehjlphe"], ["1", "4c4444e"], ["2", "eh1248v"], ["3", "v2421he"], ["4", "26aiv22"], ["5", "vgu11he"], ["6", "68guhhe"], ["7", "v124888"], ["8", "ehhehhe"], ["9", "ehhf12c"], ["!", "4444004"], ["?", "eh12404"], [".", "00000cc"], [",", "0000c48"], ["'", "c480000"], ["-", "000v000"], [":", "0cc0cc0"], ["+", "044v440"], ["&", "cik8lid"]].forEach(function (x) { POINTS[x[0]] = x[1]; });
function propre(t) { return S.sansAccent(String(t).replace(/[’‘]/g, "'").replace(/œ/gi, "oe").replace(/æ/gi, "ae")).toUpperCase().split("").filter(function (c) { return POINTS[c] || c === " "; }).join("").replace(/ +/g, " ").trim().slice(0, 24); }
function couper(mots, max) { var l = [""]; mots.forEach(function (m) { var f = l[l.length - 1]; if (f && f.length + 1 + m.length > max) l.push(m); else l[l.length - 1] = f ? f + " " + m : m; }); return l; }

/* ---- les places : x, y (centre), côté, lumière ; en pixels de la scène */
var L = [], CARS = {}, W = 0, Ht = 0, DE = new Float32Array(N * 4), VERS = new Float32Array(N * 4), ordre = [], choisis = [], rang = "couleur", grilles = {}, texte = "", retard = new Float32Array(N), cote0 = 20;
for (var i = 0; i < N; i++) { var l = S.lettre(i), c0 = S.sansAccent(l.car).toUpperCase(); L.push(l); (CARS[c0] = CARS[c0] || []).push(i); ordre.push(i); }
function teinte(h) { var c = S.hexRgb(h), M = Math.max.apply(0, c), m = Math.min.apply(0, c), d = M - m; return d < 26 ? 10 + M / 255 : ((M === c[0] ? (c[1] - c[2]) / d + 6 : M === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4) % 6); }
function suite(nom, cols) { // l'ordre des images, case par case, ligne après ligne
  if (nom === "ressemblance") { // colonnes par x, puis chaque colonne par y : deux tubes voisins se ressemblent
    var lig = Math.ceil(N / cols), t = ordre0().sort(function (a, b) { return L[a].x - L[b].x; }), g = []; t.forEach(function (_, k) { g.push(-1); });
    for (var c = 0, k = 0; c < cols; c++) { var n = Math.min(lig, Math.floor((N - 1 - c) / cols) + 1), col = t.slice(k, k + n).sort(function (a, b) { return L[a].y - L[b].y; }); k += n; col.forEach(function (i, r) { g[r * cols + c] = i; }); } return g;
  }
  if (!grilles[nom]) { var cle = { alphabet: function (i) { return i; }, lettre: function (i) { var x = L[i].car, s = S.sansAccent(x).toUpperCase().charCodeAt(0); return ({ maj: 0, min: 0, chiffre: 1000, signe: 2000 }[L[i].g] || 0) + s + i / 1e4; }, cadence: function (i) { return -L[i].ips * 1e4 + i; }, couleur: function (i) { return teinte(L[i].c1) * 1e4 + i / 1e4; } }[nom], v = L.map(function (_, i) { return cle(i); }); grilles[nom] = ordre0().sort(function (a, b) { return v[a] - v[b]; }); }
  return grilles[nom];
}
function ordre0() { return L.map(function (_, i) { return i; }); }
function placer() { // VERS : la place de chaque tube selon le mode
  var cols = Math.max(1, Math.round(Math.sqrt(N * W / Ht))), lig = Math.ceil(N / cols), pw = W / cols, ph = Ht / lig, s = cote0 = Math.min(pw, ph), g = suite(rang, cols), fort = choisis.length || api.mode === "mot", k;
  for (k = 0; k < N; k++) VERS.set([(k % cols + 0.5) * pw, (Math.floor(k / cols) + 0.5) * ph, s, api.mode === "mot" ? 0.1 : fort ? 0.2 : 1], g[k] * 4);
  api.grille = [cols, lig];
  if (api.mode === "mot") {
    var mots = texte.split(" "), best = null;
    for (var m = Math.max.apply(0, mots.map(function (x) { return x.length; })); m <= texte.length; m++) { var li = couper(mots, m), lon = Math.max.apply(0, li.map(function (x) { return x.length; })), p = Math.min(W * 0.95 / (lon * 6 - 1), (Ht - 70) * 0.95 / (li.length * 8 - 1), Ht / 11); if (!best || p > best.p) best = { p: p, l: li }; }
    var pris = new Set(), stock = {}, reste = ordre0().filter(function (i) { return texte.indexOf(S.sansAccent(L[i].car).toUpperCase()) < 0; }), P = best.p; choisis = []; tour++;
    var tirer = function (c) { stock[c] = stock[c] || (CARS[c] || []).slice().sort(function (a, b) { return (a * 7919 + tour * 131) % N - (b * 7919 + tour * 131) % N; }); var i; do i = stock[c].length ? stock[c].pop() : reste.length ? reste.splice((choisis.length * 37 + tour) % reste.length, 1)[0] : ordre.filter(function (x) { return !pris.has(x); })[0]; while (pris.has(i)); pris.add(i); return i; };
    best.l.forEach(function (ligne, r) { var x0 = (W - (ligne.length * 6 - 1) * P) / 2, y0 = (Ht - 50 - (best.l.length * 8 - 1) * P) / 2 + r * 8 * P;
      ligne.split("").forEach(function (c, n) { if (c === " ") return; for (var y = 0; y < 7; y++) { var b = parseInt(POINTS[c][y], 32); for (var x = 0; x < 5; x++) if (b >> 4 - x & 1) { var i = tirer(c); choisis.push(i); VERS.set([x0 + (n * 6 + x + 0.5) * P, y0 + (y + 0.5) * P, P * 1.02, 1.6], i * 4); } } }); });
    api.pas = P;
  } else if (choisis.length) {
    var rw = W * 0.94, rh = Ht - 96, n = choisis.length, best2 = 0, cc = 1; for (k = 1; k <= n; k++) { var t = Math.min(rw / k, rh / Math.ceil(n / k), 168); if (t > best2) { best2 = t; cc = k; } }
    var ll = Math.ceil(n / cc); choisis.forEach(function (i, k) { var r = Math.floor(k / cc), larg = r === ll - 1 ? n - r * cc : cc; VERS.set([W / 2 + (k % cc - (larg - 1) / 2) * best2, 20 + (rh - ll * best2) / 2 + (r + 0.5) * best2, best2 * 0.97, 1.15], i * 4); });
  }
}
var tour = 0;

/* ---- la caméra */
var Z = 1, cx = 0, cy = 0;
function borner() { cx = Math.max(W / 2 / Z, Math.min(W - W / 2 / Z, cx)); cy = Math.max(Ht / 2 / Z, Math.min(Ht - Ht / 2 / Z, cy)); scene.style.touchAction = Z > 1 ? "none" : ""; vifs.style.transform = "translate(" + (W / 2 - cx * Z) + "px," + (Ht / 2 - cy * Z) + "px) scale(" + Z + ")"; }
function zoomer(f, x, y) { var z = Math.max(1, Math.min(9, Z * f)); if (x == null) { x = W / 2; y = Ht / 2; } var mx = cx + (x - W / 2) / Z, my = cy + (y - Ht / 2) / Z; Z = z; cx = mx - (x - W / 2) / Z; cy = my - (y - Ht / 2) / Z; borner(); demander(); }
function sous(x, y) { // le tube sous un point de la scène
  var px = cx + (x - W / 2) / Z, py = cy + (y - Ht / 2) / Z, i, d, b = -1;
  for (i = 0; i < choisis.length; i++) { d = choisis[i] * 4; if (Math.abs(px - VERS[d]) < VERS[d + 2] / 2 && Math.abs(py - VERS[d + 1]) < VERS[d + 2] / 2) return choisis[i]; }
  if (choisis.length) return -1; // le reste du mur est en veille
  for (i = 0; i < N; i++) { d = i * 4; if (Math.abs(px - VERS[d]) < VERS[d + 2] / 2 && Math.abs(py - VERS[d + 1]) < VERS[d + 2] / 2) b = i; } return b;
}
function position(i) { var d = i * 4; return { x: W / 2 + (VERS[d] - cx) * Z, y: Ht / 2 + (VERS[d + 1] - cy) * Z, s: VERS[d + 2] * Z, l: VERS[d + 3] }; }

/* ---- WebGL2 : un rectangle par tube, le verre bombé est calculé */
var gl = null, pr = null, tampon = null, tex = null, A = null, im = null, sel = -1, tDebut = -1e9, DUREE = 1150, raf = 0, avant = 0, visible = true, doux = new Float32Array(16), PAS = 20, MV = null, tVues = 0, tAvant = 0, donnees = new Float32Array(N * PAS), ctx = null;
var VS = "#version 300 es\nprecision highp float;layout(location=0)in vec4 a0;layout(location=1)in vec4 a1;layout(location=2)in vec4 aI;layout(location=3)in vec3 aC;layout(location=4)in vec2 aP;layout(location=5)in vec3 aM;uniform vec2 res,cam;uniform float zoom,tr,cols,sel,dpr,tv;out vec2 v;out vec3 c;flat out vec4 k;flat out vec2 cel;out vec2 sc;flat out float px;" +
  "void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float u=clamp((tr-aI.y*.4)/.6,0.,1.),e=u*u*(3.-2.*u),b=sin(3.14159*u),d=length(a1.xy-a0.xy);vec2 p=mix(a0.xy,a1.xy,e);p.y-=b*d*.10;float s=mix(a0.z,a1.z,e)*(1.+.5*b*min(1.,d/90.));" +
  "v=q;c=aC;k=vec4(mix(a0.w,a1.w,e),aI.z,aI.w,step(abs(aI.x-sel),.1));int n=int(aM.x+.5)+(aM.z>0.?int(min(fract(tv/aM.z)*aM.y,aM.y-.5)):0),nc=int(cols+.5);cel=vec2(n%nc,n/nc);px=s*zoom*dpr;vec2 w=((p+q*s*.5)-cam)*zoom+res*.5;sc=aP;gl_Position=vec4(w.x/res.x*2.-1.,1.-w.y/res.y*2.,0.,1.);}";
var FS = "#version 300 es\nprecision highp float;in vec2 v;in vec3 c;flat in vec4 k;flat in vec2 cel;in vec2 sc;flat in float px;uniform sampler2D atl;uniform vec2 taille;uniform float niv,bandes[16];uniform vec3 th;out vec4 o;" +
  "void main(){vec2 a=abs(v);float d=pow(pow(a.x,5.)+pow(a.y,5.),.2),aa=2.4/px,corps=smoothstep(.97,.97-aa*1.4,d);if(corps<.01)discard;" +
  "float bord=clamp(3.4/px,.05,.16),verre=smoothstep(.95-bord+aa,.95-bord-aa,d),clair=step(.5,fract(k.z*.5+.01)*2.),vide=step(1.5,k.z);vec3 e=mix(vec3(.022,.105,.052),vec3(.91,.985,.93),clair);" +
  "e*=1.-.10*dot(v,v);e+=c*.10*(1.-clair);vec2 u=v*(1.+.05*dot(v,v))/(.95-bord)*.5+.5;vec4 t=vec4(0.);if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)t=textureLod(atl,(cel*48.+1.5+u*45.)/taille,max(0.,log2(45./px)));" +
  "e=mix(e,t.rgb,t.a*(1.-vide));" +
  "e+=vec3(.10)*smoothstep(.5,.0,length(v-vec2(-.42,-.50)))*step(20.,px);" +
  "vec3 ca=mix(vec3(.030,.095,.055),c,.72);ca+=th*k.w*1.2+c*max(0.,k.x-1.)*1.7;vec3 f=mix(ca,e,verre);float l=min(k.x,1.);" +
  "if(niv>.004&&k.x>.9&&k.x<1.01){float b=bandes[int(clamp(sc.x*16.,0.,15.))];l=mix(.34,1.16,smoothstep(-.05,.05,b*1.08-(1.-sc.y)));}" + // en musique : seize colonnes, du grave à l'aigu
  "o=vec4(f*max(l,k.w)*corps,corps);}";
function rgb(h) { return S.hexRgb(h).map(function (x) { return x / 255; }); }
function envoyer() { // les tubes choisis en dernier : ils passent devant
  var dernier = new Set(choisis), z = 0; ordre = ordre0().filter(function (i) { return !dernier.has(i); }).concat(choisis);
  ordre.forEach(function (i) { var l = L[i], o = z++ * PAS, d = i * 4; donnees.set(DE.subarray(d, d + 4), o); donnees.set(VERS.subarray(d, d + 4), o + 4); donnees.set([i, retard[i], 0, +A.tons[i] + (enVie.has(i) ? 2 : 0)], o + 8); donnees.set(rgb(l.c1), o + 12); donnees[o + 15] = VERS[d] / W; donnees[o + 16] = VERS[d + 1] / Ht; donnees.set(MV ? [MV.debut[i], MV.nb[i], MV.s[i]] : [i, 1, 0], o + 17); });
  gl.bindBuffer(gl.ARRAY_BUFFER, tampon); gl.bufferData(gl.ARRAY_BUFFER, donnees, gl.DYNAMIC_DRAW);
}
function preparer() {
  gl = E.lumiere && E.lumiere.programme ? cv.getContext("webgl2", { alpha: true, antialias: false, depth: false, powerPreference: "low-power" }) : null; if (!gl) throw new Error("WebGL2 absent");
  pr = E.lumiere.programme(gl, VS, FS); tampon = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
  [4, 4, 4, 3, 2, 3].reduce(function (o, n, k) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, PAS * 4, o * 4); gl.vertexAttribDivisor(k, 1); return o + n; }, 0);
  tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); texture();
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); api.rendu = "webgl2";
}
function peindre(now) {
  if (!A) return; var dpr = cv.width / W, tr = Math.min(1, (now - tDebut) / DUREE), et = E.etat, ba = et && et.niveau && !reduit() ? et.bandes : null, k; api.images++;
  if (!gl) return peindre2d();
  for (k = 0; k < 16; k++) { var b = ba ? ba[k] : 0; doux[k] += (b - doux[k]) * (b > doux[k] ? 0.35 : 0.08); } // monte vite, retombe lentement : aucun clignotement
  if (!reduit() && !(E.images && E.images.figees)) tVues += Math.min(0.1, (now - tAvant) / 1000); tAvant = now; // les lettres figées gardent leur vue
  gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  pr.poser({ res: [W, Ht], cam: [cx, cy], zoom: [Z], tr: [tr], cols: [(MV || A).cols], tv: [tVues], sel: [sel], dpr: [dpr], taille: [(MV ? MV.im : im).width, (MV ? MV.im : im).height], niv: [Math.max.apply(0, doux)], bandes: doux, th: rgb(getComputedStyle(H).getPropertyValue("--g1").trim() || "#39ff6a") });
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
}
function peindre2d() {
  ctx = ctx || cv.getContext("2d"); if (!ctx) return; var r = cv.width / W; ctx.setTransform(r, 0, 0, r, 0, 0); ctx.clearRect(0, 0, W, Ht);
  var devant = new Set(choisis); ordre0().filter(function (i) { return !devant.has(i); }).concat(choisis).forEach(function (i) {
    var p = position(i), s = p.s * 0.94; if (p.x < -s || p.y < -s || p.x > W + s || p.y > Ht + s) return; ctx.globalAlpha = Math.min(1, p.l); ctx.fillStyle = L[i].c1; ctx.beginPath(); ctx.roundRect(p.x - s / 2, p.y - s / 2, s, s, s * 0.22); ctx.fill();
    ctx.fillStyle = A.tons[i] === "1" ? "#e8fbee" : "#051a0d"; ctx.beginPath(); ctx.roundRect(p.x - s * 0.43, p.y - s * 0.43, s * 0.86, s * 0.86, s * 0.18); ctx.fill(); if (!enVie.has(i)) ctx.drawImage(im, i % A.cols * 48 + 1, Math.floor(i / A.cols) * 48 + 1, 46, 46, p.x - s * 0.4, p.y - s * 0.4, s * 0.8, s * 0.8);
    if (i === sel) { ctx.strokeStyle = "#e6ffec"; ctx.lineWidth = 3; ctx.stroke(); }
  });
}
function boucle(now) {
  raf = 0; if (D.hidden || !visible) return; var lent = (E.palier || 0) >= 2 || horloge ? 31 : 0;
  if (now - avant < lent) { raf = requestAnimationFrame(boucle); return; } // trop tôt : l'image attend, elle n'est pas perdue
  avant = now; peindre(now);
  if (gl && !reduit() && ((E.palier || 0) < 3 || now - tDebut < DUREE + 60)) raf = requestAnimationFrame(boucle);
}
function demander() { if (!raf && A) raf = requestAnimationFrame(boucle); }

/* ---- changer de mode : les tubes volent vers leur nouvelle place, puis les vraies images animées se posent dessus */
var enVie = new Set(), minuteVif = 0;
function changer(sec) {
  if (!A || !W) return; var now = performance.now(), u = Math.min(1, (now - tDebut) / DUREE), k, d;
  for (k = 0; k < N; k++) { var f = Math.max(0, Math.min(1, (u - retard[k] * 0.4) / 0.6)); f = f * f * (3 - 2 * f); for (d = k * 4; d < k * 4 + 4; d++) DE[d] += (VERS[d] - DE[d]) * f; } // on part de la place du moment
  clearTimeout(minuteVif); vifs.textContent = ""; enVie = new Set(); placer();
  for (k = 0; k < N; k++) retard[k] = Math.min(1, Math.hypot(VERS[k * 4] - W / 2, VERS[k * 4 + 1] - Ht / 2) / Math.hypot(W / 2, Ht / 2));
  tDebut = sec || reduit() || !gl ? -1e9 : now; if (gl) envoyer(); if (sel >= 0 && choisis.length && choisis.indexOf(sel) < 0) viser(-1); demander();
  if (api.mode === "choix" && choisis.length <= 80) minuteVif = setTimeout(animer, tDebut < 0 ? 0 : DUREE + 40);
  effacer.hidden = api.mode === "repos";
}
function animer() {
  vifs.innerHTML = choisis.map(function (i) { var d = i * 4, s = VERS[d + 2] * 0.7; return '<span class="rg-vif" style="left:' + (VERS[d] - s / 2).toFixed(1) + "px;top:" + (VERS[d + 1] - s / 2).toFixed(1) + "px;width:" + s.toFixed(1) + "px;height:" + s.toFixed(1) + 'px"><img src="' + S.esc(S.src(L[i])) + '" alt=""></span>'; }).join("");
  enVie = new Set(choisis); if (gl) envoyer(); demander();
}
function dire(t) { info.textContent = t; }
function repos() { api.mode = "repos"; choisis = []; texte = ""; viser(-1); changer(); dire(N.toLocaleString("fr-FR") + " tubes allumés"); }
function choisir(l, mot) { api.mode = "choix"; choisis = l.slice(); viser(-1); changer(); dire(mot); return l.length; }
function lettre(c) { c = S.sansAccent(c).toUpperCase(); var l = CARS[c] || []; if (!l.length) { dire("Aucun tube ne montre «\xa0" + c + "\xa0»"); return 0; } return choisir(l, "«\xa0" + c + "\xa0»\xa0: " + l.length + (l.length > 1 ? " tubes" : " tube")); }
function ecrire(t) {
  var p = propre(t); if (!p) { if (api.mode !== "repos") repos(); return 0; } if (p.length === 1 && CARS[p]) return lettre(p);
  if (p.split("").filter(function (c) { return c !== " "; }).length < 1) return 0; api.mode = "mot"; texte = p; choisis = []; viser(-1); changer(); dire("«\xa0" + p + "\xa0» écrit avec " + choisis.length + " tubes"); return choisis.length;
}
function viser(i) { if (i === sel) return; sel = i; if (i >= 0) { scene.setAttribute("data-i", i); scene.setAttribute("data-curseur", "↗ Ouvrir"); } else { scene.removeAttribute("data-i"); scene.removeAttribute("data-curseur"); } demander(); }
api.montrer = function (l) { if (!A) return 0; if (!l || !l.length) { if (!l || api.mode === "choix") repos(); return 0; } return choisir(l, l.length + (l.length > 1 ? " tubes choisis" : " tube choisi")); };
api.ecrire = ecrire; api.lettre = lettre; api.zoomer = zoomer; api.position = position;
api.ranger = function (nom) { rang = nom; hote.querySelectorAll("[data-rang]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-rang") === nom)); }); if (api.mode === "choix") { api.mode = "repos"; choisis = []; } changer(); dire("Rangement\xa0: " + RANGS.filter(function (r) { return r[0] === nom; })[0][1].toLowerCase()); };
api.etat = function () { return { mode: api.mode, texte: texte, choisis: choisis.slice(), rang: rang, zoom: Z, sel: sel, W: W, H: Ht, vifs: vifs.children.length, fini: performance.now() - tDebut > DUREE }; };

/* ---- veille : le mur donne l'heure ; toutes les quinze secondes, d'autres tubes prennent la relève */
var horloge = 0;
api.plein = function (oui) {
  clearInterval(horloge); horloge = 0; hote.classList.toggle("plein", oui); taille(); if (!A) return;
  function heure() { var d = new Date(); texte = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); api.mode = "mot"; choisis = []; changer(); dire(texte); }
  if (oui) { Z = 1; borner(); heure(); horloge = setInterval(heure, 15000); if (navigator.userActivation && navigator.userActivation.isActive && hote.requestFullscreen) hote.requestFullscreen().catch(function () { /* refusé : la page entière suffit */ }); }
  else { if (D.fullscreenElement === hote) D.exitFullscreen().catch(function () {}); champ.value = ""; repos(); }
};

/* ---- gestes */
function local(e) { var r = scene.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function nommer(i) { dire(L[i].titre + " ·\xa0" + S.fiche(L[i])); }
var tire = null, touche = -1;
scene.addEventListener("pointermove", function (e) {
  if (tire && e.pointerType === "mouse" && !(e.buttons & 1)) tire = null; // bouton relâché hors de la fenêtre
  var p = local(e); if (tire) { var dx = p[0] - tire[0], dy = p[1] - tire[1]; if (tire[2] || Math.hypot(dx, dy) > 5) { tire[2] = true; if (Z > 1) { cx -= dx / Z; cy -= dy / Z; borner(); demander(); } tire[0] = p[0]; tire[1] = p[1]; } if (Z > 1) return; }
  if (e.pointerType !== "touch") { var i = sous(p[0], p[1]); if (i !== sel) { viser(i); if (i >= 0) nommer(i); } }
});
scene.addEventListener("pointerdown", function (e) { if (e.button) return; var p = local(e); tire = [p[0], p[1], false]; if (Z > 1 && e.isTrusted) scene.setPointerCapture(e.pointerId); });
scene.addEventListener("pointerleave", function () { tire = null; if (D.activeElement !== scene) viser(-1); });
scene.addEventListener("pointercancel", function () { tire = null; });
scene.addEventListener("click", function (e) { var g = tire && tire[2]; tire = null; if (g && Z > 1) return; var p = local(e), i = sous(p[0], p[1]); if (i < 0) return choisis.length && api.mode === "choix" ? repos() : 0; if (e.pointerType === "touch" && touche !== i) { touche = i; viser(i); return nommer(i); } S.voir(i, scene); });
scene.addEventListener("wheel", function (e) { if (!e.ctrlKey) return; e.preventDefault(); var p = local(e); zoomer(Math.exp(-e.deltaY * 0.0025), p[0], p[1]); }, { passive: false });
scene.addEventListener("keydown", function (e) {
  if (e.ctrlKey || e.altKey || e.metaKey) return; var k = e.key, d = sel * 4, b = -1, bd = 1e9, l = choisis.length ? choisis : ordre;
  if (/^Arrow/.test(k)) { // le tube le plus proche dans cette direction
    e.preventDefault(); if (sel < 0) b = l[0]; else l.forEach(function (i) { var x = VERS[i * 4] - VERS[d], y = VERS[i * 4 + 1] - VERS[d + 1], a = k === "ArrowRight" ? x : k === "ArrowLeft" ? -x : k === "ArrowDown" ? y : -y, c = Math.abs(k === "ArrowRight" || k === "ArrowLeft" ? y : x); if (a > 0.5 && a + c * 3 < bd) { bd = a + c * 3; b = i; } });
    if (b >= 0) { viser(b); nommer(b); if (Z > 1) { cx = VERS[b * 4]; cy = VERS[b * 4 + 1]; borner(); } }
  } else if (k === "Enter" && sel >= 0) { e.preventDefault(); S.voir(sel, scene); }
  else if (k === "Escape" && api.mode !== "repos" && !E.veille.active) { e.preventDefault(); e.stopPropagation(); champ.value = ""; repos(); }
  else if (k === "+" || k === "-") { e.preventDefault(); zoomer(k === "+" ? 1.5 : 1 / 1.5); }
  else if (k.length === 1 && /[a-z0-9?!@$&]/i.test(S.sansAccent(k))) { e.preventDefault(); champ.value = k.toUpperCase(); lettre(k); }
});
var tempo = 0; champ.addEventListener("input", function () { clearTimeout(tempo); tempo = setTimeout(function () { ecrire(champ.value); }, 220); });
hote.addEventListener("click", function (e) {
  var b = e.target.closest("[data-rg], [data-rang]"); if (!b) return; var r = b.getAttribute("data-rang"), a = b.getAttribute("data-rg"); if (r) return api.ranger(r);
  if (a === "effacer") { champ.value = ""; repos(); champ.focus(); } else if (a === "ecran") { if (D.fullscreenElement) D.exitFullscreen(); else if (hote.requestFullscreen) hote.requestFullscreen().catch(function () { S.toast("Le plein écran est refusé par le navigateur"); }); } else zoomer(a === "plus" ? 1.5 : 1 / 1.5);
});

/* ---- mise en route : le grand fichier des vignettes attend que la page soit affichée */
function taille() {
  var r = scene.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 1.5) * ((E.palier || 0) >= 2 ? 0.75 : 1), neuf = Math.abs(r.width - W) > 0.5 || Math.abs(r.height - Ht) > 0.5; W = r.width; Ht = r.height; if (!W || !Ht) return;
  cv.width = Math.round(W * dpr); cv.height = Math.round(Ht * dpr); if (neuf) { if (Z === 1) { cx = W / 2; cy = Ht / 2; } borner(); if (A) changer(true); } demander();
}
function charger() {
  S.script(S.R + "_site/atlas.js", function () {
    if (!window.ATLAS || ATLAS.n !== N) { dire("Le mur ne s’allume pas\xa0: lancez python _site/atlas.py"); hote.classList.add("rg-panne"); return; }
    im = new Image(); im.onload = function () {
      A = window.ATLAS; try { preparer(); } catch (e) { gl = null; api.rendu = "2d"; if (cv.getContext("webgl2")) { var c2 = cv.cloneNode(); cv.replaceWith(c2); cv = c2; } }
      taille(); placer(); DE.set(VERS); for (var k = 0; k < N; k++) DE[k * 4 + 2] = 0; changer(); api.pret = true; dire(N.toLocaleString("fr-FR") + " tubes allumés"); if (champ.value) ecrire(champ.value); if (hote.classList.contains("plein")) api.plein(true); // veille lancée avant l'allumage
      hote.dispatchEvent(new CustomEvent("pret")); animerTout();
    }; im.src = ATLAS.src;
  });
}
function animerTout() { // toutes les vues de toutes les lettres, quand le mur arrive à l'écran ; sans ce fichier (dépôt GitHub), les vignettes fixes restent
  if (animerTout.fait || !visible || !A || !gl || reduit()) return; animerTout.fait = true;
  S.script(S.R + "_site/paquets/mouvement.js", function () {
    var m = window.MOUVEMENT, s = 0; if (!m || m.nb.length !== N) return; m.debut = m.nb.map(function (n) { s += n; return s - n; });
    fetch(m.src).then(function (r) { return r.blob(); }).then(function (b) { return createImageBitmap(b, { premultiplyAlpha: "none" }); }).then(function (b) { // décodée hors du fil principal
      if (!gl) return; m.im = b; m.src = ""; MV = m; gl.bindTexture(gl.TEXTURE_2D, tex); texture(); envoyer(); api.anime = true; demander(); }).catch(function () {});
  });
}
function texture() { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, MV ? MV.im : im); gl.generateMipmap(gl.TEXTURE_2D); }
cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); gl = null; api.rendu = "perdu"; });
cv.addEventListener("webglcontextrestored", function () { try { preparer(); envoyer(); demander(); } catch (e) { api.rendu = "perdu"; } });
new ResizeObserver(taille).observe(scene); new IntersectionObserver(function (es) { visible = es[0].isIntersecting; demander(); animerTout(); }).observe(scene);
D.addEventListener("visibilitychange", demander); D.addEventListener("ambiance", demander); D.addEventListener("palier", taille);
function oisif() { // le mur se prépare quand on s'en approche ; sinon 4 s après la page, pour que la veille soit prête
  var fait = false, partir = function () { if (fait) return; fait = true; (window.requestIdleCallback || setTimeout)(charger, { timeout: 1500 }); };
  new IntersectionObserver(function (es) { if (es[0].isIntersecting) partir(); }, { rootMargin: "60%" }).observe(scene); setTimeout(partir, 4000);
}
if (D.readyState === "complete") oisif(); else addEventListener("load", oisif);
})();
