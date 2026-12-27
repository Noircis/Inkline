# Métronome : grouping

Maquettes, rien n'est codé. `node design/mockups/metronome/grouping/shoot.mjs` les refait par-dessus la vraie appli.

**Le principe, à confirmer** : un groupe de notes se répète sans repartir à la barre. Une partie de ses notes sonne, le reste est du silence.

Exemple des images : groupe de 5 croches, 3 jouées, en 4/4. Noir : première note du groupe. Gris : les autres notes jouées. Trait : silence. Rose : la note qui sonne. On est mesure 2, sur le temps 2.

## Écran principal : deux directions

|       | A. Anneau                                       | B. Anneau et parcours (recommandé)                     |
| ----- | ----------------------------------------------- | ------------------------------------------------------ |
| Idée  | Le cercle intérieur montre la mesure en cours   | En plus, une ligne par mesure jusqu'au retour sur le 1 |
| Gagne | Tient partout, même avec d'autres outils actifs | On voit le décalage arriver et où on en est            |
| Coûte | Le cercle change à chaque mesure                | 112 px de plus, pris sur du vide avec un seul outil    |

**Recommandation : B**, qui se replie en A quand la place manque (petit écran, autre outil actif, note ouverte). Cinq mesures affichées au plus, autour de celle qui joue.

<a href="a-5-croches-light.png"><img src="a-5-croches-light.png" width="32%" alt="A, 5 croches, clair"></a>
<a href="b-5-croches-light.png"><img src="b-5-croches-light.png" width="32%" alt="B, 5 croches, clair"></a>
<a href="b-5-croches-dark.png"><img src="b-5-croches-dark.png" width="32%" alt="B, 5 croches, sombre"></a>

### D'autres cas

7/8 (B), groupe de 7 croches (B, cycle de 7 mesures), triolets de noires (A).

<a href="b-7-8-light.png"><img src="b-7-8-light.png" width="32%" alt="B, 7/8"></a>
<a href="b-cycle-long-light.png"><img src="b-cycle-long-light.png" width="32%" alt="B, groupe de 7"></a>
<a href="a-triolets-noires-light.png"><img src="a-triolets-noires-light.png" width="32%" alt="A, triolets de noires"></a>

Triolets de blanches (A), avec une montée de tempo (A), 7/8 sombre (A).

<a href="a-triolets-blanches-light.png"><img src="a-triolets-blanches-light.png" width="32%" alt="A, triolets de blanches"></a>
<a href="a-montee-light.png"><img src="a-montee-light.png" width="32%" alt="A, avec une montée"></a>
<a href="a-7-8-dark.png"><img src="a-7-8-dark.png" width="32%" alt="A, 7/8, sombre"></a>

## Page de réglage

Quatrième onglet de Travail. Le parcours est en haut : on voit l'effet de chaque réglage.

<a href="reglage-light.png"><img src="reglage-light.png" width="32%" alt="Réglage, haut"></a>
<a href="reglage-bas-light.png"><img src="reglage-bas-light.png" width="32%" alt="Réglage, bas"></a>
<a href="reglage-choix-dark.png"><img src="reglage-choix-dark.png" width="32%" alt="Réglage, notes 1 et 4 jouées, sombre"></a>

## Mini-barre

<a href="mini-light.png"><img src="mini-light.png" width="32%" alt="Mini-barre, clair"></a>
<a href="mini-dark.png"><img src="mini-dark.png" width="32%" alt="Mini-barre, sombre"></a>

## Tablette et PC

<a href="b-5-croches-light-tablet.png"><img src="b-5-croches-light-tablet.png" width="32%" alt="B, tablette"></a>
<a href="reglage-light-tablet.png"><img src="reglage-light-tablet.png" width="32%" alt="Réglage, tablette"></a>

<a href="b-5-croches-dark-pc.png"><img src="b-5-croches-dark-pc.png" width="48%" alt="B, PC, sombre"></a>
<a href="reglage-light-pc.png"><img src="reglage-light-pc.png" width="48%" alt="Réglage, PC"></a>

Toutes les images existent aussi avec `-light` ou `-dark`.

## Recherche

