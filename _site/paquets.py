# -*- coding: utf-8 -*-
"""Paquets : les octets des images de chaque alphabet en base64, pour lire leurs pixels en file:// (une image locale rend un canvas illisible).

Écrit _site/paquets/NN.js : (window.PAQUETS=window.PAQUETS||{})["NN"]=[base64, …], dans l'ordre des images montrées (NN : numéro de l'alphabet).
Un GIF garde ses octets exacts. BMP et JPG deviennent des GIF en mémoire : gif.js n'a ainsi qu'un seul format à lire.
Les originaux sont ouverts en lecture seule. Ces paquets ne se publient pas en ligne.
"""
import base64
import io
import json
import os
import sys
from itertools import groupby

from PIL import Image

import catalogue
import images

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, "paquets")


def octets(chemin):
    with open(chemin, "rb") as f:
        brut = f.read()
    if brut[:4] == b"GIF8":
        return brut
    im = Image.open(io.BytesIO(brut))
    if im.mode != "P":  # 256 couleurs au plus par GIF ; sans tramage, les aplats restent nets
        im = im.convert("RGB").quantize(256, dither=Image.Dither.NONE)
    s = io.BytesIO()
    im.save(s, "GIF")
    return s.getvalue()


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    os.makedirs(SORTIE, exist_ok=True)
    total = nb = 0
    for a, l in groupby(images.liste(), key=lambda x: x[0]):
        num = list(catalogue.A)[a]
        liste = [base64.b64encode(octets(os.path.join(images.RACINE, rel))).decode() for _, _, rel in l]
        texte = '(window.PAQUETS=window.PAQUETS||{})["%s"]=%s;\n' % (num, json.dumps(liste, separators=(",", ":")))
        with open(os.path.join(SORTIE, num + ".js"), "w", encoding="ascii", newline="\n") as f:
            f.write(texte)
        total += len(texte)
        nb += len(liste)
    assert nb == 1637, nb
    print("paquets : %d images, %.1f Mo dans %s" % (nb, total / 1e6, SORTIE))


if __name__ == "__main__":
    main()
