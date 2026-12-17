# Brief : Brindille

Écrit par la cliente. Tous les chiffres, dates, plantes et tâches ci-dessous sont des **données d'exemple**, inventées pour ce brief ; ce sont les seules données que les écrans peuvent montrer. Le produit est en français : tout ce qui s'affiche à l'écran est en français.

## Ce qu'est Brindille

Brindille est un compagnon de jardinage pour les gens qui débutent avec les plantes. Il ne fait qu'une chose : chaque jour, dire à la personne laquelle de ses plantes a besoin de quelque chose et quoi faire exactement, de façon qu'un vrai débutant s'en sorte en deux minutes.

Ça s'ouvre dans le navigateur, surtout sur le téléphone, sans rien installer. Brindille connaît 40 plantes d'intérieur et aromatiques de balcon courantes et adapte ses conseils à la saison. C'est gratuit pendant la bêta.

Nous sommes une toute petite équipe, et nous avons nous-mêmes fait mourir pas mal de plantes avant de nous y mettre.

## Nos utilisateurs

Des adultes de 25 à 45 ans environ, qui vivent en appartement et viennent d'avoir leurs premières plantes : un cadeau, un déménagement, un basilic de supermarché. La plupart en ont déjà perdu une et en ont conclu qu'ils « n'ont pas la main verte ». Ils ne connaissent ni le nom des plantes, ni les types de terreau, ni ce que veut dire « arrosage modéré ». Ils ouvrent l'appli le matin, debout dans la cuisine, une main prise par le café.

Ce ne sont pas des jardiniers passionnés, ni des collectionneurs, ni des gens qui aiment tenir des tableaux de suivi.

## L'impression que ça doit donner

Ce que nous voulons qu'on dise de Brindille : **chaleureux, calme, encourageant**.

Ce qu'on ne doit jamais en dire : **froid comme un laboratoire, gnangnan, insistant**.

Nos utilisateurs passent leur vie sur leur téléphone : rien ne doit avoir besoin d'être expliqué. Nous ne cherchons pas à être originaux à tout prix, nous cherchons à ce qu'on s'y sente bien et qu'on ait envie de revenir demain. Quelqu'un qui a oublié d'arroser doit se sentir aidé, jamais grondé.

## Ce que nous aimons, ce que nous n'aimons pas

Nous aimons :

- Le petit mot écrit à la main qu'une amie accroche à la bouture qu'elle vous donne : quelques mots, juste ce qui compte.
- Un bon livre de cuisine pour débutants : une étape à la fois, rien n'est supposé connu, on n'a jamais l'impression d'être bête.
- La petite boutique de plantes du quartier, où la vendeuse se souvient de ce que vous avez pris la dernière fois et vous demande des nouvelles.

Nous n'aimons pas :

- Le prospectus de jardinerie : des promos partout, tout crie en même temps, on ne sait pas où regarder.
- La boutique de plantes de luxe : tout est intimidant, écrit trop petit, les plantes posées comme des trophées dans des appartements où personne ne vit.
- Les applis qui font la morale : des compteurs d'alerte, un ton d'alarme, des messages qui commencent par ce que vous avez mal fait.

## Ce que nous avons à vous fournir

Rien. Nous n'avons ni logo, ni photos, ni dessins, ni témoignages, ni articles de presse, ni chiffres d'utilisation à publier. Partout où un écran aurait besoin de l'un de ces éléments, mettez un emplacement bien visible marqué `[placeholder]` ; n'inventez pas de faux avis ni de faux chiffres.

Le nom s'écrit « Brindille », toujours avec un B majuscule.

## Écran : `landing`

La page publique sur laquelle on arrive en suivant le lien envoyé par un ami. C'est notre vraie page de présentation, complète : c'est elle qui doit donner envie d'essayer.

À quoi elle sert : quelqu'un qui vient d'avoir sa première plante comprend en quelques secondes ce que Brindille fait pour lui, trouve la réponse à ses hésitations, et commence à s'en servir.

Qui l'utilise : un visiteur qui ne nous connaît pas, sur son téléphone le plus souvent, parfois sur un ordinateur.

Ce que le visiteur doit apprendre :

- Ce que c'est et pour qui : un compagnon pour débutants, pas un outil de jardinier.
- Ce que Brindille fait, en trois points :
  1. Chaque matin, il liste les plantes qui ont besoin de quelque chose aujourd'hui et dit exactement quoi faire.
  2. Il connaît 40 plantes d'intérieur et aromatiques de balcon courantes.
  3. Il s'adapte à la saison : il ne demande pas la même chose en janvier et en juillet.
