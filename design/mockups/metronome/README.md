# Métronome : recherche, diagnostic, maquettes

Étapes 1 à 3. Aucun code de l'appli n'a changé. Référence : 2.41.0.

Sommaire : [dans l’appli](#dans-lappli--avant-et-après) · [tour 4, subdivision](#tour-4--la-subdivision-sur-le-cadran) · [tour 3, C2](#tour-3--c2-retenue) · [tour 2](#tour-2--c-affinée-le-tempo-se-glisse) · [tour 1, directions](#trois-directions) · [images](#images) · [diagnostic](#diagnostic) · [tableau des options](#toutes-les-options) · [recherche](#recherche)

## Dans l’appli : avant et après

Codé en quatre versions, avec le cercle intérieur (C2a) : 2.41.1 mini-barre, 2.42.0 écran principal, 2.43.0 feuilles, 2.44.0 tablette et PC.

|                    | Avant (2.41.0)                                                                                                                                   | Après (2.44.0)                                                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Arrêt              | <a href="avant/phone-light/metronome.png"><img src="avant/phone-light/metronome.png" width="100%" alt="Arrêt, avant"></a>                        | <a href="apres/phone-light/metronome.png"><img src="apres/phone-light/metronome.png" width="100%" alt="Arrêt, après"></a>                        |
| Swing              | <a href="avant/phone-light/metronome-swing.png"><img src="avant/phone-light/metronome-swing.png" width="100%" alt="Swing, avant"></a>            | <a href="apres/phone-light/metronome-swing.png"><img src="apres/phone-light/metronome-swing.png" width="100%" alt="Swing, après"></a>            |
| 7/8                | <a href="avant/phone-light/metronome-7-8.png"><img src="avant/phone-light/metronome-7-8.png" width="100%" alt="7/8, avant"></a>                  | <a href="apres/phone-light/metronome-7-8.png"><img src="apres/phone-light/metronome-7-8.png" width="100%" alt="7/8, après"></a>                  |
| Montée et silences | <a href="avant/phone-light/metronome-work.png"><img src="avant/phone-light/metronome-work.png" width="100%" alt="Montée et silences, avant"></a> | <a href="apres/phone-light/metronome-work.png"><img src="apres/phone-light/metronome-work.png" width="100%" alt="Montée et silences, après"></a> |
| Polyrythme         | <a href="avant/phone-light/metronome-poly.png"><img src="avant/phone-light/metronome-poly.png" width="100%" alt="Polyrythme, avant"></a>         | <a href="apres/phone-light/metronome-poly.png"><img src="apres/phone-light/metronome-poly.png" width="100%" alt="Polyrythme, après"></a>         |
| Mini-barre en 12/8 | <a href="avant/phone-light/mini-12-8.png"><img src="avant/phone-light/mini-12-8.png" width="100%" alt="Mini-barre en 12/8, avant"></a>           | <a href="apres/phone-light/mini-12-8.png"><img src="apres/phone-light/mini-12-8.png" width="100%" alt="Mini-barre en 12/8, après"></a>           |

### Les feuilles

<a href="apres/phone-light/metronome-meter.png"><img src="apres/phone-light/metronome-meter.png" width="24%" alt="Mesure"></a>
<a href="apres/phone-light/metronome-meter-7-8.png"><img src="apres/phone-light/metronome-meter-7-8.png" width="24%" alt="Mesure 7/8"></a>
<a href="apres/phone-light/metronome-subdiv.png"><img src="apres/phone-light/metronome-subdiv.png" width="24%" alt="Subdivision"></a>
<a href="apres/phone-light/metronome-practice.png"><img src="apres/phone-light/metronome-practice.png" width="24%" alt="Travail"></a>

### Sombre, tablette, PC

<a href="apres/phone-dark/metronome-swing.png"><img src="apres/phone-dark/metronome-swing.png" width="24%" alt="Sombre"></a>
<a href="apres/tablet-light/metronome-work.png"><img src="apres/tablet-light/metronome-work.png" width="32%" alt="Tablette"></a>
<a href="apres/pc-light/metronome-7-8.png"><img src="apres/pc-light/metronome-7-8.png" width="40%" alt="PC"></a>

## Tour 4 : la subdivision sur le cadran

Dans les deux versions, l'angle est le temps qui passe : avec le swing, la deuxième croche se décale vraiment. Sans subdivision, et en /8 ou /16, le cadran reste celui du tour 3.

|          | C2a · Cercle intérieur                                                                  | C2b · Cercle découpé                                                                                         |
| -------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Le temps | Reste une grande part, allumée pendant tout le temps                                    | Devient la première tranche, seule la tranche qui sonne s'allume                                             |
| Gagne    | Le temps se lit de loin, on le touche toujours en entier                                | Un seul cercle, le volume de chaque clic se voit                                                             |
| Coûte    | Le volume des clics ne se voit pas, sauf un clic muet (vide). Chargé avec un polyrythme | Les temps se perdent dès les doubles croches, les tranches sont fines à toucher (environ 34 px en septolets) |

**Recommandation : C2a.** Le temps reste le repère principal, la subdivision un détail. Le volume de chaque clic se règle dans la feuille Subdivision.

### C2a, le cercle intérieur

<a href="c2a-croches-light.png"><img src="c2a-croches-light.png" width="32%" alt="Croches"></a>
<a href="c2a-swing-light.png"><img src="c2a-swing-light.png" width="32%" alt="Swing"></a>
<a href="c2a-triolets-dark.png"><img src="c2a-triolets-dark.png" width="32%" alt="Triolets"></a>
<a href="c2a-doubles-light.png"><img src="c2a-doubles-light.png" width="32%" alt="Doubles croches"></a>
<a href="c2a-septolets-light.png"><img src="c2a-septolets-light.png" width="32%" alt="Septolets"></a>
<a href="c2a-poly-light.png"><img src="c2a-poly-light.png" width="32%" alt="Croches et polyrythme"></a>

### C2b, le cercle découpé

<a href="c2b-croches-light.png"><img src="c2b-croches-light.png" width="32%" alt="Croches"></a>
<a href="c2b-swing-light.png"><img src="c2b-swing-light.png" width="32%" alt="Swing"></a>
<a href="c2b-triolets-dark.png"><img src="c2b-triolets-dark.png" width="32%" alt="Triolets"></a>
<a href="c2b-doubles-light.png"><img src="c2b-doubles-light.png" width="32%" alt="Doubles croches"></a>
<a href="c2b-septolets-light.png"><img src="c2b-septolets-light.png" width="32%" alt="Septolets"></a>
<a href="c2b-poly-light.png"><img src="c2b-poly-light.png" width="32%" alt="Croches et polyrythme"></a>

## Tour 3 : C2 retenue

Trois retouches depuis le tour 2 :

- **Le doigt ne cache plus le tempo** : pendant le glissé, l'en-tête affiche le nombre en grand.
- **Les pas de 5 reviennent** : les nombres au-dessus et au-dessous du tempo sont à +5 et −5. On les touche pour y aller. Ils montrent aussi qu'on peut glisser. Le glissé reste au BPM près.
- **Toutes les feuilles sont dessinées** avec la barre de C2.

### L'écran

<a href="c2-arret-light.png"><img src="c2-arret-light.png" width="24%" alt="Arrêt"></a>
<a href="c2-lecture-light.png"><img src="c2-lecture-light.png" width="24%" alt="Lecture"></a>
<a href="c2-glisse-light.png"><img src="c2-glisse-light.png" width="24%" alt="Glissé"></a>
<a href="c2-compose-light.png"><img src="c2-compose-light.png" width="24%" alt="7/8"></a>
<a href="c2-travail-light.png"><img src="c2-travail-light.png" width="24%" alt="Montée et silences"></a>
<a href="c2-poly-light.png"><img src="c2-poly-light.png" width="24%" alt="Polyrythme"></a>
<a href="c2-note-light.png"><img src="c2-note-light.png" width="24%" alt="Depuis une note"></a>
<a href="c2-liste-light.png"><img src="c2-liste-light.png" width="24%" alt="Une liste joue"></a>

### Les feuilles

<a href="c2-mesure-4-light.png"><img src="c2-mesure-4-light.png" width="24%" alt="Mesure 4/4"></a>
<a href="c2-mesure-light.png"><img src="c2-mesure-light.png" width="24%" alt="Mesure 7/8"></a>
<a href="c2-subdivision-light.png"><img src="c2-subdivision-light.png" width="24%" alt="Subdivision"></a>
<a href="c2-son-light.png"><img src="c2-son-light.png" width="24%" alt="Son"></a>
<a href="c2-montee-light.png"><img src="c2-montee-light.png" width="24%" alt="Montée"></a>
<a href="c2-silences-light.png"><img src="c2-silences-light.png" width="24%" alt="Silences"></a>
<a href="c2-polyrythme-light.png"><img src="c2-polyrythme-light.png" width="24%" alt="Polyrythme"></a>
<a href="c2-options-light.png"><img src="c2-options-light.png" width="24%" alt="Options"></a>
<a href="c2-presets-light.png"><img src="c2-presets-light.png" width="24%" alt="Presets"></a>
<a href="c2-listes-light.png"><img src="c2-listes-light.png" width="24%" alt="Listes"></a>
<a href="c2-edition-light.png"><img src="c2-edition-light.png" width="24%" alt="Édition de liste"></a>

### Sombre

<a href="c2-arret-dark.png"><img src="c2-arret-dark.png" width="24%" alt="Arrêt"></a>
<a href="c2-glisse-dark.png"><img src="c2-glisse-dark.png" width="24%" alt="Glissé"></a>
<a href="c2-travail-dark.png"><img src="c2-travail-dark.png" width="24%" alt="Travail"></a>
<a href="c2-presets-dark.png"><img src="c2-presets-dark.png" width="24%" alt="Presets"></a>

### Tablette et PC

<a href="c2-arret-light-tablet.png"><img src="c2-arret-light-tablet.png" width="32%" alt="Tablette"></a>
<a href="c2-travail-dark-tablet.png"><img src="c2-travail-dark-tablet.png" width="32%" alt="Tablette sombre"></a>
<a href="c2-compose-light-pc.png"><img src="c2-compose-light-pc.png" width="32%" alt="PC"></a>

### Découpage proposé pour le code

1. Mini-barre : corrige le bug des boutons hors de l'écran, seule, sans attendre le reste.
2. Écran principal : cadran, glissé, barre du bas, tuiles.
3. Feuilles : Mesure, Subdivision, Son, Travail, Options, Presets et listes.
4. Tablette et PC : deux colonnes.

## Tour 2 : C affinée, le tempo se glisse

Trois agencements de C. Dans les trois, glisser le nombre vers le haut ou le bas marche comme aujourd'hui.

|           | C1 · La règle                                        | C2 · Le cadran                                                               | C3 · Le cadran et la règle                                         |
| --------- | ---------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Glisser   | Une règle graduée, sous le pouce, de gauche à droite | Le nombre au centre, de haut en bas ; les voisins et les flèches le montrent | Les deux                                                           |
| Temps     | En ligne, en haut                                    | En cercle autour du tempo                                                    | En cercle autour du tempo                                          |
| Commandes | − règle +, puis TAP et Démarrer                      | Une seule rangée, Démarrer rond au centre                                    | Comme C1                                                           |
| Gagne     | Le plus grand nombre                                 | Le plus épuré                                                                | Le doigt ne cache jamais le nombre, la mesure se lit comme un tour |
| Coûte     | Les temps et le tempo sont éloignés                  | Le doigt cache le nombre quand on glisse                                     | Un nombre plus petit que C1 (100 px contre 132)                    |

**Recommandation : C3.** Le tempo se glisse en bas, au pouce, et on voit le nombre changer au-dessus.

- **Sans glisser** : − et + restent, avec l'appui long. Toucher une graduation de la règle y va directement (C1 et C3), ce qui remplace −5 et +5. En C2, il ne reste que − et +.
- **Le cercle** : un temps = une part, remplie selon son volume. Un écart plus large sépare les groupes. Les coups du polyrythme se placent à l'intérieur, là où ils tombent vraiment.
- **Limite du cercle** : la feuille Mesure repasse aux barres en ligne, faute de place. Au-delà de 16 temps, les parts deviennent trop fines pour le doigt (environ 30 px à 32 temps) : il faudra régler ces temps dans la feuille Mesure.

### À l'arrêt

<a href="c1-arret-light.png"><img src="c1-arret-light.png" width="32%" alt="C1, À l'arrêt"></a>
<a href="c2-arret-light.png"><img src="c2-arret-light.png" width="32%" alt="C2, À l'arrêt"></a>
<a href="c3-arret-light.png"><img src="c3-arret-light.png" width="32%" alt="C3, À l'arrêt"></a>

### Pendant le glissé

<a href="c1-glisse-light.png"><img src="c1-glisse-light.png" width="32%" alt="C1, Pendant le glissé"></a>
<a href="c2-glisse-light.png"><img src="c2-glisse-light.png" width="32%" alt="C2, Pendant le glissé"></a>
<a href="c3-glisse-light.png"><img src="c3-glisse-light.png" width="32%" alt="C3, Pendant le glissé"></a>

### 7/8 en 2+2+3

<a href="c1-compose-light.png"><img src="c1-compose-light.png" width="32%" alt="C1, 7/8 en 2+2+3"></a>
<a href="c2-compose-light.png"><img src="c2-compose-light.png" width="32%" alt="C2, 7/8 en 2+2+3"></a>
<a href="c3-compose-light.png"><img src="c3-compose-light.png" width="32%" alt="C3, 7/8 en 2+2+3"></a>

### Montée et silences actifs

<a href="c1-travail-light.png"><img src="c1-travail-light.png" width="32%" alt="C1, Montée et silences actifs"></a>
<a href="c2-travail-light.png"><img src="c2-travail-light.png" width="32%" alt="C2, Montée et silences actifs"></a>
<a href="c3-travail-light.png"><img src="c3-travail-light.png" width="32%" alt="C3, Montée et silences actifs"></a>

### Ouvert depuis une note

<a href="c1-note-light.png"><img src="c1-note-light.png" width="32%" alt="C1, Ouvert depuis une note"></a>
<a href="c2-note-light.png"><img src="c2-note-light.png" width="32%" alt="C2, Ouvert depuis une note"></a>
<a href="c3-note-light.png"><img src="c3-note-light.png" width="32%" alt="C3, Ouvert depuis une note"></a>

### Une liste joue

<a href="c1-liste-light.png"><img src="c1-liste-light.png" width="32%" alt="C1, Une liste joue"></a>
<a href="c2-liste-light.png"><img src="c2-liste-light.png" width="32%" alt="C2, Une liste joue"></a>
<a href="c3-liste-light.png"><img src="c3-liste-light.png" width="32%" alt="C3, Une liste joue"></a>

### Réglage de la mesure

<a href="c1-mesure-light.png"><img src="c1-mesure-light.png" width="32%" alt="C1, Réglage de la mesure"></a>
<a href="c2-mesure-light.png"><img src="c2-mesure-light.png" width="32%" alt="C2, Réglage de la mesure"></a>
<a href="c3-mesure-light.png"><img src="c3-mesure-light.png" width="32%" alt="C3, Réglage de la mesure"></a>

### Polyrythme 3:4

<a href="c1-poly-light.png"><img src="c1-poly-light.png" width="32%" alt="C1, Polyrythme 3:4"></a>
<a href="c2-poly-light.png"><img src="c2-poly-light.png" width="32%" alt="C2, Polyrythme 3:4"></a>
<a href="c3-poly-light.png"><img src="c3-poly-light.png" width="32%" alt="C3, Polyrythme 3:4"></a>

### 16/8

<a href="c1-seize-light.png"><img src="c1-seize-light.png" width="32%" alt="C1, 16/8"></a>
<a href="c2-seize-light.png"><img src="c2-seize-light.png" width="32%" alt="C2, 16/8"></a>
<a href="c3-seize-light.png"><img src="c3-seize-light.png" width="32%" alt="C3, 16/8"></a>

### Sombre, en lecture

<a href="c1-lecture-dark.png"><img src="c1-lecture-dark.png" width="32%" alt="C1, Sombre, en lecture"></a>
<a href="c2-lecture-dark.png"><img src="c2-lecture-dark.png" width="32%" alt="C2, Sombre, en lecture"></a>
<a href="c3-lecture-dark.png"><img src="c3-lecture-dark.png" width="32%" alt="C3, Sombre, en lecture"></a>

### Tablette

<a href="c1-travail-light-tablet.png"><img src="c1-travail-light-tablet.png" width="32%" alt="C1, Tablette"></a>
<a href="c2-travail-light-tablet.png"><img src="c2-travail-light-tablet.png" width="32%" alt="C2, Tablette"></a>
<a href="c3-travail-light-tablet.png"><img src="c3-travail-light-tablet.png" width="32%" alt="C3, Tablette"></a>

### PC

<a href="c1-compose-light-pc.png"><img src="c1-compose-light-pc.png" width="32%" alt="C1, PC"></a>
<a href="c2-compose-light-pc.png"><img src="c2-compose-light-pc.png" width="32%" alt="C2, PC"></a>
<a href="c3-compose-light-pc.png"><img src="c3-compose-light-pc.png" width="32%" alt="C3, PC"></a>

Les feuilles Presets, Travail, Subdivision, Son et Options, et la mini-barre, restent celles du tour 1.

## Trois directions

|       | A · La page rangée                                                                    | B · Les onglets                                                               | C · L'écran de jeu                                                                          |
| ----- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Idée  | Une seule page. Les lignes sont en deux groupes : « Le clic » et « Pour travailler ». | Trois onglets : Clic, Travail, Presets. On règle sur place.                   | Le tempo prend l'écran. Quatre tuiles ouvrent une feuille entre les temps et les commandes. |
| Gagne | Tout se voit d'un coup d'œil. Le moins de changements.                                | Le moins de gestes pour régler.                                               | Lisible de loin. Toutes les commandes en bas. On règle en voyant les temps battre.          |
| Coûte | Encore 7 lignes, un tempo pas plus gros qu'aujourd'hui, − et + en haut.               | Écran dense. Un outil actif peut être dans l'onglet caché (d'où le compteur). | Montée, silences et polyrythme partagent une tuile.                                         |

