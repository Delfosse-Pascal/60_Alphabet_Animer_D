# -*- coding: utf-8 -*-
r"""Phosphorama — générateur du site de 60_Alphabet_Animer_D. Prompt v11, thème Terminal 2084.

Relance (depuis n'importe où) :  python _site\generer.py            (tout, inscription comprise)
                                  python _site\generer.py --sans-inscription
                                  python _site\generer.py --final    (chemins du dossier définitif, sur le Bureau)
Lit   : catalogue.py (noms et lettres), images.py (mesures des images) et medias.py (mesures des musiques). Aucune image ni musique n'est modifiée.
Écrit : index.html, pages/*.html (les alphabets, régie, vectorscope, bande, écoute), _site/ambiances.js, donnees.js, mesures.js, spectres/*.js, site.json, musique.html,
        puis contrôle le contraste (échec = code de sortie 1) et inscrit le site.
"""
import bisect
import datetime
import html
import json
import math
import os
import re
import subprocess
import sys
import unicodedata
from urllib.parse import quote

import numpy as np
from PIL import Image

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

SITE = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(SITE)


def trouver_bureau():
    """Dossier qui contient la bibliothèque des sites : le Bureau, un cran au-dessus du site, plus haut pendant un essai."""
    d = os.path.dirname(RACINE)
    while not os.path.isdir(os.path.join(d, "11111111", "_Bibliotheque_Sites")):
        if os.path.dirname(d) == d:
            return os.path.dirname(RACINE)
        d = os.path.dirname(d)
    return d


BUREAU = trouver_bureau()
MONTEE = "../" if "--final" in sys.argv else os.path.relpath(BUREAU, RACINE).replace("\\", "/") + "/"   # de la racine du site au Bureau
BIBLIO = os.path.join(BUREAU, "11111111", "_Bibliotheque_Sites")
PAGES = os.path.join(RACINE, "pages")
ID = "60_Alphabet_Animer_D"
AUJOURDHUI = datetime.date.today().isoformat()
PALETTE = "terminal-2084"   # réponse de l'utilisateur : thème 15
NUIT, BLANC, FLAMME, SOIR = "#020a04", "#e6ffec", "#8dffab", "#07170c"   # couleurs fixes de l'univers : verre éteint, phosphore clair, phosphore, châssis
FONDS = {"img-clair": "#e8fbee", "img-sombre": SOIR}   # écran posé derrière les images d'un alphabet, selon leur clarté

sys.path.insert(0, SITE)
import atlas  # noqa: E402  (la vue à montrer d'un GIF)
import catalogue  # noqa: E402  (noms et lettres)
import images  # noqa: E402  (mesures des images)
import medias  # noqa: E402  (mesures des mp3 et cache)
import themes  # noqa: E402  (les 36 thèmes du catalogue)
from couleurs import chroma, dist, hexa, hls, hx, lum, mix, oklab, oklch_rgb, ratio, vers_hls  # noqa: E402

MODULES = {
    "galaxie": True, "curseur": True, "dock": True, "roue": True, "inondation": True, "lumiere": True, "aurore": True,
    "revelations": True, "camera": True, "decodage": True, "barre": True, "console": True, "allumage": True, "veille": True,
    "mur": True, "carte": True, "spectre": True, "onde": True, "ruban": True, "du_jour": True, "garde_fou": True, "spectacle": True,
    "visionneuse": True, "figer": True, "sons": True, "regie": True, "vectorscope": True, "bande": True,
    "narration": False, "atelier": False, "capteurs": False, "ia_locale": False, "hud": False, "inclinaison": False, "synesthesie": False,
}
NB_GRAINES = 8


# ------------------------------------------------------------------------------------------------ nombres et mots
assert abs(ratio((255, 255, 255), (0, 0, 0)) - 21) < 1e-6 and hexa(hx("#13547a")) == "#13547a"
assert dist(oklch_rgb(0.7, 0.1, 140), oklch_rgb(0.7, 0.1, 140)) == 0 and hexa(oklch_rgb(1, 0, 0)) == "#ffffff"


def nombre(x, d=1):
    x = math.floor(x * 10 + 0.5) / 10 if d == 1 else x   # 6,25 donne 6,3, comme S.cadence
    s = f"{x:,.{d}f}".replace(",", "\u202f").replace(".", ",")
    return s[:-2] if d == 1 and s.endswith(",0") else s

def duree_fr(s):
    """Même règle que S.duree : arrondi avant découpe, jamais « 0,0 s »."""
    if s < 9.95:
        return f"{nombre(max(1, math.floor(s * 10 + 0.5)) / 10)}\u00a0s"
    s = math.floor(s + 0.5)
    if s < 60:
        return f"{s}\u00a0s"
    if s < 3600:
        return f"{s // 60}\u00a0min\u00a0{s % 60:02d}\u00a0s"
    return f"{s // 3600}\u00a0h\u00a0{s % 3600 // 60:02d}\u00a0min"


def mmss(s):
    s = int(round(s))
    return f"{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}" if s >= 3600 else f"{s // 60}:{s % 60:02d}"


def de(nom):
    return ("d’" if unicodedata.normalize("NFD", nom)[0].lower() in "aeiouyh" else "de ") + nom


assert duree_fr(4.24) == "4,2\u00a0s" and duree_fr(4.25) == "4,3\u00a0s" and duree_fr(0.01) == "0,1\u00a0s" and duree_fr(59.7) == "1\u00a0min\u00a000\u00a0s"
assert duree_fr(131) == "2\u00a0min\u00a011\u00a0s" and nombre(1771, 0) == "1\u202f771" and mmss(4596) == "1:16:36" and de("a-ha") == "d’a-ha" and de("Camel") == "de Camel"


# ------------------------------------------------------------------------------------------------ catalogue
def sans_accent(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.category(c).startswith("M")).lower()


def cadence(m):
    """Même règle que S.cadence : une décimale, virgule française."""
    if not m["ms"]:
        return "immobile"
    v = math.floor(m["n"] * 10000 / m["ms"] + 0.5) / 10
    return nombre(v) + ("\u00a0image/s" if v < 2 else "\u00a0images/s")


def fiche(m):
    return f"{m['n']}\u00a0vues ·\u00a0{cadence(m)}" if m["ms"] else "Image fixe"


def dominantes(lettres):
    """Deux ou trois couleurs qui résument un alphabet : la plus entourée, puis les plus entourées parmi celles qui s'en éloignent."""
    cs = [(hx(c), p) for m in lettres for c, p in zip(m["c"], (3, 2, 1))]
    L, P = np.array([oklab(c) for c, _ in cs]), np.array([p for _, p in cs], float)
    C = np.hypot(L[:, 1], L[:, 2])
    dens = (np.exp(-((L[:, None] - L[None]) ** 2).sum(-1) / 0.006) * P).sum(1) * (0.35 + np.minimum(C, 0.2) * 5)
    pris = []
    for seuil in (0, 0.16, 0.13):
        loin = np.array([all(np.linalg.norm(L[k] - L[q]) > seuil for q in pris) for k in range(len(L))])
        if loin.any():
            pris.append(int(np.argmax(np.where(loin, dens, -1))))
    return [hexa(cs[k][0]) for k in pris] + [hexa(cs[pris[-1]][0])] * (3 - len(pris))


def rang_signe(m):
    """Ordre de lecture d'un alphabet : A à Z (majuscule avant minuscule, seule avant ornée), chiffres, autres signes."""
    return ({"maj": 0, "min": 0, "chiffre": 1, "signe": 2}[m["g"]], sans_accent(m["car"]), m["g"] == "min", m["orne"], m["i"])


def lire_collection():
    catalogue.controle()
    M, alph = images.mesures(), []
    for i, m in enumerate(M):
        m["i"], m["id"] = i, f"i{i + 1}"
    for a, (num, d) in enumerate(catalogue.A.items()):
        l = [m for m in M if m["a"] == a]
        clair = np.mean([lum(hx(c)) for m in l for c in m["c"][:2]])
        nom = d["nom"]
        alph.append({"a": a, "num": num, "nom": nom, "texte": d["texte"], "debut": l[0]["i"], "dossier": l[0]["rel"].split("/")[1], "nb": len(l), "c": dominantes(l), "lettres": l, "ordre": sorted(l, key=rang_signe),
                     "page": f"{num}-{re.sub('[^a-z0-9]+', '-', sans_accent(nom)).strip('-')}.html", "fond": "img-sombre" if clair > 0.36 else "img-clair",
                     "anim": sum(m["ms"] > 0 for m in l)})
        assert [m["r"] for m in l] == list(range(len(l))) and len(l) == sum(x[0] != "~" for x in d["serie"]), num
    return M, alph


