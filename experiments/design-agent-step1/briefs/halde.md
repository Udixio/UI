# Brief : Halde

Écrit par le client. Tous les tarifs, horaires, courses, adresses, noms de commerces et de coursiers ci-dessous sont des **données d'exemple**, inventées pour ce brief ; ce sont les seules données que les écrans peuvent montrer. Le produit est en français : tout ce qui s'affiche à l'écran est en français.

## Qui nous sommes

Halde est une coopérative de coursiers à vélo, à Angers. Nous sommes neuf, tous coursiers et tous associés : la boîte appartient à ceux qui pédalent. Nous livrons pour les commerces et les professionnels de la ville, dans la journée : l'imprimerie qui envoie des épreuves chez le notaire, le laboratoire dentaire qui livre un cabinet, la boulangerie qui approvisionne une cantine.

Nous avons besoin de deux choses : un site public, où une entreprise du coin comprend ce que nous faisons et comment nous confier une course ; et un outil interne, le « dispatch », où celui d'entre nous qui tient le standard ce jour-là voit toutes les courses de la journée et met chacune sur le bon coursier à temps, avec un formulaire pour saisir une nouvelle course.

## Les gens qui s'en servent

À l'extérieur : des patrons et des responsables de petites entreprises locales (imprimeries, laboratoires, boulangeries, fleuristes, cabinets d'avocats et de notaires) qui ont quelque chose à faire traverser la ville aujourd'hui et veulent savoir trois choses : est-ce que vous pouvez le prendre, pour quelle heure, pour combien. Ils n'ont pas le temps, et ils se méfient un peu des livreurs depuis qu'ils ont eu affaire aux grandes plateformes.

À l'intérieur : le dispatcheur. Nous tenons le standard à tour de rôle, donc le dispatcheur est un coursier, pas un employé de bureau. Il est devant un écran d'ordinateur de 7 h 30 à 19 h, le téléphone coincé sur l'épaule, et il lui arrive de tenir le standard depuis son propre téléphone entre deux courses. Il connaît la ville, les collègues et les clients par cœur ; ce qui lui manque, c'est le temps. Il regarde le tableau des dizaines de fois par heure.

## L'impression que ça doit donner

Ce que nous voulons qu'on dise de nous : **des gens du coin, fiables, directs**.

Ce qu'on ne doit jamais en dire : **une plateforme anonyme, des rigolos, du baratin**.

On doit comprendre tout de suite que ce sont des coursiers à vélo, d'ici, qui répondent au téléphone et qui arrivent à l'heure. Un client doit se dire « ils sont sérieux, je peux leur confier mon dossier », pas « c'est sympa ». Pour l'outil interne, une seule chose compte : que le dispatcheur trouve en un coup d'œil ce qui presse, même avec quelqu'un au bout du fil.

## Ce que nous aimons, ce que nous n'aimons pas

Nous aimons :

- L'atelier de réparation de vélos du quartier : on voit les gens travailler, les outils sont à leur place, on vous dit franchement pour quand ce sera prêt et combien ça coûtera.
- L'artisan dont le devis tient sur une page : ce qu'il fait, le prix, le délai, son numéro de téléphone. Rien à deviner.
- Le plan de bus affiché à l'arrêt : on trouve sa ligne et son heure sans avoir à réfléchir.

Nous n'aimons pas :

- Les applis des grandes plateformes de livraison de repas : des mascottes, des livreurs sans nom, tout a l'air d'un jeu. Nous sommes exactement le contraire.
- Les sites des gros transporteurs : il faut créer un compte et remplir quatre pages pour connaître un prix.
- Les sites de start-up qui promettent de « réinventer la logistique urbaine » : de grands mots, et on ne sait toujours pas ce qu'ils font ni combien ça coûte.
- Les vieux logiciels de caisse ou de gestion : des cases partout, tout a la même importance, on s'y perd.

## Ce que nous avons à vous fournir

Rien. Nous n'avons ni logo, ni photos de nous ou des vélos, ni dessins, ni témoignages, ni logos de clients, ni chiffres à publier, ni carte des zones. Partout où un écran aurait besoin de l'un de ces éléments, mettez un emplacement bien visible marqué `[placeholder]` ; n'inventez pas de faux avis ni de faux chiffres.

Le nom s'écrit « Halde », toujours avec un H majuscule.

## Écran : `landing`

La page publique sur laquelle arrive une entreprise qui nous cherche ou à qui on a parlé de nous. C'est notre vraie page de présentation, complète : c'est elle qui doit décider un commerçant à nous appeler.