**Recommandation : C.** Le téléphone est sur le pupitre : lire et arrêter comptent plus que régler.

Gestes comptés sur les maquettes, retour à l'écran principal compris :

| Action                           | Aujourd'hui | A   | B   | C   |
| -------------------------------- | ----------- | --- | --- | --- |
| Passer de 4/4 à 3/4              | 4           | 3   | 2   | 3   |
| Clic sur 2 et 4                  | 3           | 3   | 1   | 3   |
| Activer la montée                | 3           | 3   | 2   | 3   |
| Activer les silences par mesures | 3           | 3   | 2   | 4   |

Commun aux trois :

- Démarrer, Arrêter et le tempo sont dans une zone fixe, qui ne défile jamais, même dans une sous-page.
- −5 et +5 visibles, équivalents de l'appui long et du glissé du nombre. Les gestes actuels restent.
- Le volume d'un temps se règle aussi avec des boutons (Muet, 1, 2, 3, Fort). Un interrupteur coupe ou recolle un groupe.
- Huit temps par ligne au plus : chaque temps fait au moins 44 px de large sur un écran de 390 px (48 en 7/8). À 360 px, il faudra passer à six par ligne.
- L'étoile devient un bouton écrit « Presets » (un onglet en B).
- Retour d'Android : feuille ou sous-page, puis page principale, puis fermeture. Changer d'onglet (B) n'ajoute rien à l'historique.

