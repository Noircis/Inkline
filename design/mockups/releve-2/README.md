# Relevé : révision de la table de montage

Après l'essai de la 2.48.0 sur téléphone. Maquettes, aucun code de l'appli. Pour les refaire : `node design/releve-2-mock.mjs` puis `node design/shoot.mjs mock releve-2`.

| On écoute                                                          | On marque                                                           | Passage choisi                                                           |
| ------------------------------------------------------------------ | ------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| <img src="1-ecoute-light.png" width="100%" alt="On écoute">        | <img src="2-marquer-light.png" width="100%" alt="On marque">        | <img src="3-passage-light.png" width="100%" alt="Passage choisi">        |
| <img src="1-ecoute-dark.png" width="100%" alt="On écoute, sombre"> | <img src="2-marquer-dark.png" width="100%" alt="On marque, sombre"> | <img src="3-passage-dark.png" width="100%" alt="Passage choisi, sombre"> |

| Son menu                                                        | Supprimé                                                           | Vitesse en détail                                                           |
| --------------------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| <img src="4-menu-light.png" width="100%" alt="Son menu">        | <img src="5-annuler-light.png" width="100%" alt="Supprimé">        | <img src="6-vitesse-light.png" width="100%" alt="Vitesse en détail">        |
| <img src="4-menu-dark.png" width="100%" alt="Son menu, sombre"> | <img src="5-annuler-dark.png" width="100%" alt="Supprimé, sombre"> | <img src="6-vitesse-dark.png" width="100%" alt="Vitesse en détail, sombre"> |

## Ce qui change, et pourquoi

| Problème                 | Cause                                                                                                    | Révision                                                                                                                                                                                | Appui                                                                                                                                                     |
| ------------------------ | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pas de forme d'onde      | Jamais dessinée                                                                                          | Le son devient le fond de la frise et de la vue d'ensemble. Le passage est une fenêtre teintée, avec ses poignées sur l'onde. Les noms passent au-dessus, sur deux rangs.               | Anytune et Transcribe! règlent leurs boucles sur l'onde.                                                                                                  |
| Création peu claire      | Deux boutons, dont un grisé, loin de la frise, qui disparaissent dès qu'un passage est choisi            | **Un seul grand bouton**, toujours là. « Marquer un passage » devient « Finir ici » avec la durée. « Abandonner » à côté. Le passage grandit sur la frise.                              | Une règle connue : un mode doit se voir clairement (NN/g, _Modes_).                                                                                       |
| Suppression par accident | La barre du bas change de contenu après « Fin ». « Supprimer » prend exactement la place de « Vitesse ». | La barre ne change plus de place. « Supprimer » passe dans le menu du passage. Un message propose « Annuler » pendant 8 s, et la flèche du haut reste. Pas de question « Es-tu sûr ? ». | Éloigner le bouton dangereux des boutons courants (NN/g, _Proximity_). Préférer l'annulation à la confirmation de routine (NN/g, _Confirmation Dialogs_). |
| Vitesse encombrante      | Six boutons toujours ouverts, plus deux autres accès                                                     | Une seule commande près de la lecture : − et + par 5 %. Toucher le chiffre ouvre les vitesses toutes faites.                                                                            | Un curseur est imprécis au doigt (NN/g, _Slider_) : il reste en second.                                                                                   |

La boucle est un réglage du passage : elle passe sur sa carte. Les boutons ± 0,1 s restent, car tout geste de glissement doit avoir un équivalent par appui (WCAG 2.5.7).

## Forme d'onde : essai

Mp3 de 5 minutes à 192 kbit/s, Chrome sur PC : 0,5 s de calcul, 15 Ko de tracé à 50 points par seconde. Le fichier est lu par morceaux de 1 Mo, pour ne jamais tenir tout le son décodé en mémoire. Calculé une fois à l'import, puis gardé avec le son. Pas mesuré sur téléphone. Un m4a ne se découpe pas ainsi : au-delà d'une certaine taille, il resterait sans onde.

Avec YouTube, pas de forme d'onde : YouTube ne donne pas le son. La frise garde alors ses noms, sans l'onde.

## Sources

- [NN/g, Proximity of Consequential Options](https://www.nngroup.com/articles/proximity-consequential-options/)
- [NN/g, Confirmation Dialogs](https://www.nngroup.com/articles/confirmation-dialog/)
- [NN/g, Modes in User Interfaces](https://www.nngroup.com/articles/modes/)
- [NN/g, Slider Design](https://www.nngroup.com/articles/gui-slider-controls/)
- [Material, Snackbars](https://material.io/components/snackbars)
- [WCAG 2.2, Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)
- [Anytune, Looping](https://anytune.zendesk.com/hc/articles/360025901972-Looping) et [Transcribe!, FAQ](https://seventhstring.com/xscribe/faq3.html), lus par extraits de recherche