À quoi elle sert : un patron comprend que nous sommes des coursiers à vélo d'Angers, apprend ce que nous transportons, où, en combien de temps et à quel prix, et sait comment nous confier une course.

Qui l'utilise : un patron ou un responsable d'entreprise locale, entre deux clients, sur l'ordinateur du bureau ou sur son téléphone.

Ce que le visiteur doit apprendre :

- Qui nous sommes : une coopérative de neuf coursiers à vélo, à Angers, qui appartient à ses coursiers. Ce que ça change pour lui : ce sont toujours les mêmes personnes, salariées et associées, qui prennent ses colis, pas des inconnus payés à la tâche.
- Pour qui nous travaillons : imprimeries, laboratoires, boulangeries, fleuristes, cabinets d'avocats et de notaires (pas de logos de clients : `[placeholder]` si besoin).
- Ce que nous transportons : plis et documents ; colis jusqu'à 10 kg ; chargements jusqu'à 80 kg en vélo cargo.
- Pourquoi le vélo : en ville, on passe partout, on ne cherche pas de place pour se garer, et on roule par tous les temps.
- Où nous livrons : Angers et les communes autour, en trois zones selon la distance au centre-ville (pas de carte : `[placeholder]`).
- Nos horaires : du lundi au vendredi de 7 h 30 à 19 h, le samedi de 9 h à 14 h.
- Nos tarifs. La zone est celle de l'adresse de livraison. Le délai compte à partir du moment où le colis est prêt à être enlevé :

| Zone | Distance au centre | Standard (livré en) | Prix    |
| ---- | ------------------ | ------------------- | ------- |
| A    | jusqu'à 3 km       | 60 min              | 6,50 €  |
| B    | jusqu'à 7 km       | 90 min              | 9,00 €  |
| C    | jusqu'à 12 km      | 120 min             | 13,50 € |

| Supplément | Ce que ça veut dire                                                    | Prix     |
| ---------- | ---------------------------------------------------------------------- | -------- |
| Express    | Enlevé dans les 15 min, délai de livraison divisé par deux             | + 4,00 € |
| Cargo      | Chargement de plus de 10 kg, jusqu'à 80 kg, en vélo cargo ; même délai | + 5,00 € |

- Un exemple de prix pour s'y retrouver : un colis en express vers la zone B, 9,00 € + 4,00 € = 13,00 €, livré en 45 min.
- Comment ça se passe : on appelle le standard, un coursier répond, donne le prix et l'heure de livraison avant de raccrocher, puis quelqu'un passe prendre le colis.
- Ce qu'apporte un compte professionnel : on ne redonne pas ses coordonnées à chaque fois, et on reçoit une seule facture par mois.

Ce que le visiteur doit pouvoir faire :

- Appeler le standard, à tout moment de sa lecture : numéro de téléphone en `[placeholder]`.
- Demander un compte professionnel, en laissant le nom de son entreprise, son nom, son téléphone, son e-mail et ce qu'il a à faire livrer : nous le rappelons.
- Nous écrire, et trouver les mentions légales : e-mail et liens légaux en `[placeholder]`.

## Écran : `dispatch`

Le tableau du dispatcheur, ouvert toute la journée.

À quoi il sert : le dispatcheur voit d'un coup d'œil quelles courses n'ont pas de coursier ou risquent d'être en retard, et leur attribue un coursier.

Qui l'utilise : le coursier qui tient le standard ce jour-là, sur l'ordinateur du local, parfois sur son téléphone.

Données d'exemple (le moment d'exemple est le mardi 14 avril, 10 h 42) :

Les coursiers :

| Coursier | État                  | Vélo     | Courses en cours |
| -------- | --------------------- | -------- | ---------------- |
| Anouk    | En course             | Standard | 2                |
| Bastien  | En course             | Cargo    | 1                |
| Inès     | Libre                 | Standard | 0                |
| Kofi     | En course             | Standard | 3                |
| Léna     | En pause jusqu'à 11 h | Standard | 0                |
| Thomas   | Absent aujourd'hui    | Cargo    | 0                |

Les courses (la zone, « prêt à » et « à livrer avant » suivent les tarifs ci-dessus ; un chargement cargo va à un coursier en vélo cargo) :

