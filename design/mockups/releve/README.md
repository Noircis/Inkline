# Relevé : A, table de montage (retenue)

Maquettes, aucun code de l'appli. Concept : [`briefs/releve-youtube.md`](../../../briefs/releve-youtube.md). Pour les refaire : `node design/releve-mock.mjs` puis `node design/shoot.mjs mock releve`.

## Le parcours

| Le bloc dans la note                                                        | Premier contact avec YouTube                                                          | Aucun passage                                                        | Début posé                                                         |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------ |
| <img src="a-bloc-light.png" width="100%" alt="Le bloc dans la note">        | <img src="e-accord-light.png" width="100%" alt="Premier contact avec YouTube">        | <img src="a-vide-light.png" width="100%" alt="Aucun passage">        | <img src="a-debut-light.png" width="100%" alt="Début posé">        |
| <img src="a-bloc-dark.png" width="100%" alt="Le bloc dans la note, sombre"> | <img src="e-accord-dark.png" width="100%" alt="Premier contact avec YouTube, sombre"> | <img src="a-vide-dark.png" width="100%" alt="Aucun passage, sombre"> | <img src="a-debut-dark.png" width="100%" alt="Début posé, sombre"> |

| Passage choisi                                                           | Annoter                                                           | Tous les passages                                                            | On écrit la musique                                                          |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| <img src="a-passage-light.png" width="100%" alt="Passage choisi">        | <img src="a-annoter-light.png" width="100%" alt="Annoter">        | <img src="a-passages-light.png" width="100%" alt="Tous les passages">        | <img src="a-ecrire-light.png" width="100%" alt="On écrit la musique">        |
| <img src="a-passage-dark.png" width="100%" alt="Passage choisi, sombre"> | <img src="a-annoter-dark.png" width="100%" alt="Annoter, sombre"> | <img src="a-passages-dark.png" width="100%" alt="Tous les passages, sombre"> | <img src="a-ecrire-dark.png" width="100%" alt="On écrit la musique, sombre"> |

Les feuilles s'ouvrent sous le lecteur : YouTube interdit de le couvrir.

## Quand ça ne marche pas

| Vidéo refusée                                                         | Pas de connexion                                                          | Son absent                                                           |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| <img src="e-video-light.png" width="100%" alt="Vidéo refusée">        | <img src="e-reseau-light.png" width="100%" alt="Pas de connexion">        | <img src="e-fichier-light.png" width="100%" alt="Son absent">        |
| <img src="e-video-dark.png" width="100%" alt="Vidéo refusée, sombre"> | <img src="e-reseau-dark.png" width="100%" alt="Pas de connexion, sombre"> | <img src="e-fichier-dark.png" width="100%" alt="Son absent, sombre"> |

| Lien non reconnu                                                        | Plus assez de place                                                         |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| <img src="e-lien-light.png" width="100%" alt="Lien non reconnu">        | <img src="e-place-light.png" width="100%" alt="Plus assez de place">        |
| <img src="e-lien-dark.png" width="100%" alt="Lien non reconnu, sombre"> | <img src="e-place-dark.png" width="100%" alt="Plus assez de place, sombre"> |

Dans tous les cas, les passages et les commentaires restent lisibles et modifiables.

# Le choix entre trois directions

## A · Table de montage

Un écran à part, repris des applis de montage : lecteur en haut, frise qui défile sous un trait fixe, poignées aux bords du passage, outils du bas qui changent selon ce qui est choisi.

| Passage choisi                                                              | Début posé                                                            | Fichier audio                                                            | On écrit la musique                                                  |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| <img src="a-passage-light.png" width="100%" alt="A, passage choisi">        | <img src="a-debut-light.png" width="100%" alt="A, début posé">        | <img src="a-audio-light.png" width="100%" alt="A, fichier audio">        | <img src="a-ecrire-light.png" width="100%" alt="A, écriture">        |
| <img src="a-passage-dark.png" width="100%" alt="A, passage choisi, sombre"> | <img src="a-debut-dark.png" width="100%" alt="A, début posé, sombre"> | <img src="a-audio-dark.png" width="100%" alt="A, fichier audio, sombre"> | <img src="a-ecrire-dark.png" width="100%" alt="A, écriture, sombre"> |

- **Gagne** : le réglage au doigt le plus précis, on voit les passages voisins et ceux qui se chevauchent.
- **Coûte** : un écran de plus, et la frise est la partie la plus longue à coder.
- La forme d'onde n'existe que pour un fichier audio : YouTube ne donne pas le son.

## B · Dans la note

Pas d'autre écran : le lecteur reste en haut de la note, les passages et la portée défilent dessous.

| Dans la note                                                           | Régler un passage                                                              |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| <img src="b-note-light.png" width="100%" alt="B, dans la note">        | <img src="b-passage-light.png" width="100%" alt="B, régler un passage">        |
| <img src="b-note-dark.png" width="100%" alt="B, dans la note, sombre"> | <img src="b-passage-dark.png" width="100%" alt="B, régler un passage, sombre"> |

- **Gagne** : écouter et écrire au même endroit.
- **Coûte** : peu de place, et les bords se règlent seulement par pas.

## C · Liste de passages

La liste est au centre, avec les vitesses toujours visibles.

<img src="c-passages-light.png" width="48%" alt="C, liste des passages"> <img src="c-passages-dark.png" width="48%" alt="C, liste des passages, sombre">

- **Gagne** : la plus simple à comprendre et à coder, les annotations se lisent bien.
- **Coûte** : on ne voit pas où l'on est dans le morceau aussi finement qu'en A.

## Commun aux trois : choisir la source

| Bouton Relevé                                                              | Recherche                                                             |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| <img src="s-source-light.png" width="100%" alt="Choisir la source">        | <img src="s-recherche-light.png" width="100%" alt="Recherche">        |
| <img src="s-source-dark.png" width="100%" alt="Choisir la source, sombre"> | <img src="s-recherche-dark.png" width="100%" alt="Recherche, sombre"> |

La recherche dans l'appli demande une clé YouTube personnelle ; sans clé, le bouton ouvre YouTube.