## Images

Trois images par ligne : A, B, C.

### À l'arrêt

<a href="a-arret-light.png"><img src="a-arret-light.png" width="32%" alt="A, À l'arrêt, light"></a>
<a href="b-arret-light.png"><img src="b-arret-light.png" width="32%" alt="B, À l'arrêt, light"></a>
<a href="c-arret-light.png"><img src="c-arret-light.png" width="32%" alt="C, À l'arrêt, light"></a>

### En lecture

<a href="a-lecture-light.png"><img src="a-lecture-light.png" width="32%" alt="A, En lecture, light"></a>
<a href="b-lecture-light.png"><img src="b-lecture-light.png" width="32%" alt="B, En lecture, light"></a>
<a href="c-lecture-light.png"><img src="c-lecture-light.png" width="32%" alt="C, En lecture, light"></a>

### 7/8 en 2+2+3

<a href="a-compose-light.png"><img src="a-compose-light.png" width="32%" alt="A, 7/8 en 2+2+3, light"></a>
<a href="b-compose-light.png"><img src="b-compose-light.png" width="32%" alt="B, 7/8 en 2+2+3, light"></a>
<a href="c-compose-light.png"><img src="c-compose-light.png" width="32%" alt="C, 7/8 en 2+2+3, light"></a>

### Montée et silences actifs (le temps gris : mesure sans clic)