| Course | État                               | Service  | Colis | Enlèvement                                       | Livraison                                      | Zone | Prêt à  | À livrer avant | Coursier |
| ------ | ---------------------------------- | -------- | ----- | ------------------------------------------------ | ---------------------------------------------- | ---- | ------- | -------------- | -------- |
| H-2291 | Sans coursier                      | Express  | Pli   | Imprimerie Corbel, 14 rue de la Fonderie         | Étude Marchand, notaires, 3 quai du Canal      | A    | 10 h 42 | 11 h 12        | aucun    |
| H-2292 | Sans coursier                      | Standard | Colis | Laboratoire dentaire Sorel, 51 route du Moulin   | Cabinet du Dr Vannier, 8 place de la Gare      | B    | 10 h 40 | 12 h 10        | aucun    |
| H-2293 | Sans coursier                      | Standard | Cargo | Boulangerie Lavoine, 2 rue du Marché             | Cantine du Quai, 77 route du Port              | C    | 10 h 30 | 12 h 30        | aucun    |
| H-2284 | Attribuée                          | Standard | Pli   | Étude Marchand, notaires, 3 quai du Canal        | Greffe du tribunal, 1 rue des Assises          | A    | 10 h 30 | 11 h 30        | Anouk    |
| H-2286 | Enlevée                            | Express  | Colis | Laboratoire dentaire Sorel, 51 route du Moulin   | Orthodontie Pelletier, 19 avenue des Tilleuls  | B    | 10 h 10 | 10 h 55        | Kofi     |
| H-2287 | Enlevée, en retard                 | Standard | Colis | Imprimerie Corbel, 14 rue de la Fonderie         | Centre d'art La Tannerie, 40 rue du Barrage    | B    | 9 h 00  | 10 h 30        | Anouk    |
| H-2288 | Enlevée                            | Standard | Cargo | Boulangerie Lavoine, 2 rue du Marché             | École de la Porte-Nord, 5 rue de la Porte-Nord | C    | 9 h 45  | 11 h 45        | Bastien  |
| H-2289 | Attribuée                          | Standard | Colis | Fleuriste Fenouil & Seigle, 9 rue de la Chapelle | Étude Marchand, notaires, 3 quai du Canal      | A    | 10 h 50 | 11 h 50        | Kofi     |
| H-2279 | Livrée à 10 h 18                   | Standard | Colis | Imprimerie Corbel, 14 rue de la Fonderie         | Laboratoire dentaire Sorel, 51 route du Moulin | B    | 9 h 10  | 10 h 40        | Inès     |
| H-2281 | Livrée à 10 h 31                   | Express  | Colis | Boulangerie Lavoine, 2 rue du Marché             | Greffe du tribunal, 1 rue des Assises          | A    | 10 h 05 | 10 h 35        | Léna     |
| H-2283 | Livrée à 9 h 57                    | Standard | Colis | Fleuriste Fenouil & Seigle, 9 rue de la Chapelle | Cantine du Quai, 77 route du Port              | C    | 8 h 45  | 10 h 45        | Bastien  |
| H-2285 | Problème : personne à la livraison | Standard | Pli   | Cabinet du Dr Vannier, 8 place de la Gare        | Orthodontie Pelletier, 19 avenue des Tilleuls  | B    | 9 h 20  | 10 h 50        | Kofi     |

Depuis cet écran, le dispatcheur peut aussi aller à l'écran qui saisit une nouvelle course.

## Écran : `new-delivery`

On y arrive depuis `dispatch`. Le dispatcheur le remplit pendant que le client est au téléphone.

À quoi il sert : une course est saisie sans erreur et son prix est connu avant que le client raccroche.

Qui l'utilise : le dispatcheur, le téléphone sur l'épaule, qui tape ce que le client lui dicte.

Ce qu'il faut pour une course :

- Le client : un compte professionnel, ou un client de passage (nom et téléphone).
- L'enlèvement : adresse, nom du contact, prêt à (heure).
- La livraison : adresse, nom du contact, téléphone.
- Le colis : pli, colis jusqu'à 10 kg, ou cargo jusqu'à 80 kg.
- Le service : standard ou express.
- À livrer avant (heure) : proposée d'après la zone et le service, modifiable.
- Un mot pour le coursier (facultatif).
- Le prix : calculé d'après la zone et les suppléments des tarifs ci-dessus ; affiché, jamais tapé.
- Le coursier (facultatif) : attribuer tout de suite, ou laisser sans coursier.

Exemple de saisie : compte Imprimerie Corbel ; enlèvement au 14 rue de la Fonderie, contact « Mara », prêt à 10 h 50 ; livraison au Centre d'art La Tannerie, 40 rue du Barrage, contact « l'accueil », téléphone `[placeholder]` ; colis jusqu'à 10 kg ; express ; zone B ; à livrer avant 11 h 35 ; mot pour le coursier « Entrée des marchandises à l'arrière » ; prix 9,00 € + 4,00 € = 13,00 € ; coursier Inès.