def lire_musiques(alph):
    """Les mp3, du plus long au plus court ; chacun prend les couleurs d'un alphabet, réparties sur la collection."""
    src, an = medias.recenser(), medias.lire_json("analyses.json", {})
    if set(src) != set(an):
        subprocess.run([sys.executable, os.path.join(SITE, "medias.py")], check=True)
        an = medias.lire_json("analyses.json", {})
    vifs = sorted(alph, key=lambda a: -chroma(hx(a["c"][0])))[:26]
    l = sorted(({"id": k, "titre": re.sub(r"\s*\([^)]*kbit[^)]*\)", "", os.path.splitext(os.path.basename(s["rel"]))[0]), "rel": s["rel"], "poids": s["poids"], **an[k]} for k, s in src.items() if k in an), key=lambda m: -m["duree"])
    for k, m in enumerate(l):
        m["c"] = vifs[k * 2 % len(vifs)]["c"]
    return l


# ------------------------------------------------------------------------------------------------ ambiances (thèmes)
AURORE = 0.16    # voile du moteur de lumière / de l'aurore au fond de page
VERRE = 0.12     # transparence des panneaux de verre


def lum_np(rgb):
    v = rgb / 255
    v = np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)
    return v @ np.array([0.2126, 0.7152, 0.0722])


def lums(fonds, T=None):
    """Luminances triées (dédoublonnées) des fonds fixes + des voiles de lumière et de verre teintés par chaque couleur de T."""
    L = [lum(f) for f in fonds]
    if T is not None:
        f, c = np.array(fonds[0], float), np.array(fonds[1], float)
        L += lum_np(f * (1 - AURORE) + T * AURORE).tolist() + lum_np(c * (1 - VERRE) + T * VERRE).tolist()
    return sorted(set(round(x, 7) for x in L))


def pire(c, L):
    """Ratio minimal de c contre une liste triée de luminances de fond (le pire fond est celui de luminance la plus proche)."""
    lc = lum(c)
    i = bisect.bisect(L, lc)
    return min((max(lc, l) + 0.05) / (min(lc, l) + 0.05) for l in L[max(0, i - 1):i + 1])


def ajuster(c, L, cible, sens):
    h, l, s = vers_hls(c)
    for _ in range(120):
        col = hls(h, l, s)
        if pire(col, L) >= cible:
            return col
        l = min(1.0, max(0.0, l + 0.01 * sens))
    col = (255, 255, 255) if sens > 0 else (0, 0, 0)
    assert pire(col, L) >= cible, (hexa(c), cible)
    return col


def ambiance(cs, T, fond_nuit=None, fond_jour=None):
    """Six couleurs par mode. La teinte des fonds vient de la couleur la plus saturée ; les accents sont celles qui le restent après ajustement."""
    h0, _, s0 = vers_hls(max(cs, key=chroma))
    res = {}
    for mode in ("jour", "nuit"):
        if mode == "nuit":   # la nuit (fond imposé par une palette : son « fond nuit »)
            fond, carte_, sens = hls(h0, 0.065, min(s0, 0.55)), hls(h0, 0.12, min(s0, 0.45)), +1
            if fond_nuit:
                fond = hx(fond_nuit)
                carte_ = mix(mix(fond, (255, 255, 255), 0.06), max(cs, key=chroma), 0.08)
            texte0, bord0 = hls(h0, 0.93, 0.35), hls(h0, 0.5, 0.3)
        else:                # le jour
            fond, carte_, sens = hls(h0, 0.95, min(s0, 0.55)), hls(h0, 0.985, 0.5), -1
            if fond_jour:
                fond = hx(fond_jour)
                carte_ = mix(fond, (255, 255, 255), 0.6)
            texte0, bord0 = hls(h0, 0.13, 0.5), hls(h0, 0.5, 0.3)
        L = lums([fond, carte_], T)
        texte = ajuster(texte0, L, 7.0, sens)
        k = max(range(len(cs)), key=lambda k: chroma(ajuster(cs[k], L, 4.8, sens)))
        a1 = ajuster(cs[k], L, 4.8, sens)
        a2 = max((ajuster(c, L, 3.3, sens) for j, c in enumerate(cs) if j != k), key=chroma)
        Lb = lums([fond, carte_])
        bord = ajuster(bord0, Lb, 3.0, sens)
        res[mode] = [hexa(x) for x in (fond, carte_, texte, a1, a2, bord)]
        res[mode + "_min"] = {"texte": pire(texte, L), "accent1": pire(a1, L), "accent2": pire(a2, L),
                              "bordure": pire(bord, Lb), "fond/accent1": ratio(fond, a1)}
    return res

def graines(alph):
    """NB_GRAINES thèmes pris dans les alphabets : les plus éloignés les uns des autres (OKLab), rangés par teinte. Rend aussi le thème le plus proche de chaque alphabet."""
    L = np.array([[*oklab(hx(a["c"][0])), *(0.5 * np.array(oklab(hx(a["c"][1]))))] for a in alph])
    pris = [int(np.argmax([chroma(hx(a["c"][0])) for a in alph]))]
    while len(pris) < NB_GRAINES:
        pris.append(int(np.argmax(np.min(np.linalg.norm(L[:, None] - L[pris][None], axis=2), axis=1))))
    teinte = lambda k: (chroma(hx(alph[k]["c"][0])) < 0.03, math.atan2(L[k][2], L[k][1]))
    pris.sort(key=teinte)
    res = {"alphabet-" + alph[k]["num"]: {"n": alph[k]["nom"], "g": alph[k]["c"][:2]} for k in pris}
    return res, {a["num"]: "alphabet-" + alph[pris[int(np.argmin(np.linalg.norm(L[pris] - L[a["a"]], axis=1)))]]["num"] for a in alph}


def palettes(T):
    return {slug: {"n": nom, "g": cs, "a": ambiance([hx(c) for c in cs], T, fn, fj), "p": 1, "f": themes.famille(n)} for n, slug, nom, cs, fn, fj in themes.roue()}


# ------------------------------------------------------------------------------------------------ HTML commun
E = html.escape
EXT = """<link rel="canonical" href="https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/">
<link rel="icon" href="https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/Site_Web/favicondepascal.png" type="image/png">
<link rel="icon" href="https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/Site_Web/favicondepascal.ico" type="image/x-icon">
<link rel="stylesheet" href="https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/Site_Web/style.css">
<link rel="stylesheet" href="https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/Site_Web/basedusite.css">
<script src="https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/Site_Web/script.js" defer></script>
<script src="https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/Site_Web/menu.js" defer></script>"""
SOCIAL = """<nav class="social-menu" aria-label="Réseaux sociaux">
  <ul>
    <li><a href="https://fr.pinterest.com/pascal509/mes-tableaux-tous-genre/" target="_blank" rel="noopener">Pinterest</a></li>
    <li><a href="https://www.flickr.com/photos/delfossepascal" target="_blank" rel="noopener">Flickr</a></li>
    <li><a href="https://www.tumblr.com/lestoilesdepascal" target="_blank" rel="noopener">Tumblr</a></li>
    <li><a href="https://x.com/PascalDelfossee" target="_blank" rel="noopener">X</a></li>
    <li><a href="https://www.youtube.com/c/DelfossePascal" target="_blank" rel="noopener">YouTube</a></li>
  </ul>
</nav>"""

def bouton_dock(ident, glyphe, lib, extra=""):
    return (f'<button id="{ident}" class="dock-btn" type="button"{extra}><span class="dock-ico" aria-hidden="true">'
            f'<span class="glyphe">{glyphe}</span></span><span class="dock-lib">{lib}</span></button>')