<a href="a-travail-light.png"><img src="a-travail-light.png" width="32%" alt="A, Montée et silences actifs (le temps gris : mesure sans clic), light"></a>
<a href="b-travail-light.png"><img src="b-travail-light.png" width="32%" alt="B, Montée et silences actifs (le temps gris : mesure sans clic), light"></a>
<a href="c-travail-light.png"><img src="c-travail-light.png" width="32%" alt="C, Montée et silences actifs (le temps gris : mesure sans clic), light"></a>

### Ouvert depuis une note

<a href="a-note-light.png"><img src="a-note-light.png" width="32%" alt="A, Ouvert depuis une note, light"></a>
<a href="b-note-light.png"><img src="b-note-light.png" width="32%" alt="B, Ouvert depuis une note, light"></a>
<a href="c-note-light.png"><img src="c-note-light.png" width="32%" alt="C, Ouvert depuis une note, light"></a>

### Réglage de la mesure

<a href="a-mesure-light.png"><img src="a-mesure-light.png" width="32%" alt="A, Réglage de la mesure, light"></a>
<a href="b-mesure-light.png"><img src="b-mesure-light.png" width="32%" alt="B, Réglage de la mesure, light"></a>
<a href="c-mesure-light.png"><img src="c-mesure-light.png" width="32%" alt="C, Réglage de la mesure, light"></a>

