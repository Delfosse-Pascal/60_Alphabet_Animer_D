"""Catalogue des 59 alphabets : nom français, et lettre de chaque image dans l'ordre des fichiers.

Les fichiers ne sont pas rangés par ordre alphabétique : chaque lettre a été lue à l'œil sur des planches-contacts.
Le contrôle, en bas, vérifie que chaque dossier donne un alphabet complet, sans lettre en double.
Une série = un mot par image, séparés par des espaces.
`+` devant une lettre : la version décorée quand un dossier contient deux alphabets. `~` : la même image en plus petit (réencodage), jamais montrée.
Le numéro d'un alphabet est son rang parmi les dossiers qui contiennent des images : renuméroter les dossiers sans trou n'y change rien.
"""
import os

A = {}
IMAGES = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "image")


def alphabet(nom, texte, serie):
    A[f"{len(A) + 1:02d}"] = {"nom": nom, "texte": texte, "serie": serie.split()}


alphabet("Maison champignon", "Une maison au toit rouge fume à côté de la lettre", "H X C Z A J B W T F M L S V U K N R Y O G D P Q E I")
alphabet("Paillettes rouges", "Des minuscules rouges qui scintillent", "r t m n p l c z x q w b f e h v k g o u y i d a j s")
alphabet("Feutrine rapiécée", "Des lettres de feutrine verte, rapiécées de tissu écossais", "S C T J I X F B O G Q D H V N M K A E L W P U Z Y R")
alphabet("Tasse aux cerises", "Une tasse de thé fleurie, deux cerises dans la soucoupe", "F C J U B N A O E K L Y D I M T W X Z V G R S Q H P")
alphabet("Trèfle rouge", "Des minuscules étroites, un trèfle accroché au côté", "j t h d m n z u b q l w c v s k g e y i o r a p x f")
alphabet("Bac de tri", "Un bac de recyclage bleu lance un signe arc-en-ciel du bout du pied", "S V Q G N 0 4 C 5 6 A 8 R P @ 2 T O H K B E 7 U F D W 9 1 L Z M Y 3 J")
alphabet("Baiser rose", "Deux amoureux dans un cœur qui fond", "R N E J O W X H Q I T D B L K A V S M Y P U G F C Z")
alphabet("Vache mauve", "Une vache à taches mauves broute au pied de la lettre", "H L Y N S X P K T I R A F U Z C G W J D M E Q B O V")
alphabet("Lettres de rouille", "Des minuscules fines, couleur de fer rouillé", "t o n i h r b j s e c l a w z f u x m k d y p v q g")
alphabet("Vache amoureuse", "Une vache offre une marguerite et son cœur", "I S T X J C Z H K B F U P A M R D Y E W N O V G Q L")
alphabet("Vache au trèfle", "Une vache noir et blanc mâche un bouquet d’herbe", "X B T E Y H P D R Z S C V F Q M N I L K U A O W G J")
alphabet("Crâne au haut-de-forme", "Un crâne, deux pistolets, et la lettre qui ondule sur le chapeau", "G Z T J E N X K D R B F Y W I P Q H M L O V C S A U")
alphabet("Gelée verte", "Des signes de gelée verte qui goutte", "H @ Q 5 7 P 1 9 C D N Y O X F J 8 T W U G V S I 3 R B 4 A 2 ! L ? M ' K 0 Z 6 E")
alphabet("Crayons", "Des crayons de couleur pliés en lettres", "F H P Q A V I B J U R X C K W O Y L E D Z S T N M G")
alphabet("Cornet de glace", "Un cornet à la menthe, un signe de glace à la fraise", "J V K 3 B Z P N 9 Q H L A F C G E T 0 Y 7 4 1 S U W 8 O D 5 2 I R M 6 X")
alphabet("Bâtonnets glacés", "Des glaces à l’eau de quatre couleurs, la lettre écrite dessus", "J T D H E A V Z W L B K N C R S Q F I U X O Y G P M")
alphabet("Crocodile enchaîné", "Un crocodile sort de sa niche et claque des mâchoires", "E B Y L M T Z K H A X J R D W I U Q F G S P O N C V")
alphabet("Cube de bois peint", "Un cube de bois tourne, sa lettre rouge sur chaque face", "O X M R S Y G E Q I H J A U K T Z N D P F L V C B W")
alphabet("Lutine à l’arc", "Une lutine en rose tire une flèche ; un cœur pend à la lettre", "H Y L M R T V X A S J C U K Q O W N Z I D G E P F B")
alphabet("Dentelle et angelot", "Un angelot danse sur un cœur de dentelle rouge", "U T S P M Y Q H W R K C L B F O N A X D J G V Z E I")
alphabet("Cœurs enlacés", "Des capitales rouge vernis, deux cœurs noués devant", "A N Y H U S K T I J L Q D R P W O E F M X C V G Z B")
alphabet("Cupidon", "Cupidon bande son arc dans un cœur rouge", "I R H J D O E W M Y C N K X T U L A B Z V P S F Q G")
alphabet("Ange sur la lune", "Une petite fille ailée assise sur un croissant de lune", "E F D U Q C J S R M P W B A Z T V O X Y H K G L I N")
alphabet("Dalmatien", "Un chiot dalmatien remue la queue sous la lettre", "P H O B A E N U Y F L S T R G W X M Q C Z J V D I K")
alphabet("Taches de dalmatien", "De petites capitales blanches tachées de noir", "P I F V G O A E D W U Q M L K R C Y H Z T N X B S J")
alphabet("Bottine fleurie", "Une bottine turquoise garnie de roses jaunes", "E C Z F M U V A S T L J B G X P I R Y W O K H N Q D")
alphabet("Émail turquoise", "Des minuscules turquoise, luisantes comme de l’émail", "z r w i s h j f l n a p o u x e t q k y d v c b m g")
alphabet("Lapin de Pâques", "Des œufs pastel dans chaque lettre ; un lapin garde les majuscules", "s u N t J v A P G g m M l y S p V B L d e i E D k f r C o K F I c R b U z H q n a w x h T O j Q")
alphabet("Jaune citron", "Des signes jaunes en relief, traversés d’un reflet", "V T 1 $ S 8 W U Z 3 Y M ? E N 0 A 5 R @ B 6 I 9 K ! O J D 7 Q X G F P 4 H L C 2")
alphabet("Lettres filantes", "Des lettres qui bondissent, se déforment et s’enfuient", "U H E F T L Q N P C O I B Z S M J X W Y A K V R G D")
alphabet("Monstres pailletés", "Des lettres à gros yeux et à dents pointues", "Q A G D Z S C T H L J R N M Y U I E B V W F O K P X")
alphabet("Dessins d’enfant", "Deux enfants, un chien et un chat jouent autour des lettres", "F Y O Z S T W J V G H M D C K U R B N Q L I E A X P")
alphabet("Dessin animé", "Une grande lettre noire, un héros de dessin animé devant", "Q Z W F A B J K X S D O E R H M G Y P N T I U V C L")
alphabet("Dragons rouges", "Deux dragons rouges en médaillon et une lettre gothique", "N W O Q G E J Z M T U P S H V D C Y B X L R I K A F")
alphabet("Gothique rouge", "Des minuscules et des chiffres rouges cernés de noir", "f u 3 s 4 a e t j 8 r v d w 6 n c i y 5 q 7 b o m x z p 0 2 9 k l h g 1")
alphabet("Papillon paon-du-jour", "Un papillon ferme ses ailes et découvre la lettre", "X P A F U Q W Z K S L Y T O B R I D G C N V H M E J")
alphabet("Coussins à motifs", "Des coussins ronds, chacun son tissu", "E L Q V X U G J T M S C K N I Z O D W P H B R A Y F")
alphabet("Oiseaux perchés", "Hiboux, canards et manchots, la lettre sur le ventre", "A K D B X E N Q O T V S L G J H W M Z I U R C F Y P")
alphabet("Dino rouge", "Un petit dinosaure rouge à collier, la lettre sur le flanc", "T W P V I N Z X L H K J U Q G F D M B R Y S O A E C")
alphabet("Jour de diplôme", "Des lettres en toque de diplômé, un parchemin à la main", "B O F X Z J D N L T H U G E K P Y A M R V I W Q C S")
alphabet("Dauphins", "Des dauphins s’enroulent autour de lettres de bronze", "O I K N U L C E B Z G J R W X V T D S Q A H F M P Y")
alphabet("Canard pensif", "Un canard en costume de marin réfléchit à côté de la lettre", "H E J S L G Y O C Q X B D V K T Z I M N A COOL W F P U R")
alphabet("Bulles de savon", "Des capitales bleu ciel, molles comme du savon", "N F R D W M V H S T I C Z E P J X Y B Q U K O A L G")
alphabet("Canard au bâton", "Un canard joueur de baseball attend la balle", "V O R Q D S T L H E I Z A G B J N Y F C X P W M K U")
alphabet("Paillettes bleues", "Des minuscules bleues qui scintillent", "z a m o g n w s i r f h k p x b d c t l e q v j y u")
alphabet("Canard à la sieste", "Un canard dort sous son chapeau de paille ; la lettre s’envole quand il se soulève", "R L G O I A Y S K J B F V E M W C H U Q P D Z T N X")
alphabet("Petite exploratrice", "Une fillette au sac à dos salue, une lettre de couleur à ses pieds", "W M I L P D H J V K G Y U A Q S T Z O N B R F C E X")
alphabet("Fleurs d’automne", "Des chrysanthèmes orange dans chaque lettre", "U B X W P L Q K J R E D Y N Z C I T F H O M G S V A")
alphabet("Drapeau américain", "Des lettres et des chiffres taillés dans le drapeau des États-Unis", "1 Z Y O 2 S D P T 6 V K R U X E A G N 8 5 F B M 4 W I C 3 Q J H 9 7 L")
alphabet("Drapeau britannique", "L’Union Jack flotte dans chaque lettre", "A J L X V N H Q E B I R F P C S Y D W U G K M O T Z")
alphabet("Yeux ronds", "Des lettres de toutes les couleurs qui roulent des yeux", "A H W Z O D Y M J U I ! G P L N Q S ? B T C F R V E X K")
alphabet("Canards de bain", "Des lettres gonflées flottent parmi des canards jaunes", "D A S L E H U Q M X B N Z J Y C F P T O G R W V K I")
alphabet("Globe allemand", "Un globe noir, rouge et or tourne derrière un signe doré", "9 7 X D E S G R 5 B U M H T ? 4 Q 2 V Y J A P 8 K 3 ! I 1 C W 0 N L O F 6 Z")
alphabet("Reflet sur l’eau", "Une lettre bleue debout sur l’eau, son reflet dessous", "B V R H U Z T D N E G L O S P X Q M K W J C A Y F I")
alphabet("Lettre qui émerge", "La lettre sort de l’eau, puis y replonge", "A U M R Z I N B S T L F E C O H W D J V Q G K Y X P")
alphabet("Deux écritures", "La lettre d’imprimerie se brouille et devient manuscrite", "B J F S V R D K M Q X G L E Z I O H N T P U C Y W A")
alphabet("Flaque bleue", "La lettre fond en flaque, puis se relève", "W T S E M H J P G Q F V X O Y Z A D I L U K B N C R")
alphabet("Monstre aux biscuits", "Un monstre bleu a déjà croqué dans la lettre", "M U O K W B N S P H Q G A E J V C R X T L Z I D F Y")
alphabet("Rayons plissés", "Des plis bleus et rouges tournent autour d’un point", "~U ~M Y ~Y M ~H W S ~Q ~N P ~S ~E ~R L ~O ~W Q D ~T X O ~C ~A I F ~Z ~V Z ~F ~I H G J A V E ~J ~P N B U ~X ~B C K R ~K T ~D ~G ~L")