def dock(R):
    """Barre de commandes fixée en haut ; ordre imposé (prompt §8-D) : Accueil, Police, Thèmes, Musique, puis Console, Hasard, Spectacle."""
    b = [f'<a id="btn-accueil" class="dock-btn" href="{R}index.html" aria-label="Accueil"><span class="dock-ico" aria-hidden="true"><span class="glyphe">⌂</span></span><span class="dock-lib">Accueil</span></a>',
         '<button id="btn-police" class="dock-btn" type="button" aria-label="Changer de police"><span class="dock-ico" aria-hidden="true"><span class="glyphe glyphe-police">Aa</span></span><span class="dock-lib">Calligraphie</span></button>',
         bouton_dock("btn-ambiances", "◐", "Thèmes", ' aria-haspopup="dialog" aria-expanded="false" aria-label="Thèmes : ouvrir la roue des thèmes"'),
         '<button id="btn-musique" class="dock-btn" type="button" aria-label="Musique : ouvrir le lecteur en fenêtre"><span class="dock-ico" aria-hidden="true"><i class="eq"><b></b><b></b><b></b></i><span class="glyphe">♫</span></span><span class="dock-lib">Musique</span></button>',
         bouton_dock("btn-console", "⌘", "Console", ' aria-haspopup="dialog" aria-expanded="false" aria-label="Console de bord (Ctrl+K)" aria-keyshortcuts="Control+K /"'),
         bouton_dock("btn-hasard", "⚄", "Hasard", ' aria-label="Une lettre au hasard"'),
         bouton_dock("btn-spectacle", "✺", "Spectacle", ' aria-haspopup="dialog" aria-label="Spectacle : les lettres en plein écran"')]
    return '<div class="dock" role="toolbar" aria-label="Outils du site">\n  ' + "\n  ".join(b) + "\n</div>"


def page(titre, desc, R, corps, attrs="", lecteur=False, classe="", modules=()):
    B = ("../" if R else "") + MONTEE
    corps = re.sub(r" ([:;?!»%])(?=[\s<.,\"])", "\u00a0\\1", corps).replace("« ", "«\u00a0").replace(" · ", " ·\u00a0")   # jamais de signe orphelin en bout de ligne
    css = "" if lecteur else f'\n<link rel="stylesheet" href="{R}_site/pieces.css">'
    css += "".join(f'\n<link rel="stylesheet" href="{R}_site/{m}.css">' for m in modules)
    tete = f"""<!DOCTYPE html>
<html lang="fr" data-racine="{R}" data-bureau="{B}"{attrs}{' data-lecteur' if lecteur else ''}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(titre)}</title>
<meta name="description" content="{E(desc)}">
{EXT}
<!-- Nos fichiers APRÈS les externes : ils ont le dernier mot. capacites.js et ambiances.js sont synchrones (radar, anti-flash) -->
<script src="{R}_site/capacites.js"></script>
<script src="{R}_site/ambiances.js"></script>
<link rel="stylesheet" href="{R}_site/site.css">{css}
<script src="{B}11111111/_Bibliotheque_Sites/sites.js" defer></script>
<script src="{R}_site/donnees.js" defer></script>{"" if lecteur else chr(10) + f'<script src="{R}_site/mesures.js" defer></script>'}
<script src="{R}_site/site.js" defer></script>"""
    if lecteur:
        return tete + f'\n</head>\n<body class="{classe}">\n{corps}\n</body>\n</html>\n'
    js = "".join(f'\n<script src="{R}_site/{m}.js" defer></script>' for m in modules)
    return tete + f"""
<script src="{R}_site/effets.js" defer></script>
<script src="{R}_site/lumiere.js" defer></script>{js}
</head>
<body class="{classe}">
<a class="saut" href="#contenu">Aller au contenu</a>
{dock(R)}
{SOCIAL}
<header class="ancre-menu"></header>
<canvas id="lumiere" aria-hidden="true"></canvas>
<div id="aurore" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
<div id="barre-lecture" aria-hidden="true"></div>
<svg class="filtres" width="0" height="0" aria-hidden="true" focusable="false"><filter id="verre" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".008 .013" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="22" xChannelSelector="R" yChannelSelector="G"/></filter></svg>
{corps}
<footer class="ruban" aria-label="Toutes les images"></footer>
</body>
</html>
"""


def ecrire(chemin, texte):
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    with open(chemin, "w", encoding="utf-8", newline="\n") as f:
        f.write(texte)


GLYPHES = "▖▚▞▙▟▛▜▗"   # pavés de phosphore : le décodage des titres


def graphemes(texte):
    out = []
    for ch in texte:
        if out and unicodedata.category(ch).startswith("M"):
            out[-1] += ch
        else:
            out.append(ch)
    return out

def titre_cinetique(texte, balise="h1", ident="titre-site"):
    """Lettres groupées par mot (la ligne ne se coupe qu'entre deux mots) ; data-g = pavé de phosphore (calque ::before)."""
    i, mots = 0, []
    for mot in texte.split(" "):
        g = graphemes(mot)
        mots.append('<span class="mot">' + "".join(
            f'<span class="l" style="--i:{i + k}" data-g="{GLYPHES[(i + k) * 7 % len(GLYPHES)]}">{E(ch)}</span>' for k, ch in enumerate(g)) + "</span>")
        i += len(g) + 1
    return f'<{balise} id="{ident}" class="titre-cinetique" aria-label="{E(texte)}"><span aria-hidden="true">{" ".join(mots)}</span></{balise}>'


def fil(R, *etapes):
    t = f'<nav class="fil" aria-label="Fil d’Ariane"><a href="{R}index.html">Accueil</a>'
    for nom, lien in etapes:
        t += '<span aria-hidden="true"> › </span>' + (f'<a href="{lien}">{E(nom)}</a>' if lien else f'<span aria-current="page">{E(nom)}</span>')
    return t + "</nav>"

def pluriel(n, mot, mots=None):
    return f"{nombre(n, 0)} {(mots or mot + 's') if n > 1 else mot}"


# ------------------------------------------------------------------------------------------------ cartes et pages d'alphabet
def carte(m, a, R):
    """Une image : un moniteur, son socle porte le nom (mêmes balises que carte() dans effets.js)."""
    return (f'<article class="piece" id="{m["id"]}" data-i="{m["i"]}" style="--c1:{m["c"][0]};--c2:{m["c"][1]}"><a class="piece-lien" data-voir data-i="{m["i"]}" href="{R}pages/{a["page"]}#{m["id"]}"><span class="piece-fig {a["fond"]}">'
            f'<img src="{R}{quote(m["rel"])}" alt="" width="{m["w"]}" height="{m["h"]}" loading="lazy" decoding="async"></span><span class="piece-nom"><b>{E(m["t"])}</b> {E(a["nom"])}</span><small class="piece-meta">{fiche(m)}</small></a></article>')


def signe_de(a, ch):
    """L'image d'un alphabet qui montre ce signe (majuscule d'abord), ou None."""
    l = [m for m in a["ordre"] if m["g"] != "signe" and sans_accent(m["car"]) == sans_accent(ch) and not m["orne"]]
    return l[0] if l else None


def tube(m, a):
    """Un tube de la vitrine : décor, la même image est dans « Chercher une lettre »."""
    return (f'<a class="vt-tube {a["fond"]}" data-voir data-i="{m["i"]}" href="pages/{a["page"]}#{m["id"]}" aria-label="{E(m["t"])}, {E(a["nom"])}" tabindex="-1" style="--c1:{m["c"][0]};--c2:{m["c"][1]}">'
            f'<img src="{quote(m["rel"])}" alt="" width="{m["w"]}" height="{m["h"]}" decoding="async"></a>')


def toujours_la(m):
    """Vrai si aucune vue du GIF ne laisse le tube presque vide."""
    with Image.open(os.path.join(RACINE, m["rel"])) as im:
        p = []
        for k in range(m["n"]):
            im.seek(k)
            p.append(sum(im.convert("RGBA").getchannel("A").histogram()[25:]))
    return min(p) > 0.4 * max(p)