### Presets

<a href="a-presets-light.png"><img src="a-presets-light.png" width="32%" alt="A, Presets, light"></a>
<a href="b-presets-light.png"><img src="b-presets-light.png" width="32%" alt="B, Presets, light"></a>
<a href="c-presets-light.png"><img src="c-presets-light.png" width="32%" alt="C, Presets, light"></a>

### Listes

<a href="a-listes-light.png"><img src="a-listes-light.png" width="32%" alt="A, Listes, light"></a>
<a href="b-listes-light.png"><img src="b-listes-light.png" width="32%" alt="B, Listes, light"></a>
<a href="c-listes-light.png"><img src="c-listes-light.png" width="32%" alt="C, Listes, light"></a>

### Une liste joue

<a href="a-liste-light.png"><img src="a-liste-light.png" width="32%" alt="A, Une liste joue, light"></a>
<a href="b-liste-light.png"><img src="b-liste-light.png" width="32%" alt="B, Une liste joue, light"></a>
<a href="c-liste-light.png"><img src="c-liste-light.png" width="32%" alt="C, Une liste joue, light"></a>

### Sombre : en lecture

<a href="a-lecture-dark.png"><img src="a-lecture-dark.png" width="32%" alt="A, Sombre : en lecture, dark"></a>
<a href="b-lecture-dark.png"><img src="b-lecture-dark.png" width="32%" alt="B, Sombre : en lecture, dark"></a>
<a href="c-lecture-dark.png"><img src="c-lecture-dark.png" width="32%" alt="C, Sombre : en lecture, dark"></a>

