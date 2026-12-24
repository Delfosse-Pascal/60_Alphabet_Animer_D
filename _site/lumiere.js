/* Phosphorama — le phosphore (WebGL2). Dans #zone-tube (tête d'un alphabet) : un écran radar entier, bras tournant, échos et seize traces du son. Ailleurs : une flamme de plasma vue à travers une grille de points, une trace d'oscilloscope et le ronflement du balayage, 16 % au plus. Repli : aurore CSS. */
(function () {
"use strict";
var D = document, H = D.documentElement, E = window.EFFETS = window.EFFETS || {}, cv = D.getElementById("lumiere");
function quand(q) { return !!(window.matchMedia && matchMedia(q).matches); }
function rien() {}
var REDUIT = quand("(prefers-reduced-motion: reduce)"), api = E.lumiere = { mode: "aurore", echelle: 1, ips: 0, couleurs: [], images: 0, fige: false, figer: rien, reprendre: rien,
  BRUIT: "float h1(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}float bruit(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}",
  programme: function (gl, vs, fs) { // rend aussi poser({ uniforme: valeurs })
    var pg = gl.createProgram(), U = {}, i, a;
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(pg, s); });
    gl.linkProgram(pg); if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pg)); gl.useProgram(pg);
    for (i = gl.getProgramParameter(pg, gl.ACTIVE_UNIFORMS); i--;) { a = gl.getActiveUniform(pg, i); U[a.name.replace("[0]", "")] = [gl.getUniformLocation(pg, a.name), "uniform" + (a.type === gl.FLOAT ? 1 : a.type - gl.FLOAT_VEC2 + 2) + "fv"]; }
    return { pg: pg, poser: function (v) { for (var n in v) if (U[n]) gl[U[n][1]](U[n][0], v[n]); } };
  } };
function aurore(raison) { H.classList.add("lumiere-aurore"); api.mode = "aurore"; api.raison = raison; }
if (!cv || !(window.MODULES || {}).lumiere) return aurore("module absent");
if (quand("(prefers-contrast: more)") || quand("(forced-colors: active)")) return aurore("contraste renforcé");
if (window.CAPACITES && CAPACITES.webgl2 === false) return aurore("WebGL2 absent");

