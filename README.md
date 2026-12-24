# 60_Alphabet_Animer_D : « Phosphorama »

Un site statique pour parcourir 59 alphabets : 1 637 images, dont 1 073 animées. Chaque lettre est derrière son tube cathodique ; un mot tapé s'écrit avec les vraies images.

- **Site en ligne** : <https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/60_Alphabet_Animer_D/index.html> (l'adresse du site complet, avec ses images ; elle montre la version qui y a été déposée en dernier)
- **En local** : ouvrez `index.html` d'un double-clic, depuis le dossier complet qui contient les images et les musiques. Aucun serveur, aucune installation.

## Les images et les musiques ne sont pas dans ce dépôt

Ce dépôt ne contient que les fichiers texte du site : HTML, CSS, JavaScript, JSON, Python, Markdown. Un clone affiche donc les pages sans leurs images ; seul le mur de tubes garde ses vignettes, fixes, écrites dans `atlas.js`. Le site complet s'ouvre depuis le dossier local, qui contient en plus :

| Dossier local | Contenu |
|---|---|
| `image/01` à `59` | 1 663 GIF : 1 637 montrés, et 26 versions plus petites des mêmes images, gardées sans être montrées |
| `musique/` | 13 fichiers mp3, 2 h 06 min |
| `_site/paquets/` | les vues de chaque GIF, pour le vectorscope (refait par `paquets.py`), et `mouvement.js`, qui fait bouger le mur (refait par `atlas.py`) |
| `_site/fixes/` | 131 images fixes, pour les GIF dont la première vue est vide ou incomplète (refait par `generer.py`) |
| `_site/spectres/` | le spectre des 13 musiques (refait par `generer.py`) |
| `_site/tests/` | le banc de test et le contrôle des liens |
| `_site/cache/` | les mesures déjà faites |

Les images étaient auparavant rangées à la racine, dans soixante dossiers numérotés ; l'ancien site reste dans l'historique du dépôt.

## Ce qu'on peut y faire

- **L'enseigne de l'accueil** : un mot écrit en grand avec les vraies images animées, entre deux rangées de tubes qui défilent. Un tube après l'autre change d'alphabet. Tapez votre mot, elle l'écrit.
- **La régie** (`pages/regie.html`) : les 1 637 tubes dans une seule scène WebGL2, où chaque lettre animée bouge à sa vitesse. Tapez un mot, le mur l'écrit. Tapez une lettre, ses tubes se rassemblent. Cinq rangements : par couleur, par alphabet, de A à Z, par cadence, par ressemblance.
- **Le vectorscope** (`pages/vectorscope.html`) : le contour d'une lettre devient un trait et un son. Le fichier WAV, branché sur un oscilloscope en mode XY, redessine la lettre.
- **La bande perforée** (`pages/bande.html`) : un message codé comme sur un téléscripteur, avec les vraies lettres. Il se transmet en son et se relit depuis un fichier WAV.
- **Le mur d'images** : chercher par signe, par alphabet, par mot, trier par couleur, cadence ou ressemblance.
- **La salle d'écoute** : 13 musiques, avec leur onde et leur spectre réels.
- Vingt thèmes, dont huit tirés des alphabets, chacun en clair et en sombre, neuf polices, une console de commandes (`Ctrl` + `K`), un spectacle en plein écran, un bouton pour figer toutes les lettres.

## La barre du haut

Sept écrans, toujours visibles : **Accueil**, **Calligraphie** (police du texte), **Thèmes**, **Musique**, **Console**, **Hasard** (une lettre au hasard) et **Spectacle**. Le thème de départ est *Terminal 2084*. Le thème, la clarté et la police choisis sont retenus d'une page à l'autre.

Le bouton **Musique** ouvre une petite fenêtre, pour que la musique continue quand on change de page. Si le navigateur la bloque, autorisez les fenêtres pop-up pour ce site.

## Raccourcis

| Touche | Effet |
|---|---|
| `Ctrl` + `K` ou `/` | la console : chercher une lettre, un alphabet, une musique, ou lancer une commande |
| `←` `→` dans la visionneuse | image précédente, image suivante |
| une lettre, sur le mur de tubes | rassemble ses tubes ; les flèches vont de l'un à l'autre, `Entrée` ouvre, `Échap` relâche |
| `Échap` | ferme la fenêtre ouverte |

## Technologies

HTML, CSS, JavaScript et GLSL écrits à la main, sans framework ni bibliothèque. Les pages sont produites par un script Python (NumPy et Pillow). Le site fonctionne hors ligne ; en ligne, il ajoute les menus communs aux autres sites de la collection.

Les capacités récentes de Chrome sont utilisées quand elles existent ; sinon le site s'en passe :

| Capacité | Sert à | Sans elle |
|---|---|---|
| WebGL2 | le mur de tubes et la lumière d'ambiance | dessin en canvas 2D, dégradé CSS |
| OffscreenCanvas dans un Worker | le tracé du vectorscope | tracé sur le fil principal |
| `shape()` dans `clip-path` | le bas courbe des écrans | coins arrondis |
| View Transitions | le fondu entre deux thèmes | changement immédiat |
| Animations liées au défilement | l'apparition des blocs | `IntersectionObserver` |
| Screen Wake Lock | l'écran allumé pendant le spectacle | rien ne manque |

## Organisation

| Fichier | Rôle |
|---|---|
| `index.html` | l'accueil |
| `pages/01-….html` à `59-….html` | un alphabet par page |
| `pages/regie.html`, `vectorscope.html`, `bande.html`, `ecoute.html` | le mur de tubes, le vectorscope, la bande perforée, la salle d'écoute |
| `_site/site.js`, `effets.js`, `lumiere.js` | navigation, thèmes et curseur ; mur, visionneuse et spectacle ; lumière d'ambiance |
| `_site/vitrine.js`, `regie.js`, `vectorscope.js`, `bande.js`, `gif.js`, `visionneuse.js` | les modules propres à ce site |
| `_site/site.css`, `pieces.css` | la mise en forme |
| `_site/catalogue.py` | le nom de chaque alphabet et la lettre de chaque image |
| `_site/images.py`, `medias.py`, `atlas.py`, `paquets.py` | les mesures des images et des musiques, les vignettes du mur, les vues des GIF |
| `_site/generer.py`, `themes.py` | écrit toutes les pages et contrôle les contrastes ; calcule les thèmes |
| `_site/univers.md` | l'idée du site et ses choix |

## Refaire le site

Depuis le dossier local complet, avec Python 3.12 ou plus récent, NumPy et Pillow :

```powershell
python _site\images.py
python _site\atlas.py
python _site\paquets.py
python _site\generer.py --sans-inscription
```

Les trois premières commandes ne servent que si les images ont changé. `medias.py` a besoin de `ffmpeg` et n'est lancé que si une musique a changé.

Le banc de test pilote Chrome (Node 22 ou plus récent) ; il est dans le dossier local, pas dans ce dépôt :

```powershell
node _site\tests\garde.mjs --neuf socle horsligne liens modules retouches contraste optique a11y reduit capacites perf
```

## Accessibilité

Contraste calculé pour chaque thème (4,5:1 au moins pour le texte), navigation au clavier, lettres figées et animations coupées quand le système demande moins de mouvement.

---
*Collection de Pascal Delfosse — <https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/>*