### Sombre : montée et silences

<a href="a-travail-dark.png"><img src="a-travail-dark.png" width="32%" alt="A, Sombre : montée et silences, dark"></a>
<a href="b-travail-dark.png"><img src="b-travail-dark.png" width="32%" alt="B, Sombre : montée et silences, dark"></a>
<a href="c-travail-dark.png"><img src="c-travail-dark.png" width="32%" alt="C, Sombre : montée et silences, dark"></a>

### C, les autres feuilles

<a href="c-outils-light.png"><img src="c-outils-light.png" width="32%" alt="outils"></a>
<a href="c-subdivision-light.png"><img src="c-subdivision-light.png" width="32%" alt="subdivision"></a>
<a href="c-son-light.png"><img src="c-son-light.png" width="32%" alt="son"></a>
<a href="c-options-light.png"><img src="c-options-light.png" width="32%" alt="options"></a>
<a href="c-seize-light.png"><img src="c-seize-light.png" width="32%" alt="seize"></a>
<a href="c-poly-light.png"><img src="c-poly-light.png" width="32%" alt="poly"></a>

### Mini-barre et liste en cours d'édition (communes aux trois)

Les temps deviennent une bande sur toute la largeur : 4 ou 32 temps, les boutons ne bougent plus.

<a href="x-mini-4-4-light.png"><img src="x-mini-4-4-light.png" width="24%" alt="x-mini-4-4-light"></a>
<a href="x-mini-7-8-light.png"><img src="x-mini-7-8-light.png" width="24%" alt="x-mini-7-8-light"></a>
<a href="x-mini-liste-dark.png"><img src="x-mini-liste-dark.png" width="24%" alt="x-mini-liste-dark"></a>
<a href="x-liste-edition-light.png"><img src="x-liste-edition-light.png" width="24%" alt="x-liste-edition-light"></a>

### Tablette et PC

À gauche ce qu'on joue, à droite les réglages, toujours ouverts.

<a href="a-travail-light-tablet.png"><img src="a-travail-light-tablet.png" width="32%" alt="A, tablette"></a>
<a href="b-travail-light-tablet.png"><img src="b-travail-light-tablet.png" width="32%" alt="B, tablette"></a>
<a href="c-travail-light-tablet.png"><img src="c-travail-light-tablet.png" width="32%" alt="C, tablette"></a>

<a href="a-arret-light-pc.png"><img src="a-arret-light-pc.png" width="32%" alt="A, PC"></a>
<a href="b-arret-light-pc.png"><img src="b-arret-light-pc.png" width="32%" alt="B, PC"></a>
<a href="c-arret-light-pc.png"><img src="c-arret-light-pc.png" width="32%" alt="C, PC"></a>