var VS = "#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}";
var FS = "#version 300 es\nprecision highp float;uniform vec2 res,ptr;uniform float temps,defil,niveau,bandes[16];uniform vec3 clic,fond,c1,c2,c3;uniform vec4 zone;out vec4 o;" + api.BRUIT + [
"float fbm(vec2 p){float v=0.,a=.5;for(int k=0;k<4;k++){v+=a*bruit(p);p=p*2.03+1.7;a*=.5;}return v;}",
// la trace : une onde calme, à laquelle chaque bande du son ajoute sa propre fréquence
"float onde(float x,float t){float y=.030*sin(x*5.+t*.7)+.014*sin(x*13.-t*1.1);for(int k=0;k<16;k++){float f=float(k);y+=bandes[k]*.045*sin(x*(4.+f*3.6)+t*(1.+f*.31)+f*2.4)/(1.+f*.09);}return y;}",
"vec3 radar(vec2 p,float t,float ra){float r=length(p),a=atan(p.y,p.x),tour=-t*.78,trait=mod(a-tour,6.28318),reste=exp(-trait*.62);vec3 c=vec3(.004,.036,.014)+c2*.035;",
  "vec2 g=abs(fract(p*8.)-.5);c+=c2*.10*smoothstep(.47,.5,max(g.x,g.y));", // graticule
  "float cer=abs(fract(r*4.)-.5)*2.;c+=c1*.13*smoothstep(.965,1.,cer);c+=c1*reste*.30*smoothstep(1.35,.1,r)+c3*exp(-trait*46.)*.55*step(.02,r);",
  "for(int i=0;i<14;i++){float f=float(i);vec2 q=vec2((h1(vec2(f,3.))-.5)*ra*.96,(h1(vec2(f,7.))-.5)*.86);float b=bandes[i],d=length(p-q),tq=mod(atan(q.y,q.x)-tour,6.28318),e=exp(-tq*.55);c+=mix(c1,c3,h1(vec2(f,9.)))*(smoothstep(.016+.012*b,.008,d)*.9+exp(-d*34.)*.32)*(.12+e+b*.5);}", // les échos s'allument au passage du bras
  "float y=onde(p.x*1.5,t)+.36,d=abs(p.y+y);c+=c1*(exp(-d*190.)*.75+exp(-d*26.)*.20);",
  "c*=.84+.16*sin(p.y*res.y*.9);c*=smoothstep(1.35,.35,length(p*vec2(1./ra,1.)*1.5));return clamp(c+(h1(p*917.)-.5)*.014,0.,1.);}",
"void main(){vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y),a=px-zone.xy;float t=temps,s=min(res.x,res.y);",
"float r=clic.z<1.?length(px-clic.xy)/s:9.,ring=clic.z<1.?exp(-pow((r-clic.z*.42)*26.,2.))*(1.-clic.z)+.35*exp(-r*7.)*pow(1.-clic.z,3.):0.;", // l'onde du clic et sa rémanence
"if(a.x>=0.&&a.y>=0.&&a.x<zone.z&&a.y<zone.w){o=vec4(radar(vec2(a.x-zone.z*.5,zone.w*.5-a.y)/zone.w,t,zone.z/zone.w)+c1*ring*.4,1.);return;}",
"float pas=max(5.,res.y/150.);vec2 cel=(floor(px/pas)+.5)*pas,u=cel/s,v=px/s,e=(cel-ptr)/s;float haut=1.-cel.y/res.y,pt=smoothstep(.52,.18,length(fract(px/pas)-.5));", // la grille de points
"float b=bandes[int(clamp(cel.x/res.x*16.,0.,15.))],lon=.20+.30*b,pl=fbm(vec2(u.x*4.2+fbm(vec2(u.x*2.,u.y*2.+t*.2))*1.3,u.y*3.4+t*.46)),flamme=smoothstep(.30,.78,pl+lon-haut*1.25)*smoothstep(.0,.05,haut+.05);",
"float y=(px.y/res.y-.5-.10*sin(defil*6.28))*res.y/s,d=abs(y+onde(v.x,t)),trace=exp(-d*150.)*.85+exp(-d*18.)*.22;",
"float ronfle=exp(-pow((fract(px.y/res.y*.5-t*.035)-.5)*9.,2.))*.24,pr=ptr.x>0.?exp(-dot(e,e)*34.):0.;",
"vec3 c=mix(mix(c1,c2,clamp(haut*2.2,0.,1.)),c3,clamp(.4*pr+.5*trace,0.,1.));",
"float q=(flamme*.95+pr*.62)*(.35+.65*pt)+trace*.55+ronfle+ring*1.2;o=vec4(mix(fond,c,.16*clamp(q*(.9+.1*sin(px.y*1.57)),0.,1.)),1.);}"].join("\n");

