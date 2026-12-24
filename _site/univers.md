# Phosphorama : l'univers du site

**Idée.** La dernière salle de contrôle à tubes cathodiques. On y garde allumées les lettres animées du vieux web, une par tube.

**Projection : 2084.** Les écrans n'existent plus, l'image se pose directement sur l'œil. Il reste une salle de veille, avec des tubes en verre et du phosphore.
Une équipe de nuit y maintient 1 637 lettres en service. Chaque tube montre une seule lettre et ne s'éteint jamais. La nuit, quand personne ne touche à rien, le mur donne l'heure.

**Ambiance** : nocturne, technique, attentive.

**Palette : Terminal 2084** (choix de l'utilisateur) : `#39ff6a · #0f9d3f · #b6ffc9`, nuit `#020a04`, jour `#eafbee`. Couleurs fixes : phosphore clair `#e6ffec`, phosphore `#8dffab`, châssis `#07170c`.
La roue propose 12 thèmes du catalogue sur l'anneau extérieur et 8 thèmes tirés des alphabets sur l'anneau intérieur.

**Matières du futur**
- verre bombé rémanent : les écrans du dock, des cartes et des vignettes ont un bas courbe et gardent la trace de ce qui vient de passer ;
- phosphore vert : le texte et les traits ont l'air émis, jamais imprimés ;
- châssis froid : les panneaux qui portent les écrans.

**Typographie** : titres en Bahnschrift (police variable de Windows), texte dans la police choisie (Segoe Script au départ), commandes en Segoe UI, mesures en Consolas.

**Shader** (`lumiere.js`) : derrière les pages, une flamme de plasma vue à travers le masque à points d'un tube, avec une trace d'oscilloscope et une barre qui défile. En tête de chaque alphabet,
un écran radar : le balayage tourne et réveille des échos. Il reçoit les couleurs du thème ou de la lettre regardée, le pointeur, le dernier clic, le défilement et les 16 bandes du son.

**Signature animée**
- titres : chaque lettre se décode avant d'apparaître ;
- changement de page : l'écran se ferme en un trait à la hauteur du clic, puis se rouvre sur la page suivante ;
- dock : un châssis de sept petits écrans ; le filament de chacun suit le niveau de la musique ;
- enseigne de l'accueil (`vitrine.js`) : un mot en grands tubes, chacun change de chaîne à son tour ; deux rangées de tubes défilent en sens contraire ;
- allumage : un trait s'ouvre en image, une fois par session ;
- veille : le mur passe en plein écran et écrit l'heure avec ses tubes.

**Curseur : le spot.** Un point d'électrons, exactement sur la cible. Autour, une figure de Lissajous dont les fréquences viennent du nombre de vues de l'image survolée, et la vitesse de sa cadence.
Son chemin reste gravé un instant, comme sur un écran lent. Une ligne balaie la carte visée, puis reste dessous, graduée d'un trait par vue. Au clic, l'image se referme en un trait et 8 à 14 segments d'afficheur s'envolent.

**Modules signature**
1. **La régie** (`regie.js`) : 1 637 tubes dans une seule scène WebGL2, cinq rangements. Chaque lettre animée y bouge à sa vitesse, en huit vues au plus. Un mot tapé s'écrit avec les tubes, en prenant d'abord ceux qui montrent les lettres du mot.
   En musique, le mur devient un vumètre à 16 bandes. *Pourquoi* : voir toute la collection d'un coup, et s'en servir. *Réagit au contenu en temps réel.*
2. **Le vectorscope** (`vectorscope.js`) : le contour de chaque vue devient un trait, dessiné hors du fil principal (OffscreenCanvas dans un Worker), et un son en deux voies : branché sur un oscilloscope en mode XY,
   il redessine la lettre. Export WAV et SVG. *Pourquoi* : entendre et voir la forme d'une lettre. *Emploie une capacité « futur » du radar.*
3. **La bande perforée** (`bande.js`) : un message codé en ITA2, le code des téléscripteurs. Chaque colonne porte la vraie lettre animée, chaque trou se perce ou se bouche d'un clic.
   Le message se transmet en son, à 45,45 bauds sur deux fréquences, et un fichier WAV se relit. *Pourquoi* : écrire avec la collection, et garder le message.

**Vocabulaire** (chaque mot est expliqué à l'écran)

| Mot | Sens | Où il est expliqué |
|---|---|---|
| Phosphorama | phosphore + panorama, le nom du lieu | accueil |
| tube | un écran cathodique, un par image | accueil : « chacune derrière son tube » |
| canal | un alphabet | accueil, section des canaux |
| vue | une image d'un GIF | page d'un alphabet et visionneuse |
| vectorscope | écran qui trace une forme avec un faisceau | page du vectorscope |
| bande perforée | ruban de papier dont chaque colonne code un signe | page de la bande |

**Capacités du navigateur et repli** (radar : `tests/capacites.json`, Chrome 159)

| Capacité | Usage | Repli |
|---|---|---|
| WebGL2 | régie, moteur de lumière | canvas 2D, aurore CSS |
| OffscreenCanvas dans un Worker | tracé du vectorscope | tracé sur le fil principal |
| `shape()` dans `clip-path` | bas courbe des écrans | coins arrondis |
| `corner-shape` | angles du châssis | coins arrondis |
| `backdrop-filter: url()` | verre du châssis | fond opaque |
| `animation-timeline` | apparition des blocs, barre de lecture | IntersectionObserver |
| View Transitions | fondu des thèmes | changement immédiat |
| popover | curseur et messages au-dessus des fenêtres | curseur du système dans les fenêtres |
| CSS Custom Highlight | lettres trouvées dans la console | balise `<mark>` |
| Screen Wake Lock | écran allumé pendant le spectacle | rien ne manque |

**Ce qui est retiré du socle Montgolphabet, et pourquoi**

| Retiré | Raison |
|---|---|
| montgolfiade, message volant, ascension | modules signature de Montgolphabet |
| manche à air, tourbillons, brûleur, ballons | le curseur ne se répète pas d'un site à l'autre |
| ballons du dock, voile de toile, crépuscule | décor de Montgolphabet |
| export PNG et HTML des messages | remplacé par la bande perforée et son fichier son |
| page par image | au-delà de 300 éléments, une page par alphabet et une visionneuse suffisent |
| narration, capteurs, IA locale | aucun apport pour des lettres animées |

**Comparaison avec les univers proches**

| Univers | Ce qui le distingue de Phosphorama |
|---|---|
| Montgolphabet | plein air, toile et feu, chaque lettre vole ; ici une salle close, du verre, rien ne bouge de place |
| Abyssaire | les lettres nagent en banc ; ici chacune a son tube fixe et s'allume |
| Abécédragée | matière sucrée, gourmande ; ici lumière et mesure |
| Kinédrome | rue de néons et courbes ; ici ni rue ni couleur vive, un seul vert |
| Phonarium | chambre sonore ; ici le son est la trace d'une forme |
| studio MIDI | bureau de musicien ; ici une salle de veille |
| laser et gravure | le trait entame la matière ; ici il s'efface tout seul |
| magasin de composants | pièces et circuits ; ici des images en service |
| Almageste | points lointains catalogués ; ici un mur à portée de main |
| Cryothèque | conservation par le froid ; ici par l'usage : rester allumé |

Vue spectaculaire de l'accueil : le mur de tubes.