- **Traverser la barre.** Ed Saindon (Berklee) parle de groupes de croches, triolets ou doubles qui traversent la barre. Il appelle « cycle » le temps avant que le groupe reparte sur un premier temps. On peut commencer sur n'importe quel temps, et ne pas finir le cycle ([Berklee](https://www.berklee.edu/berklee-today/winter-2008/the-woodshed/got-rhythm)).
- **Tailles et déplacement.** Groupes de 3, 4 et 5 en croches, triolets et doubles ; puis le même travail en accentuant la deuxième note ([Learn Jazz Standards](https://www.learnjazzstandards.com/blog/learning-jazz/rhythm/accents-odd-groupings-12-exercises-spice-rhythms/)). Les groupes y sont faits d'accents, pas de silences.
- **Couper le cycle.** Un groupe de 5 en triolets met longtemps à retomber : l'auteur finit par un groupe d'une autre taille pour revenir sur le 1 ([Premier Guitar](https://www.premierguitar.com/good-times-odd-times-a-guide-to-unusual-note-groupings)).
- **Des silences.** « Groups of Five 8th Notes with One 8th Rest » est un titre d'exercice ([Maricopa](https://open.maricopa.edu/exploringjazzimprovisationbook1/chapter/part-3-rhythmic-exercises/)). Seul le titre a été lu.
- **À la batterie.** Phrases de trois temps et groupes de cinq croches par-dessus la barre, avec une cymbale qui tient le tempo dessous ([JMI](https://jmi.edu.au/jmi-jazz-blog-three-beat-phrases-in-jazz-drumming/)).
- **Applis.** Metronomics décale un rythme dans la mesure et montre les subdivisions en cercle ([App Store](https://apps.apple.com/us/app/id435393098)). Sur les deux fiches lues en détail, rien n'annonce le retour sur le 1. Applis non installées.

Aucune source lue ne donne une règle pour les notes à jouer dans un groupe incomplet. « Les premières d'abord » vient de tes exemples et de mon avis.

## Retour sur le premier temps, en 4/4

Nombre de mesures avant que le groupe reparte sur le 1 (calculé).

| Valeur               | 2   | 3   | 4   | 5   | 6   | 7   | 9   |
| -------------------- | --- | --- | --- | --- | --- | --- | --- |
| Blanches             | 1   | 3   | 2   | 5   | 3   | 7   | 9   |
| Triolets de blanches | 2   | 1   | 4   | 5   | 2   | 7   | 3   |
| Noires               | 1   | 3   | 1   | 5   | 3   | 7   | 9   |
| Triolets de noires   | 1   | 1   | 2   | 5   | 1   | 7   | 3   |
| Croches              | 1   | 3   | 1   | 5   | 3   | 7   | 9   |
| Triolets de croches  | 1   | 1   | 1   | 5   | 1   | 7   | 3   |
| Doubles croches      | 1   | 3   | 1   | 5   | 3   | 7   | 9   |
| Triolets de doubles  | 1   | 1   | 1   | 5   | 1   | 7   | 3   |

En triolets, un groupe de 3 ou de 6 reste calé sur la mesure en 4/4. Le décalage vient avec 2, 4, 5, 7 ou 9.

## Avec le reste du métronome (proposé)

| Fonction                              | Avec le grouping                                                                        |
| ------------------------------------- | --------------------------------------------------------------------------------------- |
| Subdivision                           | Se tait et garde son réglage : le cercle intérieur sert au groupe                       |
| Polyrythme                            | L'un ou l'autre : activer l'un coupe l'autre                                            |
| Swing                                 | S'applique au groupe en croches, avec le même curseur                                   |
| Temps joués (2 et 4…)                 | Inchangé : donne le clic dessous                                                        |
| Silences                              | Le groupe se tait aussi, mais continue de compter                                       |
| Montée                                | Le groupe garde sa place dans les temps quand le tempo change                           |
| Presets, listes, métronome d'une note | Le réglage est enregistré avec ; dans une liste, chaque étape repart du début du groupe |
| Mesures en /8 et /16                  | Autorisé, mêmes valeurs : en 7/8, une croche est une pulsation                          |
| Anciennes données                     | Champ optionnel : absent, rien ne change                                                |

## Questions

1. Le principe (le groupe traverse la barre, le reste est du silence) est-il le bon ? **Je pars sur oui.**
2. Tailles. **2, 3, 4, 5, 6, 7 et 9.**
3. Notes jouées. **Les premières par défaut, puis au choix en touchant chaque note.**
4. Retour sur le 1. **Cycle complet par défaut, ou reprise toutes les 2, 4 ou 8 mesures.**
5. Clic des temps. **Audible par défaut, avec un interrupteur et un autre son pour le groupe.**
6. Mesures en /8 et /16. **Autorisées.**
7. Subdivision et polyrythme. **Coupés tant que le grouping joue.**