<a href="c-compose-dark-pc.png"><img src="c-compose-dark-pc.png" width="48%" alt="C, PC, sombre"></a>
<a href="x-mini-4-4-light-pc.png"><img src="x-mini-4-4-light-pc.png" width="48%" alt="Mini-barre, PC"></a>

Chaque image existe aussi en sombre : même nom avec `-dark`.

## Diagnostic

Mesures faites dans l'appli 2.41.0, à 390 px de large.

1. **La mini-barre perd ses boutons.** En 7/8, « Ouvrir » finit à 411 px. En 12/8, « Arrêter » est entre 391 et 435 px : hors de l'écran, on ne peut plus arrêter depuis la barre. C'est un vrai bug.
2. **Huit lignes de même poids** prennent 425 px, la moitié de l'écran ([capture](../../after/phone-light/metronome.png)). À l'arrêt, sept d'entre elles disent « Aucun » ou la valeur de base.
3. **Le tempo n'est pas ce qu'on voit le mieux.** Le nombre fait 68 px, au milieu de la page, et les textes autour 15 px. Calcul maison : lisible à environ 1,3 m pour le nombre, 30 cm pour les lignes. Avec C, le nombre passe à environ 2,5 m.
4. **Des cibles trop fines et des gestes cachés.** Un temps fait 32 px de large en 7/8, 20 en 16/8. La zone pour couper un groupe fait 12 ou 18 px. Glisser le nombre, glisser une barre et l'appui long n'ont aucun signe visible.
5. **Les réglages voisins sont séparés.** « Jazz » et les barres règlent tous deux quels temps sonnent. Le swing est dans Subdivision sans le dire. L'étoile cache les listes, et elle n'est pas calée à droite (elle finit à 225 px sur 390).

Sur un écran de 700 px de haut, Démarrer reste visible mais recouvre 2 à 5 lignes.

Pistes du départ : toutes confirmées, sauf une nuance. Le polyrythme n'est pas seulement un son : je le classe avec les outils de travail, mais c'est mon avis.

## Toutes les options

Places données pour C. « Un geste » : une feuille. La fréquence d'usage est une hypothèse.

| Option                                                         | Aujourd'hui                  | Proposé                                    | Raison                                  |
| -------------------------------------------------------------- | ---------------------------- | ------------------------------------------ | --------------------------------------- |
| Tempo, −, +                                                    | Page principale              | **Toujours visible**, commandes en bas     | Le plus utilisé, au pouce               |
| Pas de 5                                                       | Appui long caché             | **Toujours visible** (−5, +5)              | Équivalent visible                      |
| TAP                                                            | À gauche du nombre           | **Toujours visible**, en bas               | Avec les autres commandes du tempo      |
| Nom du tempo (Allegro)                                         | Sous le nombre               | **Toujours visible**                       | Inchangé                                |
| Démarrer, Arrêter                                              | En bas, au-dessus des lignes | **Toujours visible**, zone fixe            | Ne recouvre plus rien                   |
| Temps : allumer, éteindre                                      | Barres                       | **Toujours visible**                       | Inchangé, plus large                    |
| Voyants du polyrythme                                          | Sous les barres              | **Toujours visible** s'il est actif        | Plus grands                             |
| Avancée de la montée, de la liste                              | Page principale              | **Toujours visible** si active             | Touche la carte pour régler la montée   |
| Silence en cours                                               | Voyant gris seul             | **Toujours visible** si actif              | Le gris seul s'explique mal             |
| Réglé d'après le bloc ou la note, Annuler                      | Bandeau                      | **Toujours visible** dans ce cas           | Une seule carte avec la ligne suivante  |
| Enregistrer, mettre à jour, retirer de la note ou de l'élément | Sous les 8 lignes            | **Toujours visible** dans ce cas           | Même sujet, même endroit                |
| Chiffrage, raccourcis                                          | Mesure                       | Un geste : Mesure                          | Boutons au lieu d'un menu               |
| Groupes                                                        | Mesure, et entre deux barres | Un geste : Mesure                          | Boutons et interrupteur                 |
| Volume de chaque temps                                         | Glisser une barre            | Un geste : Mesure (le glissé reste)        | Équivalent visible                      |
| Le tempo compte (pulsation ou groupe)                          | Mesure                       | Un geste : Mesure, si possible (6/8, 9/8…) | Inchangé                                |
| Jazz : 2 et 4, une fois par mesure, temps choisi               | Jazz                         | Un geste : Mesure, « Temps joués »         | Règle les mêmes temps que les barres    |
| Clics par temps, volume de chacun                              | Subdivision                  | Un geste : Subdivision                     | Inchangé                                |
| Swing                                                          | Caché dans Subdivision       | Un geste : « Subdivision et swing »        | Annoncé par le titre et la tuile        |
| Son                                                            | Son                          | Un geste : Son                             | Inchangé                                |
| Montée, silences, polyrythme                                   | Trois lignes                 | Un geste : Travail, trois onglets          | Des exercices, pas des réglages du clic |
| Presets                                                        | Étoile                       | Un geste : bouton « Presets »              | Le nom dit ce qu'il y a derrière        |
| Listes                                                         | Étoile, puis onglet          | Dans la feuille Presets, onglet Listes     | Une liste est faite de presets          |
| Édition d'une liste                                            | Sous-page                    | Sous-page                                  | Rare                                    |
| Vibration, flash, écran allumé                                 | Ligne Options                | Un geste : icône en haut                   | Réglé une fois                          |

