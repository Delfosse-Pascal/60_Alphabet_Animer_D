"""Mesures des images montrées (lecture seule) → _site/cache/mesures.json, dans l'ordre du catalogue.

Par image : taille, nombre de vues, durée de la boucle, cadence, mouvement, 3 couleurs dominantes, vue la plus pleine,
place sur la carte (analyse en composantes principales) et 3 plus proches voisines.
"""
import concurrent.futures as cf
import json
import os
import sys

import numpy as np
from PIL import Image

import catalogue

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
SORTIE = os.path.join(ICI, "cache", "mesures.json")
VARIANCE = os.path.join(os.path.dirname(SORTIE), "variance.txt")


def oklab(rgb):
    """Tableau (n, 3) sRGB 0-255 → OKLab."""
    c = np.asarray(rgb, float) / 255
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    m = c @ np.array([[0.4122214708, 0.2119034982, 0.0883024619], [0.5363325363, 0.6806995451, 0.2817188376], [0.0514459929, 0.1073969566, 0.6299787005]])
    return np.cbrt(m) @ np.array([[0.2104542553, 1.9779984951, 0.0259040371], [0.7936177850, -2.4285922050, 0.7827717662], [-0.0040720468, 0.4505937099, -0.8086757660]])


def liste():
    """(alphabet, rang, chemin relatif) pour chaque image, fichiers triés par nom."""
    for a, (num, dos) in enumerate(zip(catalogue.A, catalogue.dossiers())):
        noms, r = sorted(os.listdir(os.path.join(catalogue.IMAGES, dos))), 0
        for f, s in zip(noms, catalogue.A[num]["serie"]):
            if s[0] != "~":   # la même lettre en plus petit : listée dans cache/reencodages.json
                yield a, r, f"image/{dos}/{f}"
                r += 1


def reencodages():
    """Les images qui existent en deux tailles : la plus grande est montrée, l'autre est seulement notée."""
    res = []
    for num, dos in zip(catalogue.A, catalogue.dossiers()):
        s, noms = catalogue.A[num]["serie"], sorted(os.listdir(os.path.join(catalogue.IMAGES, dos)))
        res += [{"montree": f"image/{dos}/{noms[s.index(x[1:])]}", "autre_taille": f"image/{dos}/{f}"} for f, x in zip(noms, s) if x[0] == "~"]
    return res


def mesurer(t):
    a, r, rel = t
    im = Image.open(os.path.join(RACINE, rel))
    w, h = im.size
    n, ms, vues, lues = getattr(im, "n_frames", 1), 0, [], []
    for k in range(n):
        try:
            im.seek(k)
            v = np.asarray(im.convert("RGBA"))
        except (OSError, EOFError):  # vue tronquée : le navigateur garde la précédente
            break
        d = im.info.get("duration", 0) or 0
        ms += 100 if d <= 10 else d  # règle des navigateurs : un délai de 0 ou 10 ms vaut 100 ms
        vues.append(v)
        lues.append(int((v[..., 3] > 128).sum()))
    pleine = int(np.argmax(lues))
    v = vues[pleine]
    pix = v[v[..., 3] > 128][:, :3]
    mouv = 0.0
    if len(vues) > 1:
        mouv = float(np.mean([np.abs(vues[k].astype(int) - vues[k - 1]).max(2).mean() for k in range(1, len(vues))])) / 255
    q = Image.fromarray(pix.reshape(1, -1, 3)).quantize(6, Image.Quantize.MEDIANCUT)
    nb = np.bincount(np.asarray(q).ravel())  # une image de deux couleurs n'en rend que deux
    p = np.array(q.getpalette()[:3 * len(nb)]).reshape(-1, 3)
    lab = oklab(p)
    sat = np.hypot(lab[:, 1], lab[:, 2])
    ordre = np.argsort(-(nb / nb.sum()) * (0.15 + sat * 5))  # une couleur vive passe devant un grand aplat gris
    choix = [int(ordre[0])]
    for k in ordre[1:]:
        if len(choix) < 3 and nb[k] and min(np.linalg.norm(lab[k] - lab[j]) for j in choix) > 0.08:
            choix.append(int(k))
    while len(choix) < 3:
        choix.append(choix[-1])
    lp = oklab(pix)
    hist = np.histogram(lp[:, 0], 32, (0, 1))[0] / len(lp)
    ent = float(-(hist[hist > 0] * np.log2(hist[hist > 0])).sum())
    emp = [*lab[choix].ravel(), lp[:, 0].mean(), lp[:, 0].std(), np.hypot(lp[:, 1], lp[:, 2]).mean(), ent, np.log(w / h), len(pix) / (w * h), np.log1p(n), mouv * 4]
    return {"a": a, "r": r, "rel": rel, "o": os.path.getsize(os.path.join(RACINE, rel)), "w": w, "h": h, "n": len(vues), "ms": ms if len(vues) > 1 else 0,
            "mouv": round(mouv, 4), "pl": pleine, "c": ["#%02x%02x%02x" % tuple(p[k]) for k in choix], "emp": [round(float(x), 4) for x in emp]}


