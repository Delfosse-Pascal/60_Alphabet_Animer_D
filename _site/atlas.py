"""Atlas du mur de tubes : une vignette par image montrée →  python _site/atlas.py  écrit _site/atlas.js (window.ATLAS).

n, cols, cote : la vignette i est en colonne i % cols, ligne i // cols ; src : l'image en base64 (en file://, une image locale est refusée comme texture WebGL).
tons[i] : "1" si la lettre se lit mieux sur un écran clair, "0" sur un écran sombre.  Images sources en lecture seule.
"""
import base64
import concurrent.futures as cf
import io
import json
import math
import os

import numpy as np
from PIL import Image

from couleurs import lin

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
COTE, MARGE = 48, 2  # marge : au deuxième niveau de mipmap, une case ne déborde pas sur sa voisine
CLAIR, SOMBRE = (232, 251, 238), (5, 26, 13)  # les deux écrans de regie.js
MAXI = 2.5e6
VUES = 8  # vues gardées par image animée : 6 281 cases, une texture de moins de 4 096 px
# Alphabets (rang - 1) dont la vue la plus pleine montre un décor, une lettre à l'envers ou coupée ; puis deux lettres filantes
VUE = {11: 2, 35: 4, 45: 5, 55: 0, 56: 0}
VUE_IMAGE = {(29, 11): 8, (29, 14): 7}


def vue(m):
    """La vue qui montre le mieux la lettre."""
    v = VUE_IMAGE.get((m["a"], m["r"]), VUE.get(m["a"], m["pl"]))
    return min(v, m["n"] - 1)


def lum(a):
    v = np.asarray(a, float) / 255
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4) @ np.array([0.2126, 0.7152, 0.0722])


assert abs(float(lum((255, 0, 0))) - 0.2126 * lin(255)) < 1e-9


def vignette(m):
    im = Image.open(os.path.join(RACINE, m["rel"]))
    if m["n"] > 1:
        im.seek(vue(m))
    im = im.convert("RGBA")
    boite = im.getchannel("A").point(lambda v: 255 * (v > 24)).getbbox() or (0, 0, *im.size)
    im = im.crop(boite).convert("RGBa")  # alpha prémultiplié : pas de liseré sombre à la réduction
    z = (COTE - 2 * MARGE) / max(im.size)
    im = im.resize([max(1, round(c * z)) for c in im.size], Image.Resampling.LANCZOS).convert("RGBA")
    a = np.asarray(im).reshape(-1, 4)
    p = lum(a[a[:, 3] > 128][:, :3])
    ecart = lambda fond: np.abs(np.log((p + 0.05) / (float(lum(fond)) + 0.05))).mean()
    b = io.BytesIO()
    im.save(b, "PNG")
    return b.getvalue(), "1" if ecart(CLAIR) >= ecart(SOMBRE) else "0"


def mouvement(m):
    """Jusqu'à VUES vues prises à intervalles réguliers de la boucle, toutes dans le même cadre."""
    im, vues, fins = Image.open(os.path.join(RACINE, m["rel"])), [], []
    for k in range(m["n"]):
        im.seek(k)
        vues.append(im.convert("RGBA"))
        d = im.info.get("duration", 0) or 0
        fins.append((fins[-1] if fins else 0) + (d if d > 10 else 100))  # 0 ou 10 ms : 100 ms, comme les navigateurs
    n = min(m["n"], VUES)
    prises = [vues[next(k for k, f in enumerate(fins) if f > (j + 0.5) * fins[-1] / n)] for j in range(n)]
    b = [v.getchannel("A").point(lambda x: 255 * (x > 24)).getbbox() for v in prises]
    b = [x for x in b if x] or [(0, 0, *im.size)]
    boite = (min(x[0] for x in b), min(x[1] for x in b), max(x[2] for x in b), max(x[3] for x in b))
    z = (COTE - 2 * MARGE) / max(boite[2] - boite[0], boite[3] - boite[1])
    res = []
    for v in prises:
        v, s = v.crop(boite).convert("RGBa"), io.BytesIO()
        v.resize([max(1, round(c * z)) for c in v.size], Image.Resampling.LANCZOS).convert("RGBA").save(s, "PNG")
        res.append(s.getvalue())
    return res, fins[-1] / 1000 if n > 1 else 0


def animer(mesures):
    """_site/paquets/mouvement.js : toutes les vues, pour que chaque tube du mur bouge.  Comme les autres paquets, il ne se publie pas : sans lui, le mur garde ses vignettes fixes."""
    with cf.ProcessPoolExecutor(4) as ex:
        res = list(ex.map(mouvement, mesures, chunksize=16))
    nb = [len(v) for v, _ in res]
    cols = math.ceil(math.sqrt(sum(nb)))
    haut = math.ceil(sum(nb) / cols) * COTE
    assert cols * COTE <= 4096 and haut <= 4096, (cols * COTE, haut)
    atlas = Image.new("RGBA", (cols * COTE, haut))
    for i, png in enumerate(p for v, _ in res for p in v):
        v = Image.open(io.BytesIO(png))
        atlas.paste(v, (i % cols * COTE + (COTE - v.width) // 2, i // cols * COTE + (COTE - v.height) // 2))
    b = io.BytesIO()
    atlas.save(b, "WEBP", quality=72, alpha_quality=80, method=4)
    d = {"cols": cols, "nb": nb, "s": [round(t, 2) for _, t in res], "src": "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode("ascii")}
    with open(os.path.join(ICI, "paquets", "mouvement.js"), "w", encoding="ascii", newline="\n") as f:
        f.write("window.MOUVEMENT=" + json.dumps(d, separators=(",", ":")) + ";\n")
    print("mouvement :", sum(nb), "vues,", atlas.size, "px,", round(b.tell() / 1e6, 1), "Mo")


def main():
    with open(os.path.join(ICI, "cache", "mesures.json"), encoding="utf-8") as f:
        mesures = json.load(f)
    with cf.ProcessPoolExecutor(4) as ex:
        res = list(ex.map(vignette, mesures, chunksize=32))
    cols = math.ceil(math.sqrt(len(res)))
    atlas = Image.new("RGBA", (cols * COTE, math.ceil(len(res) / cols) * COTE))
    for i, (png, _) in enumerate(res):
        v = Image.open(io.BytesIO(png))
        atlas.paste(v, (i % cols * COTE + (COTE - v.width) // 2, i // cols * COTE + (COTE - v.height) // 2))
    alpha = np.asarray(atlas.getchannel("A"))
    vides = [i for i in range(len(res)) if alpha[i // cols * COTE:, i % cols * COTE:][:COTE, :COTE].max() < 128]
    assert not vides, f"cases vides : {vides}"
    b = io.BytesIO()
    atlas.save(b, "WEBP", quality=70, alpha_quality=80, method=6)
    tons = "".join(t for _, t in res)
    d = {"n": len(res), "cols": cols, "cote": COTE, "tons": tons, "src": "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode("ascii")}
    js = "window.ATLAS=" + json.dumps(d, separators=(",", ":")) + ";\n"
    assert len(js) <= MAXI, f"atlas trop lourd : {len(js)} octets"
    with open(os.path.join(ICI, "atlas.js"), "w", encoding="ascii", newline="\n") as f:
        f.write(js)
    print(len(res), "vignettes,", atlas.size, "px,", round(len(js) / 1e6, 2), "Mo ;", tons.count("0"), "sur écran sombre")
    animer(mesures)
    return atlas


if __name__ == "__main__":
    main().convert("RGBA").save(os.path.join(ICI, "cache", "atlas.png"))