var gl = null, u;
try { gl = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" }); } catch (e) { gl = null; }
if (!gl) return aurore("contexte WebGL2 refusé");
function allumer() { u = api.programme(gl, VS, FS); api.mode = "webgl2"; H.classList.remove("lumiere-aurore"); }
try { allumer(); } catch (e) { console.warn("lumiere.js : shader refusé", e.message); return aurore("shader refusé"); }
var dbg = gl.getExtension("WEBGL_debug_renderer_info"); api.rendu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : "";

function rgb(h) { h = String(h || "#000000").trim(); return h.charAt(0) === "#" ? [1, 3, 5].map(function (j) { return parseInt(h.substr(j, 2), 16) / 255; }) : (h.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(function (v) { return v / 255; }); }
function vers(a, b, v) { a.forEach(function (x, i) { a[i] += (b[i] - x) * v; }); }
var c1 = [0.22, 1, 0.42], c2 = [0.06, 0.62, 0.25], c3 = [0.71, 1, 0.79], fond = [0.01, 0.04, 0.02], niv = 0, ptr = [-999, -999], ptrV = [-999, -999], clic = [-999, -999], tClic = 0, VIDE = new Float32Array(16);
var t0 = performance.now(), tFige = REDUIT ? 12 : null, raf = 0, dernier = 0, visible = true, echelle = 1, W = 0, Hh = 0, L = innerWidth, doux = new Float32Array(16), mesures = [];
function lireFond() { fond = rgb(getComputedStyle(H).getPropertyValue("--fond")); }
function taille() {
  var dpr = Math.min(window.devicePixelRatio || 1, 1.5) * echelle; L = cv.clientWidth || innerWidth; W = Math.max(1, Math.round(L * dpr)); Hh = Math.max(1, Math.round(innerHeight * dpr));
  if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; } api.echelle = echelle;
}
function peindre() { if (api.mode === "webgl2") image(performance.now()); }
function palier() {
  var p = E.palier || 0; echelle = p >= 2 ? 0.5 : p === 1 ? 0.75 : 1; taille(); if (api.perdu) return;
  if (p >= 3) { peindre(); aurore("garde-fou P3"); } else if (api.raison === "garde-fou P3") { api.raison = ""; H.classList.remove("lumiere-aurore"); api.mode = "webgl2"; demarrer(); }
  if (!raf) peindre();
}
function image(now) {
  var et = E.etat, fixe = tFige != null, t = fixe ? tFige : (now - t0) / 1000 + 12, dt = Math.min(0.1, (now - (dernier || now)) / 1000), k = api.images, ba = et && et.niveau && !REDUIT ? et.bandes : VIDE, i;
  if (et) {
    var cs = api.couleurs = et.couleurs(), lisse = fixe || !k ? 1 : Math.min(1, dt * 6); // fondu d'environ 500 ms
    vers(c1, rgb(cs[0]), lisse); vers(c2, rgb(cs[1]), lisse); vers(c3, rgb(cs[2] || cs[0]), lisse); niv += ((REDUIT ? 0 : et.niveau || 0) - niv) * 0.3;
  }
  if (!REDUIT) vers(ptrV, ptr, 0.15);
  var sx = W / L, sy = Hh / innerHeight, hs = H.scrollHeight - innerHeight;
  var z = D.getElementById("zone-tube"), r = z && z.getBoundingClientRect(), vu = r && r.bottom > 0 && r.top < innerHeight && r.width;
  for (i = 0; i < 16; i++) doux[i] += (ba[i] - doux[i]) * (fixe || !k ? 1 : ba[i] > doux[i] ? 0.35 : 0.08); // monte vite, retombe lentement : aucun clignotement
  gl.viewport(0, 0, W, Hh);
  u.poser({ res: [W, Hh], temps: [t], defil: [hs > 0 && !REDUIT ? scrollY / hs : 0], niveau: [niv], ptr: [ptrV[0] * sx, ptrV[1] * sy], clic: [clic[0] * sx, clic[1] * sy, fixe || !tClic ? 9 : (now - tClic) / 1100],
    fond: fond, c1: c1, c2: c2, c3: c3, bandes: doux, zone: vu ? [r.left * sx, r.top * sy, r.width * sx, r.height * sy] : [0, 0, 0, 0] });
  gl.drawArrays(gl.TRIANGLES, 0, 3); api.images++; dernier = now;
}
function boucle(now) {
  raf = 0; if (D.hidden || !visible || api.mode !== "webgl2") return;
  if (!(E.etat && E.etat.veille) || now - dernier >= 32) { image(now); mesures.push(now); while (now - mesures[0] > 1000) mesures.shift(); api.ips = mesures.length; } // 30 i/s en veille
  raf = requestAnimationFrame(boucle);
}
function demarrer() { if (!raf && !api.fige && !REDUIT && api.mode === "webgl2") raf = requestAnimationFrame(boucle); }
function arreter() { cancelAnimationFrame(raf); raf = 0; }

D.addEventListener("palier", palier);
addEventListener("resize", function () { taille(); if (!raf) peindre(); });
D.addEventListener("pointermove", function (e) { ptr = [e.clientX, e.clientY]; }, { passive: true });
D.addEventListener("pointerdown", function (e) { clic = [e.clientX, e.clientY]; tClic = performance.now(); }, { passive: true });
D.addEventListener("ambiance", function () { var fin = performance.now() + 700; (function f() { lireFond(); if (!raf) peindre(); if (performance.now() < fin) requestAnimationFrame(f); })(); }); // --fond glisse en 500 ms
D.addEventListener("visibilitychange", demarrer);
new IntersectionObserver(function (es) { visible = es[0].isIntersecting; demarrer(); }).observe(cv);
cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); arreter(); aurore("contexte perdu"); api.perdu = true; });
cv.addEventListener("webglcontextrestored", function () { try { allumer(); api.perdu = false; palier(); demarrer(); } catch (e) { aurore("restauration impossible"); } });
api.figer = function (t) { api.fige = true; tFige = t; arreter(); peindre(); };
api.reprendre = function () { api.fige = false; tFige = null; demarrer(); };
api.perdre = function () { var x = gl.getExtension("WEBGL_lose_context"); if (x) { x.loseContext(); api.retrouver = function () { x.restoreContext(); }; } };

lireFond(); palier();
// mouvement réduit : image figée, repeinte au défilement, au changement de thème et quand on marche
if (REDUIT) { api.fige = true; setTimeout(function () { lireFond(); peindre(); }, 300); addEventListener("scroll", peindre, { passive: true }); } else demarrer();
})();
