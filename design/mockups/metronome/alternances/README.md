# Métronome : alternances de mesures

Codé en 2.54.0. Captures de la vraie appli : `node design/shoot.mjs after metronome-series mini-series`.

<a href="apres/metronome-series-phone-light.png"><img src="apres/metronome-series-phone-light.png" width="24%" alt="En marche"></a>
<a href="apres/metronome-series-long-phone-dark.png"><img src="apres/metronome-series-long-phone-dark.png" width="24%" alt="Cinq lignes, sombre"></a>
<a href="apres/metronome-series-page-phone-light.png"><img src="apres/metronome-series-page-phone-light.png" width="24%" alt="Page Mesure, équivalence"></a>
<a href="apres/mini-series-phone-light.png"><img src="apres/mini-series-phone-light.png" width="24%" alt="Mini-barre"></a>
<a href="apres/metronome-series-page-pc-light.png"><img src="apres/metronome-series-page-pc-light.png" width="48%" alt="PC"></a>

## Équivalence

Chaque ligne a la sienne, ♩ = ♩ par défaut. ♩ = ♩. sur la ligne de 3/4 : sa noire pointée dure autant que la noire du tempo. Elle se compte toujours par rapport au tempo affiché, pas à la ligne d'avant : déplacer ou retirer une ligne ne change pas la vitesse des autres.

Le reste de cette page décrit les maquettes d'avant le code.

## Où ranger la suite

|                      | 1. Dans les réglages (recommandé)       | 2. Dans les listes                                   |
| -------------------- | --------------------------------------- | ---------------------------------------------------- |
| 4 × 4/4 puis 4 × 3/4 | Mesure, Alternance, 3/4, Démarrer       | Créer la liste, deux étapes, leurs durées, la boucle |
| Tempo                | Un seul, réglé pendant le jeu           | Un par étape : à changer autant de fois              |
| Montée, silences     | Continuent d'une ligne à l'autre        | Repartent à chaque étape                             |
| Garder               | Preset, note, étape d'une liste         | Liste seulement                                      |
| Coûte                | Moteur, cadran et page Mesure à adapter | Listes à adapter, plus longues à lire                |

**Recommandation : 1.** Une liste enchaîne des exercices. Une alternance est un seul exercice.

## Écran principal : deux directions

|       | A. Cases côte à côte (recommandé)                 | B. Une ligne par mesure                    |
| ----- | ------------------------------------------------- | ------------------------------------------ |
| Gagne | Même hauteur avec 2 ou 10 lignes, lisible de loin | On voit la vraie longueur de chaque mesure |
| Coûte | Au-delà de 4 lignes, les cases défilent           | Le cadran rétrécit à chaque ligne          |

Un trait par mesure. Rose : la ligne en cours. Bord noir : la suivante, pendant la dernière mesure.

### A

<a href="a-4-4-light.png"><img src="a-4-4-light.png" width="24%" alt="A, 4/4, mesure 2 sur 4"></a>
<a href="a-avant-light.png"><img src="a-avant-light.png" width="24%" alt="A, dernière mesure avant 3/4"></a>
<a href="a-3-4-light.png"><img src="a-3-4-light.png" width="24%" alt="A, 3/4"></a>
<a href="a-melange-dark.png"><img src="a-melange-dark.png" width="24%" alt="A, quatre lignes, sombre"></a>

### B

<a href="b-4-4-light.png"><img src="b-4-4-light.png" width="24%" alt="B, 4/4"></a>
<a href="b-melange-light.png"><img src="b-melange-light.png" width="24%" alt="B, quatre lignes"></a>
<a href="b-melange-dark.png"><img src="b-melange-dark.png" width="24%" alt="B, quatre lignes, sombre"></a>

## Page Mesure

Toucher une ligne l'ouvre : nombre de mesures, monter, descendre, retirer. Le reste de la page règle cette ligne. « Reste égal » n'apparaît que s'il change quelque chose.