def carte(l):
    """Ajoute x, y (0-1) et vois (3 plus proches, un seul par alphabet pour rester varié)."""
    E = np.array([m.pop("emp") for m in l])
    Z = (E - E.mean(0)) / (E.std(0) + 1e-9)
    U, S, _ = np.linalg.svd(Z, full_matrices=False)
    part = float((S[:2] ** 2).sum() / (S ** 2).sum())
    print("carte : %.0f %% de la variance sur deux axes" % (100 * part))
    P = U[:, :2] * S[:2]
    rang = np.argsort(np.argsort(P, axis=0), axis=0) / (len(l) - 1)  # moitié rang, moitié distance : la foule du centre s'étale
    P = (P - P.min(0)) / np.ptp(P, axis=0)
    P = 0.5 * P + 0.5 * rang
    a = np.array([m["a"] for m in l])
    for i, m in enumerate(l):
        d = ((Z - Z[i]) ** 2).sum(1)
        v, vus = [], {a[i]}
        for j in np.argsort(d, kind="stable"):
            if a[j] not in vus:
                v.append(int(j))
                vus.add(a[j])
                if len(v) == 3:
                    break
        m.update(x=round(float(P[i, 0]), 4), y=round(float(P[i, 1]), 4), vois=v)
    return part


def mesures(force=False):
    """Relit le cache si aucun fichier n'a changé, sinon mesure tout (moitié des cœurs, 8 processus au plus)."""
    l = list(liste())
    cle = [[rel, os.path.getsize(os.path.join(RACINE, rel))] for _, _, rel in l]
    if not force and os.path.exists(SORTIE):
        with open(SORTIE, encoding="utf-8") as f:
            c = json.load(f)
        if [[m["rel"], m["o"]] for m in c] == cle:
            return c
    with cf.ProcessPoolExecutor(min(8, max(1, (os.cpu_count() or 2) // 2))) as ex:
        m = list(ex.map(mesurer, l, chunksize=24))
    for x, (a, r, _) in zip(m, l):
        num = list(catalogue.A)[a]
        s = [c for c in catalogue.A[num]["serie"] if c[0] != "~"][r]
        x["car"], x["t"] = catalogue.lire(num, s)
        x["g"], x["orne"] = catalogue.genre(s), False
    part = carte(m)
    os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
    with open(VARIANCE, "w", encoding="ascii") as f:
        f.write(repr(part))
    with open(SORTIE, "w", encoding="utf-8") as f:
        json.dump(m, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(ICI, "cache", "reencodages.json"), "w", encoding="utf-8") as f:
        json.dump(reencodages(), f, ensure_ascii=False, indent=1)
    return m


def variance():
    """Part de l'information mesurée que gardent les deux axes de la carte."""
    if not os.path.exists(VARIANCE):
        mesures(force=True)
    with open(VARIANCE, encoding="ascii") as g:
        return float(g.read())


if __name__ == "__main__":
    catalogue.controle()
    m = mesures("--force" in sys.argv)
    assert len(m) == 1637 and all(len(set(x["vois"])) == 3 and 0 <= x["x"] <= 1 and 0 <= x["y"] <= 1 for x in m)
    anime = [x for x in m if x["n"] > 1]
    ips = sorted(x["n"] * 1000 / x["ms"] for x in anime)
    print(len(m), "images,", len(anime), "animées,", sum(x["n"] for x in m), "vues ; cadence", round(ips[0], 1), "à", round(ips[-1], 1), "i/s, médiane", round(ips[len(ips) // 2], 1))
    print("boucle la plus longue :", max(x["ms"] for x in m), "ms ; plus grand côté :", max(max(x["w"], x["h"]) for x in m), "px ; plus de vues :", max(x["n"] for x in m))
    print(m[0])