def vitrine(alph, mot="BONSOIR"):
    """L'enseigne géante entre deux rangées ; que des images animées, sous 25 images/s. Les rangées vont du rouge au violet."""
    vifs = [a for a in alph if a["anim"] >= 20 and max(m["n"] * 1000 / m["ms"] for m in a["lettres"] if m["ms"]) < 25 and toujours_la(signe_de(a, "E"))]
    print("Vitrine :", len(vifs), "alphabets")
    teinte = lambda a: vers_hls(hx(a["c"][0]))[0]
    abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    file = sorted(((vifs[k % len(vifs)], signe_de(vifs[k % len(vifs)], abc[k * 5 % 26])) for k in range(56)), key=lambda x: teinte(x[0]))
    file = [(a, m) for a, m in file if m and m["ms"]]
    rang = lambda l, c: f'<div class="vt-rang{c}">' + f'<div class="vt-lot">{"".join(tube(m, a) for a, m in l)}</div>' * 2 + "</div>"
    grands = [a for a in vifs if max(a["ordre"][0]["w"], a["ordre"][0]["h"]) >= 130]
    lettres = "".join(f'<span class="vt-lettre">{tube(signe_de(a, c), a)}<b>{c}</b></span>' for c, a in ((c, grands[(k * 5 + 1) % len(grands)]) for k, c in enumerate(mot)))
    return f'<div class="vitrine" aria-hidden="true">{rang(file[::2], "")}<div class="vt-mot" data-mot="{mot}" style="--n:{len(mot)}"><span class="vt-m">{lettres}</span></div>{rang(file[1::2], " retour")}</div>'


def enseigne(texte, choisir, R, haut=""):
    """Un mot écrit avec de vraies lettres animées ; décor, le même texte est toujours écrit à côté."""
    h = ""
    for mot in texte.split():
        l = [m for m in (choisir(ch, k) for k, ch in enumerate(mot)) if m]
        h += '<span class="enseigne-mot">' + "".join(f'<img src="{R}{quote(m["rel"])}" alt="" width="{m["w"]}" height="{m["h"]}" decoding="async" style="--i:{k}">' for k, m in enumerate(l)) + "</span>"
    return f'<div class="enseigne {haut}" aria-hidden="true">{h}</div>'


def pages_alphabets(alph):
    R = "../"
    for k, a in enumerate(alph):
        av, ap, l = alph[k - 1], alph[(k + 1) % len(alph)], a["lettres"]
        ips = [m["n"] * 1000 / m["ms"] for m in l if m["ms"]]
        sortes = [pluriel(n, un, des) for n, un, des in ((sum(m["g"] == g for m in l), un, des) for g, un, des in (("maj", "majuscule", None), ("min", "minuscule", None), ("chiffre", "chiffre", None), ("signe", "autre signe", "autres signes"))) if n]
        if not ips:
            vie = "Les images sont fixes : leur tube ne vacille pas."
        else:
            combien = "Toutes sont animées" if len(ips) == len(l) else f"{pluriel(len(ips), 'image')} sur {len(l)} {'bougent' if len(ips) > 1 else 'bouge'}"
            bas, haut, mot = nombre(min(ips)), nombre(max(ips)), "image" if max(ips) < 1.95 else "images"
            vie = combien + (f", à {bas} {mot} par seconde." if bas == haut else f", de {bas} à {haut} {mot} par seconde.")
        manque = catalogue.MANQUES.get(a["num"])
        lettres = "".join(f'<li><a class="mini" href="{b["page"]}"{" aria-current=page" if b is a else ""} aria-label="{E(b["num"] + ", " + b["nom"])}">{b["num"]}</a></li>' for b in alph)
        corps = f"""<main id="contenu" class="alphabet">
{fil(R, (a["nom"], None))}
<section class="tete-alphabet" aria-labelledby="titre-alphabet" style="--c1:{a["c"][0]};--c2:{a["c"][1]}">
  <div class="tete-scene" id="zone-tube">{enseigne(a["nom"].replace("-", " ").replace("’", " "), lambda ch, _: signe_de(a, ch), R)}</div>
  <div class="tete-texte panneau">
    <p class="sur-titre">Alphabet {a["num"]} sur {len(alph)}</p>
    {titre_cinetique(a["nom"], "h1", "titre-alphabet")}
    <p class="intro">{E(a["texte"])}. {sortes[0].capitalize() if len(sortes) == 1 else ", ".join(sortes[:-1]) + " et " + sortes[-1]}. {vie}{f" Les majuscules {', '.join(manque[:-1])} et {manque[-1]} manquent dans le dossier." if manque else ""}</p>
    <p class="actions"><a class="bouton bouton-plein" href="bande.html#a={a["num"]}">✎ Perforer un message avec cet alphabet</a><button type="button" class="bouton" data-figer>❚❚ Figer les lettres</button></p>
  </div>
</section>
<div class="mur">{"".join(carte(m, a, R) for m in a["ordre"])}</div>
<nav class="voisins" aria-label="Alphabets voisins"><a class="bouton" href="{av["page"]}">← {E(av["nom"])}</a><a class="bouton" href="{ap["page"]}">{E(ap["nom"])} →</a></nav>
<nav class="lots" aria-label="Les {len(alph)} alphabets"><ul>{lettres}</ul></nav>
</main>"""
        ecrire(os.path.join(PAGES, a["page"]), page(f"{a['nom']} · Phosphorama", f"Alphabet {a['num']}, {a['nom']} : {a['texte'][0].lower() + a['texte'][1:]}. {len(l)} images.", R, corps, f' data-page="alphabet" data-alphabet="{a["num"]}"', classe="page-alphabet"))


# ------------------------------------------------------------------------------------------------ accueil, régie, vectorscope, bande
# dans la page, pas dans regie.js : écrit dès le départ, ce texte ne décale rien quand les tubes s'allument
AIDE_MUR = "À la souris\u00a0: survolez un tube pour voir sa lettre bouger, cliquez pour l’ouvrir. Au clavier, une fois sur le mur\u00a0: une lettre ou un chiffre allume ses tubes, les flèches vont de l’un à l’autre, Entrée ouvre, Échap éteint la sélection."


def canal(a):
    """Une ligne de la grille des alphabets : l'initiale de son nom, son nombre d'images, sa cadence en huit crans."""
    m = signe_de(a, a["nom"][0]) or a["ordre"][0]
    ips = [x["n"] * 1000 / x["ms"] for x in a["lettres"] if x["ms"]]
    moy = sum(ips) / len(ips) if ips else 0
    crans = min(8, max(1, round(math.log2(1 + moy) * 1.6))) if ips else 0
    dit = f"{nombre(moy)}\u00a0{'image' if moy < 1.95 else 'images'}/s" if ips else "fixe"
    return (f'<li><a class="canal" href="pages/{a["page"]}" data-i="{m["i"]}" data-curseur="↗ Ouvrir" style="--c1:{a["c"][0]};--c2:{a["c"][1]}"><span class="canal-num">{a["num"]}</span>'
            f'<span class="canal-fig {a["fond"]}"><img src="{quote(m["rel"])}" alt="" loading="lazy" decoding="async"></span><b>{E(a["nom"])}</b>'
            f'<span class="canal-crans" aria-hidden="true">{"".join("<i class=on></i>" if k < crans else "<i></i>" for k in range(8))}</span><small>{pluriel(a["nb"], "image")} · {dit}</small></a></li>')