## Recherche

### Ce que disent les sources

- **Divulgation progressive** : montrer d'abord peu d'options, celles dont on a souvent besoin ; deux niveaux au plus ; un nom clair pour la suite ([NN/g](https://www.nngroup.com/articles/progressive-disclosure/)).
- **Valeur exacte** : un curseur est difficile à régler précisément au doigt ([NN/g](https://www.nngroup.com/articles/gui-slider-controls/)). Les boutons − et + conviennent aux petits écarts, plutôt côte à côte sur mobile, avec un pas annoncé ([NN/g](https://www.nngroup.com/articles/input-steppers/)).
- **Glissé** : tout ce qui se fait en glissant doit aussi se faire en touchant ([WCAG 2.5.7, AA](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)).
- **Cibles** : 24 px au minimum ([WCAG 2.5.8, AA](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)), 48 dp conseillés sur Android, avec 8 dp d'écart ([Google](https://support.google.com/accessibility/android/answer/7101858)).
- **Une main** : 49 % des personnes observées en train de toucher leur téléphone le tenaient d'une main ; la prise change souvent ([Hoober, 2013](https://www.uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php)). L'étude est ancienne et ne porte pas sur des musiciens.
- **À distance** : un caractère d'environ 20 à 22 minutes d'angle est en général lisible ([chapitre d'ergonomie](https://www.taylorfrancis.com/books/e/9781315098128/chapters/10.1201/b22361-52), lu en résumé seulement).

### Cinq métronomes

Vu sur leurs fiches App Store (captures et textes), sans installer les applis.

| Appli                                                                                    | Organisation                                                                                                                           | À garder                                         |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| [Soundbrenner](https://apps.apple.com/us/app/the-metronome-by-soundbrenner/id1048954353) | Temps en haut, trois boutons (mesure, subdivision, plus), tempo et molette en bas, lecture et Tap dans les coins. Bibliothèque à part. | Peu de boutons, commandes en bas                 |
| [Tempo](https://apps.apple.com/us/app/tempo-metronome-with-setlist/id304731501)          | Cinq modes : Basic, Preset, Setlist, Practice, Gig                                                                                     | Séparer jouer, travailler et enchaîner           |
| [Time Guru](https://apps.apple.com/us/app/time-guru-metronome/id421929034)               | Silences au hasard sur la page principale ; sons et montée dans les réglages                                                           | Mettre en avant ce qui fait la valeur de l'appli |
| [Pro Metronome](https://apps.apple.com/us/app/pro-metronome-tempo-tuner/id477960671)     | Barres de niveau en haut, molette et lecture au centre, mesure et Tap autour, onglets en bas                                           | Les barres servent de voyants                    |
| [Metronome Beats](https://apps.apple.com/us/app/metronome-beats/id1486779670)            | Entraîneur de tempo (accélérer ou couper des mesures), bibliothèque de presets et de morceaux (texte seul, pas de capture vue)         | Montée et silences dans un même outil            |

### Mon avis, sans source

- En jouant, on lit et on arrête ; on règle surtout avant.
- Une feuille qui laisse voir les temps aide à entendre ce qu'on change.
- Les commandes ne doivent pas bouger entre l'arrêt et la lecture.
- Pas de molette : elle prend de la place et redemande un glissé.
- Taper un tempo au clavier serait utile, mais c'est une nouvelle fonction : notée, pas proposée ici.