- À quoi ressemble une matinée avec Brindille, sur un exemple concret (les tâches de l'écran `today` peuvent servir : « Basilic : arroser, 100 ml »).
- Quelles plantes sont couvertes, avec quelques exemples : basilic, menthe, romarin, pothos, monstera, sansevieria, chlorophytum, spathiphyllum, aloe vera, fougère de Boston.
- Comment on démarre : on ajoute sa plante en répondant à quelques questions simples (où elle est, quelle lumière, quelle taille de pot), et Brindille s'occupe du calendrier.
- Que ce n'est pas grave d'avoir déjà perdu une plante : c'est justement pour ces gens-là que nous l'avons fait.
- Combien ça coûte : gratuit pendant la bêta, dans le navigateur, rien à installer.
- Les réponses aux questions qu'on nous pose toujours : « Je ne connais pas le nom de ma plante, est-ce que ça marche ? » (on la choisit dans une liste de 40 plantes courantes) ; « Ma plante n'est pas dans la liste ? » (pas encore, la liste s'agrandit pendant la bêta) ; « Et quand j'oublie ? » (la tâche reste là le lendemain, sans reproche).
- Qui est derrière : une petite équipe, présentation et photo en `[placeholder]`.

Ce que le visiteur doit pouvoir faire :

- Commencer à utiliser Brindille, dès qu'il est convaincu, où qu'il en soit dans la page.
- Nous écrire, et trouver les mentions légales : contact et liens légaux en `[placeholder]`.

## Écran : `today`

L'accueil de l'appli, ouvert chaque matin.

À quoi il sert : la personne voit ce dont ses plantes ont besoin aujourd'hui, le fait, et le coche.

Qui l'utilise : le propriétaire des plantes, sur son téléphone, une main occupée.

Données d'exemple (le jour d'exemple est le mardi 14 avril) :

Les plantes de la personne :

| Plante      | Petit nom | Où elle vit               |
| ----------- | --------- | ------------------------- |
| Basilic     | aucun     | Rebord de la cuisine      |
| Pothos      | « Gus »   | Étagère du salon          |
| Monstera    | aucun     | Salon, près de la fenêtre |
| Menthe      | aucun     | Balcon                    |
| Sansevieria | « Pic »   | Chambre                   |

Les tâches :

| Plante              | Tâche                                             | Quand                   | État                        |
| ------------------- | ------------------------------------------------- | ----------------------- | --------------------------- |
| Pothos « Gus »      | Arroser, 200 ml                                   | Prévu le lundi 13 avril | Pas fait (1 jour de retard) |
| Basilic             | Arroser, 100 ml                                   | Aujourd'hui             | Pas fait                    |
| Monstera            | Tourner le pot d'un quart de tour vers la fenêtre | Aujourd'hui             | Pas fait                    |
| Menthe              | Pincer les pointes en fleur                       | Aujourd'hui             | Fait à 7 h 40               |
| Basilic             | Arroser, 100 ml                                   | Jeudi 16 avril          | À venir                     |
| Sansevieria « Pic » | Arroser, 150 ml                                   | Jeudi 23 avril          | À venir                     |

Depuis cet écran, la personne peut aussi aller à l'écran qui ajoute une plante.

## Écran : `add-plant`

On y arrive depuis `today`.

À quoi il sert : une plante est ajoutée avec assez d'informations pour que Brindille planifie ses soins.

Qui l'utilise : le propriétaire, souvent juste après avoir rapporté la plante chez lui, sans rien savoir d'elle.

Ce que Brindille a besoin de savoir sur une plante :

- De quelle plante il s'agit, choisie dans le catalogue. Extrait du catalogue : basilic, menthe, romarin, pothos, monstera, sansevieria, chlorophytum, spathiphyllum, aloe vera, fougère de Boston.
- Un petit nom (facultatif).
- Où elle vit : une étiquette libre, par exemple « Rebord de la cuisine ».
- La lumière qu'elle y reçoit : beaucoup, moyenne ou peu.
- La taille du pot : petit (jusqu'à 12 cm), moyen (13 à 20 cm) ou grand (plus de 20 cm).
- Son dernier arrosage : aujourd'hui, il y a quelques jours, ou je ne sais pas.

Exemple de saisie : spathiphyllum, petit nom « Lili », « Étagère de la salle de bain », peu de lumière, pot moyen, arrosé il y a quelques jours. Avec cette saisie, Brindille planifie : arroser, 250 ml, mercredi 15 avril.
