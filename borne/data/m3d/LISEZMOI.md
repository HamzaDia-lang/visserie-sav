# Modèles 3D de la borne : format JSON du moteur générique

Un fichier par notice de montage : `data/m3d/<slug>.json`. Le moteur (`js/meuble3d.js`, modèle `generique`) le transforme en meuble 3D démontable.
Exemple complet et validé : `billy-bibliotheque.json` (généré par `/home/claude/m3d_outils/billy_json.py`). Lisez-le avant d'écrire un modèle.

## Repère et unités
- Unité : **cm**. Les cotes des dessins PDoc sont en mm : divisez par 10.
- x = largeur, de gauche (−) à droite (+), **vu de face**. y = hauteur, **sol = 0**. z = profondeur, **avant du meuble vers +z**.
- Le meuble est centré en x et en z : il va de −L/2 à +L/2 et de −P/2 à +P/2.

## Structure
```json
{
  "notice": "AA-2289105-4",
  "titre": "BILLY bibliothèque",
  "sources": {"cotes": "dessins PDoc …", "montage": "notice …, étapes 1 à 14"},
  "params": {"L": 79.8, "H": 106, "P": 28},
  "calc":   {"xi": "Li/2", "h202": "H>150 ? 1 : 0"},
  "etapes": [ {"titre": "Retirer les tablettes réglables", "notice": "étape 14"}, … ],
  "pieces": [ … ]
}
```
- `params` : valeurs par défaut (une taille). La fiche de chaque taille les remplace par `geom` (même noms).
- `calc` : valeurs dérivées, calculées dans l'ordre. Ce sont des expressions JavaScript (`+ - * /`, `? :`, `&&`, `||`, `!`, `Math.max`…).
- Partout où un nombre est attendu, on peut écrire une expression entre guillemets : `"L/2-0.9"`.
- `etapes` : l'ordre de **démontage**, c'est-à-dire la notice lue à l'envers. Une étape par action. Le champ `notice` dit à quelle étape de la notice elle correspond.

## Pièces
Chaque entrée de `pieces` décrit une pièce, ou plusieurs avec `copies`.

Champs communs :
- `id` : **obligatoire**. Pour la quincaillerie, la référence IKEA à 6 chiffres de la notice (`"118331"`). Pour un panneau ou une pièce détachée, un identifiant `pd-…` (`"pd-cote-g"`, `"pd-tablette"`).
- `cle` : nom unique pour qu'une autre pièce puisse la suivre (`suit`) ou s'y rattacher (`ancre`). Une pièce doit être déclarée **avant** celles qui la citent.
- `nom` : libellé lisible (pour le contrôle).
- `pos` : position [x, y, z]. Pour un panneau, c'est **son centre** (pour un profil, l'origine des points du profil).
- `si` : condition ; la pièce n'existe que si l'expression est vraie (exemple : `"H>150"`). C'est utile quand une seule notice couvre plusieurs tailles.
- `copies` : liste de variantes de la pièce. Chaque copie reprend la définition et remplace les champs qu'elle donne, `demontage` compris.
- `etiquette: true` : force l'étiquette de la référence sur cette copie, à choisir bien visible.
- `dans` : liste des `cle` des panneaux dans lesquels cette pièce est logée (rainure). Cela évite une fausse alerte de chevauchement.
- `note` : texte libre pour le contrôle. Dites d'où vient une cote qui n'est pas sur un dessin.