def page_accueil(M, alph, mus, rem):
    n, anim = len(M), sum(m["ms"] > 0 for m in M)
    abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    place = [alph[k * 7 % len(alph)] for k in range(48)]
    depart = [(signe_de(a, abc[k % 26]) or a["ordre"][0], a) for k, a in enumerate(place)]   # le mur s'ouvre sur un A à Z pris dans 48 alphabets
    touches = "".join(f'<button type="button" class="touche" data-car="{c}" aria-pressed="false"><b>{c}</b><small></small></button>' for c in abc + "0123456789")
    postes = "".join(f'<li><a class="poste" href="pages/{f}"><span class="poste-num" aria-hidden="true">{g}</span><span class="poste-nom">{E(t)}</span><span class="poste-desc">{E(x)}</span></a></li>' for f, g, t, x in (
        ("regie.html", "01", "La régie", f"Les {nombre(n, 0)} tubes sur un seul mur, en grand. Zoomez, rangez-les, ou tapez un mot : il s’affiche en lettres faites de lettres."),
        ("vectorscope.html", "02", "Le vectorscope", "Un faisceau suit le contour d’une lettre. Ce même contour devient un son stéréo que l’on peut écouter et enregistrer."),
        ("bande.html", "03", "La bande", "Votre message perforé en code de téléscripteur, puis chanté en deux notes. Le site sait relire l’enregistrement."),
        ("ecoute.html", "04", "La salle d’écoute", f"{pluriel(len(mus), 'musique')}, {duree_fr(sum(m['duree'] for m in mus))} en tout. Quand l’une joue, le mur de l’accueil suit le son.")))
    corps = f"""<main id="contenu" class="accueil">
<section class="hero" aria-labelledby="titre-site">
  {vitrine(alph)}
  <div class="hero-pupitre">
    <div class="hero-titre">
      {titre_cinetique("Phosphorama")}
      <p class="sous-titre"><strong><span data-compte="{n}">{nombre(n, 0)}</span> lettres</strong>, chacune derrière son tube. Tapez un mot : elles l’écrivent.</p>
    </div>
    <div class="hero-cote">
      <label class="vt-champ">Écrire en lettres animées <input id="vt-champ" type="text" maxlength="16" autocomplete="off" spellcheck="false" placeholder="BONSOIR"></label>
      <p class="chiffres"><b data-compte="{len(alph)}">{len(alph)}</b> alphabets, <b data-compte="{anim}">{nombre(anim, 0)}</b> images qui bougent, <b data-compte="{len(mus)}">{len(mus)}</b> musiques.</p>
      <div class="actions"><a class="bouton bouton-plein" href="pages/regie.html">Entrer dans la régie</a><button type="button" class="bouton" data-spectacle>✺ Spectacle</button><button type="button" class="bouton" data-figer>❚❚ Figer les lettres</button></div>
    </div>
  </div>
</section>

<section class="presentation revele" aria-labelledby="t-presentation">
  <h2 id="t-presentation" class="titre-section">2084, équipe de nuit</h2>
  <div class="presentation-corps">
    <p class="intro">Il ne reste qu’une salle de contrôle à tubes cathodiques. On y garde allumées les lettres animées du vieux web : {len(alph)} alphabets, avec des chiens, des dragons, des glaces et un crâne en haut-de-forme.</p>
    <p class="intro">Tout bouge pour de vrai : l’enseigne, les deux rangées et le grand mur. Ouvrez un tube : ses mesures, ses couleurs et ses voisines s’affichent, et le <strong>vectorscope</strong> en trace le contour.</p>
    <p class="intro">Les écrans du haut changent la police et les thèmes, et ouvrent la musique. <kbd>Ctrl</kbd> <kbd>K</kbd> cherche une lettre, un alphabet ou une commande. Sans action, le mur finit par donner l’heure.</p>
  </div>
</section>

<section class="postes-section revele" aria-labelledby="t-postes">
  <h2 id="t-postes" class="titre-section">Les postes de travail</h2>
  <ol class="postes">{postes}</ol>
</section>

<section class="mur-total" aria-labelledby="t-total">
  <h2 id="t-total" class="titre-section">Les {nombre(n, 0)} tubes ensemble</h2>
  <div id="regie" data-vue="accueil" data-aide="{AIDE_MUR}"></div>
</section>

<section class="du-jour panneau revele" aria-labelledby="t-jour">
  <h2 id="t-jour" class="titre-section">La lettre du jour</h2>
  <div id="lettre-du-jour" class="jour-carte"></div>
</section>

<section class="canaux revele" aria-labelledby="t-canaux">
  <h2 id="t-canaux" class="titre-section">Les {len(alph)} canaux</h2>
  <p class="actions"><button type="button" class="bouton" data-figer>❚❚ Figer les lettres</button></p>
  <ol class="canal-liste">{"".join(canal(a) for a in alph)}</ol>
</section>

<section id="mur" class="mur-section" aria-labelledby="t-mur">
  <h2 id="t-mur" class="titre-section">Chercher une lettre</h2>
  <div class="mur-outils panneau">
    <div class="touches" role="group" aria-label="Choisir un signe">{touches}</div>
    <div class="mur-champs">
      <label class="champ">Rechercher <input id="mur-recherche" type="search" autocomplete="off" placeholder="dragon, K cupidon, dauphin…"></label>
      <label class="champ">Alphabet <select id="mur-alphabet"></select></label>
      <label class="champ">Trier <select id="mur-tri"></select></label>
    </div>
    <div class="mur-champs"><div id="mur-genres" class="filtres" role="group" aria-label="Sorte de signe"></div><div id="mur-mouv" class="filtres" role="group" aria-label="Mouvement"></div><button type="button" class="mini" id="mur-tubes">▦ Montrer sur le mur de tubes</button></div>
  </div>
  <p class="mur-compte" aria-live="polite"></p>
  <div class="mur" id="mur-grille">{"".join(carte(m, a, "") for m, a in depart)}</div>
  <p class="mur-plus"><button type="button" class="bouton" id="mur-plus">Afficher la suite</button></p>
</section>
</main>"""
    ecrire(os.path.join(RACINE, "index.html"), page(f"Phosphorama · {nombre(n, 0)} lettres, dont {nombre(anim, 0)} animées", f"{len(alph)} alphabets, {nombre(n, 0)} images dont {nombre(anim, 0)} animées : une régie cathodique où l’on lit, cherche, trace et transmet des lettres, hors ligne.",
                                                     "", corps, ' data-page="accueil"', classe="page-accueil", modules=("vitrine", "regie")))


def page_regie(M, alph):
    R = "../"
    liste = "".join(f'<li><a href="{a["page"]}">{a["num"]} · {E(a["nom"])}</a></li>' for a in alph)
    corps = f"""<main id="contenu" class="salle-regie">
{fil(R, ("La régie", None))}
<section class="tete-poste" aria-labelledby="titre-regie">
  {titre_cinetique("La régie", "h1", "titre-regie")}
  <p class="intro">Les {nombre(len(M), 0)} images, un tube chacune. Chaque lettre animée y bouge à sa propre vitesse, en huit vues au plus. « Par ressemblance » rapproche les images de couleurs, de formes et de mouvements voisins ; c’est une approximation. Pour zoomer : les touches + et −, ou Ctrl et la molette.</p>
</section>
<div id="regie" data-vue="salle" data-aide="{AIDE_MUR}"></div>
<details class="carte-liste panneau"><summary>La même collection en liste, alphabet par alphabet</summary><ul>{liste}</ul></details>
</main>"""
    ecrire(os.path.join(PAGES, "regie.html"), page("La régie · Phosphorama", f"Les {nombre(len(M), 0)} images sur un seul mur de tubes, à ranger de cinq façons, où l’on écrit avec les lettres.", R, corps, ' data-page="regie"', classe="page-regie", modules=("regie",)))


def page_vectorscope():
    R = "../"
    corps = f"""<main id="contenu" class="poste-vecteur">
{fil(R, ("Le vectorscope", None))}
<section class="tete-poste" aria-labelledby="titre-vecteur">
  {titre_cinetique("Le vectorscope", "h1", "titre-vecteur")}
  <p class="intro">Le contour de la lettre est calculé vue par vue, puis redessiné par un seul point lumineux. La position du point devient un son : gauche et droite dans l’oreille gauche, haut et bas dans l’oreille droite. Branché sur un oscilloscope en mode X-Y, le fichier WAV redessine la lettre.</p>
</section>
<div id="vectorscope"></div>
</main>"""
    ecrire(os.path.join(PAGES, "vectorscope.html"), page("Le vectorscope · Phosphorama", "Le contour d’une lettre animée tracé par un faisceau, écouté en stéréo, enregistré en WAV ou en SVG.", R, corps, ' data-page="vectorscope"', classe="page-vectorscope", modules=("vectorscope",)))


def page_bande(alph):
    R = "../"
    corps = f"""<main id="contenu" class="poste-bande">
{fil(R, ("La bande", None))}
<section class="tete-poste" aria-labelledby="titre-bande">
  {titre_cinetique("La bande", "h1", "titre-bande")}
  <p class="intro">Votre message est perforé en code Baudot (ITA2), celui des téléscripteurs : cinq trous par signe. Il s’écoute à 45,45 bauds, sur deux notes. Enregistrez le son, envoyez-le : ici, il redevient un texte écrit avec les vraies lettres.</p>
</section>
<div id="bande"></div>
</main>"""
    ecrire(os.path.join(PAGES, "bande.html"), page("La bande · Phosphorama", f"Un message en code de téléscripteur, écrit avec {len(alph)} alphabets, écouté, enregistré et relu.", R, corps, ' data-page="bande"', classe="page-bande", modules=("bande",)))


