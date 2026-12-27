# Inkline : session « refonte de l'interface »

À coller au début d'une session Claude Code ouverte dans le dépôt Inkline. Ce fichier est dans `briefs/refonte-interface.md`. Commence par `git pull` : la dernière version connue est la **2.40.8**.

## Le but

Mettre l'interface à jour, écran par écran, en **itérant des designs** avec moi avant de coder. Inkline a beaucoup grossi (carnet, partitions, travail, oreille, métronome) et l'interface s'est empilée version après version. On veut une appli plus claire, plus cohérente et plus agréable, sans perdre de fonction.

## Règles de travail

- Réponds en français, simple et court. Jamais de tiret cadratin.
- Code, commentaires, JSDoc, CHANGELOG et commits en anglais.
- **Des designs réels, pas d'ASCII.** Chaque proposition est une vraie maquette visuelle : une page HTML et CSS statique, avec les tokens de `base.css` et de vrais textes, capturée en image. Aucun code de l'appli tant que je n'ai pas validé un design. Les maquettes ne sont pas du code de l'appli.
- Ne touche pas aux icônes de l'appli (icône de lancement, favicons, manifest). Les petites icônes d'interface dans `js/ui/icons.js` peuvent évoluer.
- **Pas d'emoji** dans l'interface quand ce n'est pas nécessaire.
- Tu es propriétaire du code : tu peux réorganiser le CSS et les écrans pour la lisibilité.
- Avant chaque push : `npm run check`, toute la suite Playwright, `npm run docs` sans avertissement, et les tests d'axiomes (`AXIOMS.md`) toujours verts.
- **Pousse dès qu'une version est prête**, sans demander : version incrémentée aux trois endroits (`js/ui/common.js`, `package.json` et `package-lock.json`, `sw.js`), entrée au CHANGELOG. Les tags ne passent pas, ne t'en occupe pas.

## Contraintes techniques (rappel de `CLAUDE.md`)

- Pas de framework, pas de build, pas de dépendance d'exécution, pas de CDN. La CSP est `script-src 'self'`.
- Toutes les couleurs passent par les variables de `css/base.css`, en thème clair et en thème sombre (`prefers-color-scheme` et `[data-theme]`). Aucune couleur en dur ailleurs.
- Tous les textes passent par `t()`, avec les deux fichiers `js/locales/fr.js` et `js/locales/en.js`. Les textes français sont souvent plus longs : prévois la place.
- Trois formats : téléphone (390 × 844, la cible principale), tablette et PC (`css/wide.css`, seuils 700 et 1100 px).
- Saisie au doigt : zones touchables d'au moins 44 px, aucun geste caché sans équivalent visible. Sur la portée, les zones de glissé (`touch-action: none`) doivent rester.
- La géométrie des portées vient de `layout.js`, à la fois pour le dessin et pour le toucher. Ne la double jamais.
- Garde les `id` et les attributs `data-*` dont les tests e2e dépendent. Si tu dois en changer, mets les tests à jour dans la même version.

## Principes de design à respecter

- **L'appli ne juge pas.** Pas de croix rouge, pas de pression, minuteurs optionnels : on accompagne, on ne fait pas le gendarme.
- **La musique d'abord.** La portée, la grille et la partition prennent la place. Les commandes s'effacent quand on lit.
- **Peu de choses à la fois.** Les réglages rares vont dans un sous-menu (comme les Options de l'écran Gammes en 2.35.2).
- **Un même geste fait la même chose partout** : appui long pour les options, pastilles pour les bascules, feuilles en bas d'écran pour les choix.

## Points faibles déjà repérés

- **En-tête de l'accueil surchargé** : métronome, partitions, travail, réglages et bouton nouvelle note, côte à côte.
- **En-tête d'une note ou d'une partition** chargé sur téléphone : retour, métronome, épingle ou Ajouter, Partager. Sous le titre, s'ajoutent la ligne dossier et la pastille de zoom.
- **Palette de la portée** : le menu des barres tient sur deux lignes depuis la 2.37, et la palette prend beaucoup de hauteur sur téléphone.
- **En-tête des blocs portée** : clé, armure, instrument, Swing, Accords, clic et Écouter s'empilent sur plusieurs lignes.
- **Cohérence** entre les écrans ajoutés au fil des versions (Travail, Oreille, Gammes, Partitions, Métronome) : boutons, pastilles, titres de section et espacements ne se ressemblent pas toujours.

Complète cette liste avec ce que tu vois sur les captures.

## Méthode, à répéter pour chaque écran

1. **État des lieux, une fois au début.** Écris un script Playwright (`design/shoot.mjs`) qui capture chaque écran en téléphone, tablette et PC, en clair et en sombre, avec des données d'exemple réalistes : quelques notes, une partition du recueil domaine public, un programme. Range les captures dans `design/now/`. Les écrans à couvrir : `list`, `note`, `sheets`, `options`, `training`, `program`, `session`, `history`, `rhythm`, `gen`, `rgrid`, `scales`, `ear`, `bass`, `cad`, `dict`, `curve`, le métronome et ses feuilles, les palettes de saisie (portée, rythme, grille, clavier d'accords).
2. **Diagnostic.** Pour l'écran traité : trois à cinq problèmes concrets, chacun en une ligne, avec la capture concernée.
3. **Directions.** Deux ou trois directions vraiment différentes, chacune en **maquette réelle** : une page HTML statique dans `design/mockups/<écran>/<direction>.html`, avec les vrais tokens de `base.css` (ou ceux des fondations proposées), les vrais textes français, du vrai contenu musical (portées et grilles dessinées avec `render-staff` si besoin, en SVG figé) et pas de JS de l'appli. Le script les capture en téléphone (et en tablette si ça change quelque chose), en clair et en sombre. Pour chaque direction, une ligne sur ce qu'elle gagne et ce qu'elle coûte. Je choisis, ou je mélange.
4. **Itérations.** On retouche la maquette retenue sur ses captures, autant de tours qu'il faut, jusqu'à ce que je dise « go ».
5. **Implémentation.** Une version par écran ou par lot cohérent. Les tests e2e touchés sont mis à jour, puis capture avant/après dans `design/after/`. Push.

Pour que je voie les captures depuis mon téléphone : commite `design/` et pousse, puis donne-moi les liens GitHub des images (`github.com/Noircis/Inkline/blob/main/design/...`). `design/` ne doit pas entrer dans `CORE` de `sw.js`. Vérifie que les tests d'axiomes sur le cache hors ligne l'ignorent.

## Ordre proposé

1. **Fondations** : échelle de tailles de texte, espacements, rayons, ombres, styles communs des boutons, pastilles, feuilles et titres de section. Une seule version, sans changement de mise en page, qui rend les écrans suivants plus faciles.
2. **Accueil** et son en-tête.
3. **Note et partition** : en-tête, ligne dossier et zoom, en-têtes des blocs.
4. **Palettes de saisie** (portée d'abord).
5. **Partitions** (bibliothèque).
6. **Travail**, **Oreille**, **Gammes** et les écrans d'exercices.
7. **Métronome**, puis **Réglages**.

Propose un autre ordre si les captures le justifient.

## Hors sujet

- Pas de nouvelle fonctionnalité. Si une refonte en appelle une (par exemple la Setlist, prévue pour plus tard), note-la et ne la fais pas.
- Pas de changement du format des données.

## Pour commencer

Fais l'état des lieux (étape 1), pousse les captures, puis envoie-moi le diagnostic global et la proposition de fondations (étape 2 et 3 pour les fondations). Ensuite on avance écran par écran.