SIGNES = {"?": "point d’interrogation", "!": "point d’exclamation", "'": "apostrophe", "@": "arobase", "$": "dollar", "COOL": "mot « COOL »"}
# signes absents du dossier d'origine (constat, pas un oubli de lecture)
MANQUES = {"06": "IX", "28": "WXYZ"}


def dossiers():
    """Les dossiers d'images non vides, dans l'ordre : le premier est l'alphabet 01."""
    return [d for d in sorted(os.listdir(IMAGES)) if os.listdir(os.path.join(IMAGES, d))]


def genre(car):
    """maj, min, chiffre ou signe."""
    c = car.lstrip("+~") if len(car) > 1 else car
    return "signe" if c in SIGNES else "chiffre" if c.isdigit() else "maj" if c.isupper() else "min"


def lire(num, car):
    """→ (signe affiché, titre) : « A », « a minuscule », « 7 », « arobase ». Le mot « COOL » a pour signe « ★ » : il ne compte dans aucune lettre."""
    c = car.lstrip("+~") if len(car) > 1 else car
    g, deux = genre(c), len({genre(x) for x in A[num]["serie"]} & {"maj", "min"}) == 2
    t = SIGNES[c] if g == "signe" else c + (" minuscule" if g == "min" and deux else "")
    return "★" if len(c) > 1 else c, t