# ------------------------------------------------------------------------------------------------ salle d'écoute, lecteur
def piste(m, R, k):
    pics = "".join("0123456789abcdefghijklmnopqrstuvwxyz"[min(35, round(x * 35))] for x in m["pics"])
    t = E(m["titre"])
    return f"""<article class="piste revele" id="{m['id']}" data-son="{m['id']}" style="--i:{k % 10};--c1:{m['c'][0]};--c2:{m['c'][1]};--c3:{m['c'][2]}">
  <span class="disque"><canvas width="320" height="320" aria-hidden="true"></canvas></span>
  <div class="piste-corps">
    <h2 class="piste-titre">{t}</h2>
    <p class="piste-meta"><span class="duree">{mmss(m["duree"])}</span> · {nombre(m["poids"] / 1e6)} Mo</p>
    <div class="onde onde-cliquable" data-pics="{pics}" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Position dans « {t} » : cliquez sur l’onde ou utilisez les flèches ← →"></div>
    <div class="piste-commandes"><button type="button" class="piste-jouer" aria-label="Écouter « {t} »"><span aria-hidden="true">▶</span></button><span class="piste-temps">0:00 / {mmss(m["duree"])}</span></div>
  </div>
  <audio data-son="{m['id']}" src="{R}{quote(m['rel'])}" preload="none"></audio>
</article>"""


def page_ecoute(mus):
    R = "../"
    corps = f"""<main id="contenu" class="ecoute">
{fil(R, ("La salle d’écoute", None))}
<section class="ecoute-tete panneau tete" aria-labelledby="titre-ecoute">
  <div>{titre_cinetique("La salle d’écoute", "h1", "titre-ecoute")}
  <p class="intro">{pluriel(len(mus), "musique")} en mp3, {duree_fr(sum(m["duree"] for m in mus))} en tout, de la plus longue à la plus courte. Chaque disque est un œil magique, le petit tube vert des vieux postes de radio : seize secteurs, un par bande de fréquences, du grave à l’aigu, qui s’ouvrent avec le son. L’onde est calculée sur la vraie musique ; un clic dessus vous place dans le morceau.</p>
  <p class="actions"><button type="button" class="bouton bouton-plein" id="btn-musique-page">♫ Écouter en naviguant (lecteur en fenêtre)</button></p></div>
</section>
<section class="pistes" aria-label="Musiques">{"".join(piste(m, R, i) for i, m in enumerate(mus))}</section>
</main>"""
    ecrire(os.path.join(PAGES, "ecoute.html"), page("La salle d’écoute · Phosphorama", f"{pluriel(len(mus), 'musique')} avec leur onde et leur spectre réels.", R, corps, ' data-page="ecoute"', classe="page-ecoute"))


def secteurs(m):
    """Les 16 bandes du morceau ramenées entre 0 et 1 (racine : les bandes faibles restent visibles)."""
    b = np.array(m["bandes"], float)
    return [round(float(x), 3) for x in np.sqrt(b / (b.max() + 1e-9))]


def lecteur(mus):
    pl = [{"t": m["titre"], "s": "../" + quote(m["rel"]), "o": round(m["duree"], 2), "z": mmss(m["duree"]), "pics": [round(v, 2) for v in m["pics"][::2]],
           "g": m["c"], "sp": m["id"]} for m in mus]
    corps = f"""<main class="lecteur platine" aria-label="Lecteur de musique">
  <h1 class="platine-titre">♫ La salle d’écoute</h1>
  <div class="platine-scene" aria-hidden="true">
    <svg class="platine-onde" viewBox="-160 -160 320 320"><g id="onde-anneau"></g><circle class="platine-progres" r="152" pathLength="1000"></circle></svg>
    <div class="platine-disque"><canvas id="platine-figure" width="220" height="220" aria-hidden="true"></canvas></div>
  </div>
  <p id="titre-piste" class="titre-piste" aria-live="polite">…</p>
  <div class="temps"><span id="temps-ecoule">0:00</span><input id="progression" type="range" min="0" max="1000" value="0" aria-label="Position dans le morceau"><span id="temps-total">0:00</span></div>
  <div class="commandes">
    <button type="button" id="btn-alea" aria-pressed="false" aria-label="Aléatoire">⤮</button>
    <button type="button" id="btn-prec" aria-label="Précédent">⏮&#xFE0E;</button>
    <button type="button" id="btn-lecture" class="btn-lecture" aria-label="Lecture">▶</button>
    <button type="button" id="btn-suiv" aria-label="Suivant">⏭&#xFE0E;</button>
    <button type="button" id="btn-repet" aria-pressed="false" aria-label="Répéter la liste">↻</button>
  </div>
  <label class="volume">Volume <input id="volume" type="range" min="0" max="1" step="0.01" value="1"><span id="volume-val">100 %</span></label>
  <p id="vide" class="vide" hidden>Aucune musique dans ce dossier.</p>
  <ol id="liste" class="liste-pistes"></ol>
  <audio id="audio" preload="metadata"></audio>
</main>
<script>window.PLAYLIST = {json.dumps(pl, ensure_ascii=False).replace("</", "<\\/")};</script>
<script src="lecteur.js" defer></script>
<script src="platine.js" defer></script>"""
    ecrire(os.path.join(SITE, "musique.html"), page("♫ La salle d’écoute · Phosphorama", "Lecteur de musique en fenêtre.", "../", corps, lecteur=True, classe="page-lecteur"))

# ------------------------------------------------------------------------------------------------ données JS
POLICES = [["Calligraphie", "'Segoe Script','Brush Script MT',cursive"], ["Segoe UI", "'Segoe UI',system-ui,sans-serif"], ["Georgia", "Georgia,'Times New Roman',serif"],
           ["Palatino", "'Palatino Linotype','Book Antiqua',Palatino,serif"], ["Cambria", "Cambria,Georgia,serif"], ["Trebuchet", "'Trebuchet MS',sans-serif"],
           ["Verdana", "Verdana,Geneva,sans-serif"], ["Garamond", "Garamond,'EB Garamond',Georgia,serif"], ["Consolas", "Consolas,'Courier New',monospace"]]


AMBIANCE_JS = r"""(function () {
  "use strict";
  var H = document.documentElement, A = window.AMBIANCES;
  function lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  var NOMS = ["--fond", "--fond-carte", "--texte", "--accent1", "--accent2", "--bordure"];
  var auto = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
  /* Applique une ambiance : 6 couleurs de thème + 2 couleurs de la graine (moteur de lumière, titres) sur <html>. */
  window.appliquerAmbiance = function (slug, mode) {
    if (!A.l[slug]) slug = A.defaut;
    var a = A.l[slug], choisi = mode === "jour" || mode === "nuit" || mode === "auto" ? mode : "auto";
    var reel = choisi === "auto" ? (auto && auto.matches ? "nuit" : "jour") : choisi;
    var v = reel === "jour" ? a.j : a.s, g = a.g;
    for (var i = 0; i < 6; i++) H.style.setProperty(NOMS[i], v[i]);
    H.style.setProperty("--g1", g[0]); H.style.setProperty("--g2", g[1]); H.style.setProperty("--g3", v[3]);
    H.style.setProperty("--ambiance", "linear-gradient(135deg," + g[0] + "," + g[1] + ")");
    H.setAttribute("data-ambiance", slug); H.setAttribute("data-mode", reel); H.setAttribute("data-mode-choisi", choisi);
  };
  window.ambianceVoulue = function () {
    var mode = lire("mode");
    if (mode !== "jour" && mode !== "nuit" && mode !== "auto") mode = "auto"; // première visite : le réglage du système
    var slug = lire("ambiance") || A.defaut, num = H.getAttribute("data-alphabet");
    if (num && A.alphabets[num] && lire("cameleon") === "1") slug = A.alphabets[num];
    return [slug, mode];
  };
  var v = window.ambianceVoulue();
  window.appliquerAmbiance(v[0], v[1]);
  if (auto && auto.addEventListener) auto.addEventListener("change", function () { var w = [H.getAttribute("data-ambiance"), H.getAttribute("data-mode-choisi")]; if (w[1] === "auto") { window.appliquerAmbiance(w[0], w[1]); document.dispatchEvent(new CustomEvent("ambiance")); } });
  var p = lire("police"), P = window.POLICES, k = 0;
  for (var j = 0; j < P.length; j++) if (P[j][0] === p) k = j;
  H.style.setProperty("--police", P[k][1]);
})();
"""