### Panneaux (pas de `type`, ou `"type": "panneau"`)
- `dims` : [x, y, z], les tailles le long des axes du meuble. Exemple : côté = `["ec","H","P"]` ; tablette = `["Li","et",26.1]`.
- `forme: "profil"` : panneau découpé. `profil: {"plan": "zy" | "xy" | "xz", "ep": épaisseur, "points": [[a,b], …]}`. Les points sont dans le plan donné, relatifs à `pos`. L'épaisseur est centrée sur `pos`, le long du 3e axe. Une courbe s'écrit `{"q": [ca, cb, a, b]}` (point de contrôle, puis point d'arrivée).
- `forme: "cylindre"` : `r`, `h`, `axe: "x" | "y" | "z"`.
- `rot` : rotation en degrés [rx, ry, rz], à éviter si possible.
- `teinte: false` : panneau en bois qui garde sa couleur (`couleur`, blanc par défaut) au lieu de prendre celle choisie par le client. Ex. caisson KNOXHULT blanc pour toutes les couleurs, seule la porte change.
- `fil` : sens du bois, `x`, `y` ou `z`. Il est vertical sur les côtés et dans la longueur sur les tablettes.
- `matiere` : `bois` par défaut ; il suit la couleur choisie par le client. Sinon : `verre`, `alu`, `acier`, `noir`, `plastique_blanc`, `plastique_gris`, `plastique_noir`, `tissu`, `mousse`, `bois_brut`… avec `couleur` en option (`"#556677"`).
- `trous` : perçages visibles, en petits disques sombres.
  `[{"normale": "+x", "r": 0.19, "pts": [[x,y,z], …]}]` ou `{"grille": {"depart": [x,y,z], "pas": [dx,dy,dz], "n": 26}}`. Les coordonnées sont **relatives au centre du panneau** et placées sur sa face. `si` est possible.

### Quincaillerie (`type`)
Règle unique : **`dir` = direction dans laquelle la pièce sort au démontage**. L'axe local +Y de la pièce est aligné sur `dir`. `haut` (optionnel) donne l'orientation autour de cet axe : c'est l'axe local +Z.
Si la pièce doit sortir dans une autre direction que celle de son axe (équerre, cache, plaque), donnez `oriente` : [x,y,z]. L'axe local +Y suit alors `oriente`, et la pièce sort quand même selon `dir`.

| type | origine (`pos`) | forme le long de dir | paramètres (cm) |
|---|---|---|---|
| `vis` | milieu de la tige | tête côté +dir, tige vers −dir | `len`, `d`, `tete`: euro, fraisee |
| `tourillon` | centre | cylindre centré | `d`, `len` |
| `goujon` (boulon d'excentrique) | face du panneau où il est vissé | filetage vers −dir (dans ce panneau), corps et tête vers +dir | `filet`, `len` (corps), `d` |
| `excentrique` | centre du trou, à la surface | corps vers −dir (dans le panneau), fente à la surface | `d`, `h` |
| `taquet` | centre du trou, sur la face du côté | tige vers −dir (dans le côté), support vers +dir ; `haut` = vers le haut | `d`, `len` |
| `clou` (clou-pression, clip de fond) | dessous de la tête | tête +dir, tige vers −dir | `d`, `len` |
| `cheville` (douille) | ouverture du trou | corps vers −dir | `d`, `len` |
| `rondelle` | centre | disque perpendiculaire à dir | `d`, `e` |
| `equerre` | angle intérieur | aile A : plaque dans le plan local XZ, épaisseur vers +dir, longueur vers +haut ; aile B descend vers −dir | `a`, `b`, `larg`, `e` |
| `charniere` (charnière à boîtier) | bord du boîtier, à la surface de la porte | boîtier vers −dir (dans la porte), bras vers +haut | `d`, `len` |
| `coulisse` | centre | barre : longueur selon `haut` | `len`, `h`, `e` |
| `pied`, `roulette`, `poignee`, `bouton` | surface de fixation | partie visible vers +dir | `d`, `h`, `len`, `d2` |
| `tube`, `cylindre` | centre | cylindre le long de dir | `d`, `len` |
| `boite` | centre | boîte `dims` [x,y,z] locaux | `dims` |
| `assemblage` | au choix (respecter la règle de `dir`) | pièce composée : `elements` = liste de formes dans le repère local | voir ci-dessous |

**`assemblage`** : pour une pièce sans type dédié (pied réglable, équerre ou ferrure plastique, cache, butée…). Reproduisez sa forme d'après le dessin de la notice (page de quincaillerie) ou d'un dessin PDoc. Chaque élément :
`{"forme": "boite" | "cylindre" | "cone" | "sphere" | "tore", "dims": [x,y,z] (boite), "d", "len" (cylindre/cone le long de Y local), "d2" (diamètre du haut, cone), "e" (épaisseur, tore), "pos": [x,y,z], "rot": [deg], "matiere", "couleur", "tourne": true (l'élément tourne au démontage, ex. tige filetée)}`.
Couleur réelle : d'après la désignation Spartacus (WHB/blanc, GR/gris, BL/noir, ZN/zingué) ou les photos. Une pièce plastique blanche sur meuble blanc se voit mal : gardez sa vraie couleur, mais donnez-lui un `echelle` suffisant et rangez-la bien à l'écart dans la vue éclatée.

`matiere` est optionnelle ; chaque type a une matière par défaut (vis zinguée, tourillon bois clair, etc.). Seule la quincaillerie de la notice compte. Ne dessinez pas les vis de mur, qui ne sont pas fournies.

### Démontage (`demontage`)
- `etape` : numéro de l'étape (1 = la première au démontage).
- `sortie` : distance parcourue d'abord **le long de `dir`**. La vis se dévisse en tournant : `tours`, 6 demi-tours par défaut, 1 pour un excentrique.
- `depl` : déplacement [dx, dy, dz] ensuite, pour ranger la pièce bien visible dans la vue éclatée.
- `echelle` : agrandissement en vue éclatée. Il vaut 2,4 par défaut pour la quincaillerie et 1 pour les panneaux.
- `t0`, `t1` : à utiliser seulement pour forcer le moment dans l'animation (0 à 1).
- `ligne: false` : supprime la ligne pointillée entre la pièce et sa place.
- `suit` (au niveau de la pièce) : la pièce bouge avec une autre. Exemple : un goujon vissé dans le côté part avec le côté, puis on le dévisse.
- Un panneau qui glisse (fond dans ses rainures) : `dir` = sens du glissement, `sortie` = distance, puis `depl`.

## Qualité exigée
- **Toute cote vient d'un dessin PDoc** de ce meuble, ou de la notice. Si une cote manque, écrivez-la dans `note` avec sa source (« proportion de la photo p. 9 ») et signalez-la dans le rapport. Ne jamais inventer.
- Les quantités par référence doivent égaler la liste de quincaillerie de la notice, **pour chaque taille** (`verifier_m3d.js --attendu`).
- L'encombrement monté doit égaler les dimensions de l'article (`--dims`).
- L'ordre de démontage doit être exactement la notice à l'envers. Chaque étape doit faire bouger au moins une pièce.
- La vue éclatée doit être lisible : les pièces ne se superposent pas, la quincaillerie reste près de sa place, les panneaux s'écartent dans la direction où ils sortent vraiment.

## Configuration des fiches (`/home/claude/m3d_travail/<slug>/config.json`)
```json
{
  "slug": "pax-caisson",
  "modele": "data/m3d/pax-caisson.json",
  "nom": "PAX", "type": "Caisson d'armoire",
  "notice": {"fichier": "AA-2174072-9", "pages": [4,5,6],
             "titres": {"4": ["Liste de la quincaillerie", "Vis"], "5": ["Étapes 1 et 2", "Étapes 1-2"]},
             "zones":  {"4": [["101351", 0.12, 0.30], ["pd-cote-g", 0.5, 0.6]]}},
  "vis": {"101351": {"nom": "Tourillon en bois", "dim": "ø 8 × 35 mm", "role": "phrase courte pour le client", "desc": "désignation exacte du dessin (Wood dowel ø8x35)"}},
  "pd":  {"pd-cote-g": {"nom": "Côté gauche"}, "pd-kit": {"nom": "Kit de visserie complet", "sans3d": true}},
  "tailles": [ {"cle": "100x58x236", "arts": ["00458206", "…"], "geom": {"L": 100, "H": 236.4, "P": 58},
                "dims": {"largeur": 100, "hauteur": 236, "profondeur": 58}} ],
  "spartacus": {"00458206": {"pd-cote-g": ["N…-00012"], "pd-tablette": ["N…-00020", "N…-00031"]}},
  "couleurs": {"gris-beige": ["#C3BCAF", false]}
}
```
- `zones` : position des pièces **sur la page de notice**, en fractions de la page (x, y entre 0 et 1, depuis le coin haut gauche). Vérifiez-les en regardant la page.
- `spartacus` : pour **chaque article**, on rattache à la main chaque pièce détachée Spartacus (voir `resume.txt`) au bon `pd-…`. Lisez le nom, la taille et la couleur. La première référence est la principale, les suivantes sont d'autres codes de la même pièce. Si une pièce est douteuse, ne la rattachez pas : signalez-la.
- `tailles[].notice` : seulement si une taille a sa propre notice.
- `equivalents` : à remplir pour une quincaillerie qui change de référence selon la couleur (ex. excentrique KOMPLEMENT : blanc 119030, gris foncé 117434, chêne blanchi 120076). Format : `{"117434": ["119030", "120076", "117434", "131177"]}`. La clé est la référence du modèle, la liste contient toutes les références de la notice. Pour chaque article, le générateur retient la référence que Spartacus rattache à CET article. Si aucune ou plusieurs correspondent, il lève une ALERTE. Ne crée pas une fiche par couleur pour ça.
- Le blanc vient en premier dans `arts` s'il existe, car c'est la couleur affichée par défaut.


## Pièces vendues par lot (config `vis`)

`"lot": 30` sur une vis de la config : le modèle 3D garde une pièce par clou, mais la fiche affiche le nombre de sachets (ex. 30 clous → 1 sachet 101221 ; 2 butoirs → 1 lot 107091).

## Outil fourni (clé)

`"outil": true` sur la pièce : elle n'apparaît pas sur le meuble monté, seulement à partir de son étape de démontage (ex. clé hexagonale des KALLAX).

## Pièce dessinée en plusieurs morceaux

`"partie": true` : morceau d'une pièce déjà déclarée avec le même `id` (ex. face extérieure brute d'un insert KALLAX plié). Il n'est pas compté une 2e fois : la fiche n'affiche qu'une pièce.

## Plastique à la couleur du meuble

`"teinte": true` sur une pièce `assemblage` (ou sur un de ses `elements`) : les éléments en plastique prennent la couleur choisie par le client (cache, support, clip qui existent en blanc, gris foncé, beige…). Les éléments en zinc, acier ou laiton gardent leur couleur. Mettre aussi `equivalents` dans la config si la référence change avec la couleur.