def controle():
    abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    for num, a in A.items():
        s = [x for x in a["serie"] if x[0] != "~"]
        petites = [x[1:] for x in a["serie"] if x[0] == "~"]
        assert len(set(s)) == len(s), (num, sorted(x for x in s if s.count(x) > 1))
        assert not petites or sorted(petites) == sorted(s), num
        maj, mi, chif = ({x for x in s if genre(x) == g} for g in ("maj", "min", "chiffre"))
        assert maj or mi, num
        if maj:
            assert maj == set(abc) - set(MANQUES.get(num, "")), (num, sorted(set(abc) ^ maj))
        if mi:
            assert mi == set(abc.lower()), (num, sorted(set(abc.lower()) ^ mi))
        assert not chif or chif in (set("0123456789"), set("123456789")), (num, sorted(chif))
    d = dossiers()
    assert len(d) == len(A), (len(d), len(A))
    for num, dos in zip(A, d):
        assert len(os.listdir(os.path.join(IMAGES, dos))) == len(A[num]["serie"]), (num, dos)


if __name__ == "__main__":
    controle()
    n = [x for a in A.values() for x in a["serie"]]
    print("catalogue :", len(A), "alphabets,", len(n), "fichiers,", sum(x[0] != "~" for x in n), "images montrées, chaque série complète")