def donnees(M, alph, mus, rem, grs, proche, pals, ambs):
    j = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    themes_ = {k: {"n": v["n"], "g": v["g"], "p": v["f"], "j": v["a"]["jour"], "s": v["a"]["nuit"]} for k, v in pals.items()}
    themes_.update({k: {**g, "j": ambs[k]["jour"], "s": ambs[k]["nuit"]} for k, g in grs.items()})
    amb = {"defaut": PALETTE, "ordre": list(themes_), "l": themes_, "alphabets": proche}
    assert len(themes_) <= 20 and PALETTE in themes_
    ecrire(os.path.join(SITE, "ambiances.js"), f"""/* Généré par generer.py — {len(pals)} thèmes du catalogue (défaut : {PALETTE}) + {len(grs)} tirés des alphabets, × jour/nuit (contraste vérifié), et polices.
   SYNCHRONE : anti-flash. */
window.AMBIANCES = {j(amb)};
window.POLICES = {j(POLICES)};
""" + AMBIANCE_JS)
    musiques = [{"id": m["id"], "nom": m["titre"], "d": round(m["duree"], 2), "g": m["c"], "f": secteurs(m), "ips": m["ips"], "rel": m["rel"]} for m in mus]
    js = f"""/* Généré par generer.py — données légères, chargées partout. Les mesures de chaque image sont dans mesures.js. */
window.NB = {len(M)};
window.ALPHABETS = {j([[a["num"], a["nom"], a["texte"], a["debut"], a["nb"], *a["c"], a["page"], a["fond"], a["dossier"]] for a in alph])};
window.REMARQUABLES = {j(rem)};
window.MUSIQUES = {j(musiques)};
window.FIGES = {j([m["i"] for m in M if m["fige"]])};
window.MODULES = {j(MODULES)};
"""
    ecrire(os.path.join(SITE, "donnees.js"), js)
    genres, places = ["maj", "min", "chiffre", "signe"], [0] * len(M)
    for a in alph:   # la place de chaque image sur sa page : la visionneuse suit cet ordre
        for k, m in enumerate(a["ordre"]):
            places[m["i"]] = k
    col = {"f": [m["rel"].split("/")[2] for m in M], "car": "".join(m["car"] for m in M), "t": [m["t"] for m in M], "g": "".join(str(genres.index(m["g"])) for m in M), "orne": [m["i"] for m in M if m["orne"]],
           "v": [m["v"] for m in M], "o": [m["o"] for m in M], "w": [m["w"] for m in M], "h": [m["h"] for m in M], "n": [m["n"] for m in M], "ms": [m["ms"] for m in M], "mouv": [round(m["mouv"] * 100) for m in M], "p": places,
           "c": "".join(c[1:] for m in M for c in m["c"]), "x": [round(m["x"] * 1e4) for m in M], "y": [round(m["y"] * 1e4) for m in M], "vois": [v for m in M for v in m["vois"]]}
    assert len(col["car"]) == len(M) and len(col["c"]) == 18 * len(M)
    ms = f"/* Généré par generer.py — une colonne par mesure, {len(M)} images. */\nwindow.MESURES = {j(col)};\n"
    ecrire(os.path.join(SITE, "mesures.js"), ms)
    for m in mus:   # un paquet par musique, chargé au premier ▶
        with open(os.path.join(SITE, "cache", "spectres", m["id"] + ".b64"), encoding="ascii") as f:
            ecrire(os.path.join(SITE, "spectres", m["id"] + ".js"), f'(window.SPECTRES=window.SPECTRES||{{}})["{m["id"]}"]={{i:{m["ips"]},d:"{f.read()}"}};\n')
    ecrire(os.path.join(SITE, "site.json"), json.dumps({"id": ID, "titre": f"Phosphorama · {nombre(len(M), 0)} lettres, dont {nombre(sum(m['ms'] > 0 for m in M), 0)} animées", "date": AUJOURDHUI, "palette": PALETTE,
                                                        "medias": len(M) + len(mus), "types": ["image", "audio", "musique"], "apercu": "_site/apercu.jpg", "curseur": CURSEUR}, ensure_ascii=False, indent=1))
    return len(js.encode("utf-8")), len(ms.encode("utf-8"))


def remarquables(alph):
    """Au moins 350 images, une par jour : les six plus vivantes de chaque alphabet, alphabets mêlés ; à défaut de mouvement, les plus grandes."""
    par = [sorted(a["lettres"], key=lambda m: (-(m["mouv"] * m["n"]), -m["w"] * m["h"]))[:6] for a in alph]
    return [par[(k * 23 + t * 7) % len(alph)][t]["i"] for t in range(6) for k in range(len(alph))]


# ------------------------------------------------------------------------------------------------ contrôle du contraste
SEUILS = {"texte": 7.0, "accent1": 4.8, "accent2": 3.3, "bordure": 3.0, "fond/accent1": 4.5}


def controle(ambs):
    echecs, lignes = [], []
    for gid, a in ambs.items():
        for mode in ("jour", "nuit"):
            m = a[mode + "_min"]
            for k, s in SEUILS.items():
                if m[k] < s:
                    echecs.append(f"{gid}/{mode} {k} {m[k]:.2f} < {s}")
            lignes.append((gid, mode, m))
    voile = hexa(mix((255, 255, 255), hx(NUIT), 0.88))   # nuit semi-opaque posée sur le blanc le plus fort
    fixes = [("Accueil pastels / encre #1f1020", ["#fbc2eb", "#a6c1ee", "#d4fc79", "#ffecd2", "#89f7fe", "#e0c3fc", "#ffd56b"], "#1f1020", 4.5),
             ("Musique miel / brun #2a1410", ["#f6c3cf", "#f3d9a0", "#e0965a"], "#2a1410", 4.5),
             (f"Dock, toast, allumage, ruban : phosphore clair {BLANC} sur nuit {NUIT} et châssis {SOIR}", [NUIT, SOIR], BLANC, 4.5),
             (f"Curseur : étiquette nuit {NUIT} sur phosphore clair {BLANC}", [BLANC], NUIT, 4.5),
             (f"Phosphore {FLAMME} sur nuit {NUIT} et châssis {SOIR}, et l'inverse", [NUIT, SOIR], FLAMME, 4.5),
             (f"Étiquettes du mur : {BLANC} sur voile de nuit 88 % au-dessus du blanc", [voile], BLANC, 4.5),
             (f"Étiquettes du mur : phosphore {FLAMME} sur le même voile", [voile], FLAMME, 4.5)]
    with open(os.path.join(SITE, "site.css"), encoding="utf-8") as f:   # objets du soir : les valeurs réelles de la feuille de style
        css = f.read()
    bas = dict(re.findall(r"--([\w-]+):\s*(#[0-9a-f]{6})", re.search(r"^\.soir[^{]*\{([^}]*)\}", css, re.M)[1]))
    fixes += [(f"Châssis : {k} {bas[k]} sur fond et carte", [bas["fond"], bas["fond-carte"]], bas[k], s) for k, s in (("texte", 4.5), ("accent1", 4.5), ("accent2", 3.0))]
    fixes.append((f"Châssis : bordure {bas['bordure']} sur fond et carte", [bas["fond"], bas["fond-carte"]], bas["bordure"], 3.0))
    for nom, fonds, txt, s in fixes:
        r = min(ratio(hx(txt), hx(f)) for f in fonds)
        lignes.append((nom, "fixe", {"ratio": r}))
        if r < s:
            echecs.append(f"{nom} {r:.2f} < {s}")
    d = {f"{mode} {k}": ambs[PALETTE][mode][i] for mode in ("jour", "nuit") for i, k in enumerate(("fond", "carte", "texte", "accent1", "accent2", "bordure"))}
    d.update({f"couleur fixe {c}": c for c in (NUIT, BLANC, FLAMME, SOIR, *bas.values(), *next(p[3] for p in themes.PALETTES if p[1] == PALETTE), *re.findall(r"initial-value:\s*(#[0-9a-f]{6})", css))})
    for k, c in d.items():   # §6.0 : jamais de bleu par défaut
        _, a, b = oklab(hx(c))
        h = math.degrees(math.atan2(b, a)) % 360
        if math.hypot(a, b) > 0.02 and 200 <= h <= 265:
            echecs.append(f"palette par défaut, {k} : teinte bleue {h:.0f}°")
    for k in SEUILS:
        p = min((l for l in lignes if l[1] != "fixe"), key=lambda l: l[2][k])
        print(f"  {k:<13} pire {p[2][k]:5.2f}:1  ({p[0]} / {p[1]})")
    for l in lignes:
        if l[1] == "fixe":
            print(f"  {l[0]:<86} {l[2]['ratio']:5.2f}:1")
    return echecs