<a href="reglage-depart-light.png"><img src="reglage-depart-light.png" width="24%" alt="Avant : une mesure"></a>
<a href="reglage-light.png"><img src="reglage-light.png" width="24%" alt="Deux lignes"></a>
<a href="reglage-melange-dark.png"><img src="reglage-melange-dark.png" width="24%" alt="Quatre lignes, sombre"></a>
<a href="reglage-bas-light.png"><img src="reglage-bas-light.png" width="24%" alt="Suite de la page"></a>

## Mini-barre

<a href="mini-light.png"><img src="mini-light.png" width="32%" alt="Mini-barre"></a>
<a href="mini-melange-dark.png"><img src="mini-melange-dark.png" width="32%" alt="Mini-barre, quatre lignes, sombre"></a>

## Petit téléphone, 360 × 640

<a href="a-4-4-light-petit.png"><img src="a-4-4-light-petit.png" width="24%" alt="A"></a>
<a href="a-travail-light-petit.png"><img src="a-travail-light-petit.png" width="24%" alt="A, montée et silences"></a>
<a href="reglage-light-petit.png"><img src="reglage-light-petit.png" width="24%" alt="Page Mesure"></a>
<a href="mini-dark-petit.png"><img src="mini-dark-petit.png" width="24%" alt="Mini-barre, sombre"></a>

## Tablette et PC

<a href="a-melange-light-tablet.png"><img src="a-melange-light-tablet.png" width="32%" alt="Tablette"></a>
<a href="a-4-4-light-pc.png"><img src="a-4-4-light-pc.png" width="48%" alt="PC"></a>

<a href="a-melange-dark-pc.png"><img src="a-melange-dark-pc.png" width="48%" alt="PC, sombre"></a>

Toutes les images existent avec `-light` et `-dark`.

## Avec le reste du métronome

| Réglage                         | Pendant une alternance                                                                            |
| ------------------------------- | ------------------------------------------------------------------------------------------------- |
| Tempo                           | Un seul nombre, qui ne change pas d'une ligne à l'autre                                           |
| De /4 à /8                      | Par défaut, la croche dure pareil. Au choix, une équivalence par ligne, ♩ = ♩. par exemple        |
| Temps en groupes inégaux (7/8)  | Pas de temps unique : l'équivalence se dit avec la croche ou la noire                             |
| Volumes, temps joués, groupes   | Propres à chaque ligne                                                                            |
| Subdivision, swing              | Communs. Sans effet sur les lignes en /8 et /16, comme aujourd'hui                                |
| Volume des clics de subdivision | Propre à chaque ligne                                                                             |
| Polyrythme                      | Repart au début de chaque ligne, coupé si la ligne finit avant lui                                |
| Grouping                        | Traverse les barres et les changements, repart sur le 1 à chaque tour de la suite                 |
| Silences, montée                | Comptent les mesures sans repartir au changement                                                  |
| Presets, notes                  | Gardent toute la suite                                                                            |
| Listes                          | Une étape peut être une alternance. Sa durée se compte en mesures, toutes lignes confondues       |
| Bouton métronome d'un bloc      | Revient à une seule mesure, avec Annuler                                                          |
| Cadran, voyants                 | Le nombre de temps change sur le premier temps de la nouvelle ligne, calé sur l'horloge audio     |
| Régler une ligne pendant le jeu | Le son continue. La page garde la ligne choisie, ses voyants ne s'allument que quand elle joue    |
| Anciennes données               | Inchangées. La suite est un champ en plus. Une ancienne version de l'appli joue la première ligne |

## Tranché

1. Dans les réglages, page Mesure.
2. Affichage A.
3. La note reste égale par défaut ; l'équivalence se choisit ligne par ligne (remplace « La note / Le temps »).
4. Subdivision commune.
5. Le grouping repart à chaque tour de la suite.