# ------------------------------------------------------------------------------------------------ inscription
CURSEUR = {
    "forme": "figure de Lissajous de 34 px tracée en continu par un faisceau ; ses deux fréquences viennent du nombre de vues de l'image survolée, sa vitesse de sa cadence ; elle s'aplatit dans le sens du mouvement",
    "centre": "spot d'électrons : point phosphore clair #e6ffec de 5 px cerclé de nuit #020a04, sur le point visé exact",
    "couleur": "la figure passe de c1 à c2, les deux couleurs principales de l'image survolée ; au repos les verts de la palette",
    "trainee": "rémanence : le chemin du spot reste gravé en une ligne continue qui vire du clair au vert sombre puis s'éteint (canvas, 90 points au plus)",
    "survol": "balayage : une ligne d'électrons descend une fois sur l'élément visé puis reste dessous comme une règle graduée d'un trait par vue + étiquette avec la vraie lettre animée dedans",
    "clic": "extinction du tube : un trait horizontal se referme en point + 8 à 14 segments d'afficheur éjectés + onde de rémanence dans le shader",
}


def inscrire():
    reg = os.path.join(BIBLIO, "curseurs.json")
    if not os.path.isfile(reg):
        return print("curseurs.json introuvable : curseur non inscrit")
    with open(reg, encoding="utf-8") as f:
        r = json.load(f)
    mini = len(CURSEUR)
    for c in r["curseurs"]:
        if c["site"] != ID:
            diff = [k for k in CURSEUR if c.get(k) != CURSEUR[k]]
            assert len(diff) >= 3, f"curseur trop proche de {c['site']}"
            mini = min(mini, len(diff))
    r["curseurs"] = [c for c in r["curseurs"] if c["site"] != ID] + [dict(site=ID, date=AUJOURDHUI, univers="Phosphorama : dernière régie cathodique (2084), un tube par lettre animée", reference="_site/univers.md du site", **CURSEUR)]
    ecrire(reg, json.dumps(r, ensure_ascii=False, indent=2))
    print(f"Curseur inscrit dans curseurs.json ({len(r['curseurs'])} curseurs, au moins {mini} champs sur 6 différents de chaque autre).")


def apercu():
    """Photo de l'accueil prise par le pilote du banc, qui attend l'allumage des tubes."""
    png, pilote = os.path.join(SITE, "apercu.png"), os.path.join(SITE, "tests", "pleine.mjs")
    try:
        subprocess.run(["node", pilote, png, "apercu"], check=True, capture_output=True, timeout=120)
    except (OSError, subprocess.SubprocessError) as e:
        return print(f"Aperçu non refait ({type(e).__name__}) : apercu.jpg précédent gardé")
    im = Image.open(png).convert("RGB")
    im.thumbnail((640, 640))
    im.save(os.path.join(SITE, "apercu.jpg"), quality=86)
    os.remove(png)
    print("Aperçu : _site/apercu.jpg")


# ------------------------------------------------------------------------------------------------ principal
def fixes(M):
    """Images dont la première vue est vide, coupée ou un simple décor : une image fixe de la bonne vue sert à « Figer les lettres »."""
    from PIL import Image
    d = os.path.join(SITE, "fixes")
    os.makedirs(d, exist_ok=True)
    pleins = lambda im: sum(im.convert("RGBA").getchannel("A").histogram()[129:])
    for m in M:
        m["v"], m["fige"] = atlas.vue(m), False
        if not m["ms"] or not m["v"]:
            continue
        with Image.open(os.path.join(RACINE, m["rel"])) as im:
            un = pleins(im)
            im.seek(m["v"])
            m["fige"] = m["a"] in atlas.VUE or un < 0.75 * pleins(im)
            if m["fige"]:
                im.convert("RGBA").save(os.path.join(d, f'{m["i"]}.png'))


def main():
    inconnues = set(sys.argv[1:]) - {"--final", "--sans-inscription"}
    if inconnues:
        sys.exit(f"Option inconnue : {', '.join(sorted(inconnues))} (options : --final, --sans-inscription)")
    M, alph = lire_collection()
    fixes(M)
    mus, rem = lire_musiques(alph), remarquables(alph)
    assert len(set(rem)) == len(rem) >= 350
    grs, proche = graines(alph)
    # toutes les couleurs que la lumière ou le verre peuvent poser derrière un texte
    T = np.array([hx(c) for c in sorted({c for m in M for c in m["c"]} | {c for a in alph for c in a["c"]} | {c for t in themes.roue() for c in t[3]})], dtype=float)
    ambs = {k: ambiance([hx(c) for c in g["g"]], T) for k, g in grs.items()}
    pals = palettes(T)
    anim, ips = [m for m in M if m["ms"]], sorted(m["n"] * 1000 / m["ms"] for m in M if m["ms"])
    var = images.variance()
    print(f"Profil : {len(M)} images ({len(anim)} animées, {sum(m['n'] for m in M)} vues, {nombre(ips[0])} à {nombre(ips[-1])} images/s), {len(alph)} alphabets, {len(mus)} mp3 ({duree_fr(sum(m['duree'] for m in mus))})")
    poids = donnees(M, alph, mus, rem, grs, proche, pals, ambs)
    print(f"Données : donnees.js {poids[0] / 1e3:.0f} ko, mesures.js {poids[1] / 1e3:.0f} ko ; carte : {var:.0%} de l'information mesurée sur deux axes")
    page_accueil(M, alph, mus, rem)
    pages_alphabets(alph)
    page_regie(M, alph)
    page_vectorscope()
    page_bande(alph)
    page_ecoute(mus)
    lecteur(mus)
    attendues = {a["page"] for a in alph} | {"regie.html", "vectorscope.html", "bande.html", "ecoute.html"}
    for f in os.listdir(PAGES):   # une page d'une génération précédente devenue inutile
        if f.endswith(".html") and f not in attendues:
            os.remove(os.path.join(PAGES, f))
    print(f"Pages : index.html · pages/ ({len(alph)} alphabets, régie, vectorscope, bande, écoute) · _site/musique.html · Bureau à {MONTEE}")
    print("Modules : " + ", ".join(k for k, v in MODULES.items() if v))
    print("Écartés : " + ", ".join(k for k, v in MODULES.items() if not v))
    print(f"Palette choisie : {PALETTE} ; thèmes : {len(pals)} du catalogue + {len(grs)} alphabets × jour/nuit")
    for v in pals.values():
        print(f"  {v['n']:<26} jour {' '.join(v['a']['jour'])} | nuit {' '.join(v['a']['nuit'])}")
    print(f"Contraste (pire cas lumière {AURORE:.0%} / verre {VERRE:.0%} sur les {len(T)} couleurs distinctes de la collection) :")
    tous = {**ambs, **{k: v["a"] for k, v in pals.items()}}
    echecs = controle(tous)
    bas = sorted((k for k in tous if k != PALETTE), key=lambda k: min(tous[k][m + "_min"][x] / s for m in ("jour", "nuit") for x, s in SEUILS.items()))[:5]
    ecrire(os.path.join(SITE, "cache", "themes_a_mesurer.json"), json.dumps([PALETTE, *bas], ensure_ascii=False))
    if echecs:
        print("ÉCHECS :\n  " + "\n  ".join(echecs))
        sys.exit(1)
    print("Contraste : 0 échec")
    if "--sans-inscription" not in sys.argv:
        inscrire()
        apercu()
        a = os.path.join(BIBLIO, "actualiser_sites.py")
        if os.path.isfile(a):
            subprocess.run([sys.executable, a])


if __name__ == "__main__":
    main()
