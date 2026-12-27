# Inkline : session « check par axiomes »

À coller au début d’une session Claude Code ouverte dans le dépôt Inkline (`C:\Users\natha\Documents\Inkline`). Ce fichier est dans `briefs/check-axiomes.md`. Commence par `git pull` : la dernière version connue est la **2.40.0**.

## Le but

Vérifier Inkline de façon systématique. On écrit d'abord la liste des **axiomes** : les règles qui doivent toujours être vraies, quelle que soit la note, le fichier importé ou l'écran. Ensuite, chaque axiome est **prouvé par un test qui tourne tout seul**, ou trouvé en défaut et corrigé. À la fin, on veut un filet de sécurité permanent, pas un audit qui ne sert qu'une fois.

## Règles de travail (rappel)

- Réponds en français, simple et court. Jamais de tiret cadratin.
- Code, commentaires, JSDoc, CHANGELOG et commits en anglais.
- Tu es propriétaire du code : tu peux refactorer pour la lisibilité.
- Ne touche pas aux icônes de l'appli.
- **Pas de nouvelle dépendance.** Pour les tests aléatoires, écris un petit générateur pseudo-aléatoire à graine (mulberry32 ou équivalent) dans `tests/axioms/gen.js`. Chaque échec affiche sa graine pour être rejoué.
- Avant chaque push : `npm run check`, toute la suite Playwright, `npm run docs` sans avertissement.
- **Pousse dès que c'est prêt**, sans demander : version incrémentée aux trois endroits (`js/ui/common.js`, `package.json` et `package-lock.json`, `sw.js`), entrée au CHANGELOG. Les tags ne passent pas, ne t'en occupe pas.

## Méthode

1. **Écris `AXIOMS.md`** à la racine. Pour chaque axiome : un identifiant (A1, A2…), l'énoncé en une phrase, comment on le vérifie (test aléatoire, test sur corpus, analyse statique, e2e) et le fichier de test. Pars de la liste ci-dessous, complète-la en lisant le code, et retire ce qui ne tient pas.
2. **Un test par axiome**, dans `tests/axioms/*.test.js`. Ajuste le motif de `npm test` s'il ne prend que `tests/*.test.js`. Les tests aléatoires font 200 à 500 tirages par axiome, et toute la suite doit rester sous 30 secondes.
3. **Quand un axiome tombe** : réduis le cas au plus petit exemple, ajoute-le comme test fixe, corrige, puis pousse une version de correctif. Un bug par commit si possible.
4. **Si un axiome est faux par conception** (le code a raison et la règle est mal posée) : corrige l'énoncé dans `AXIOMS.md` et dis-le dans le rapport.
5. **À la fin, un rapport court** : la liste des axiomes avec OK, corrigé ou reformulé, les bugs trouvés avec leur version de correctif, et ce qui reste non couvert.

## Axiomes de départ

### Données et stockage

- **A1, idempotence** : `sanitizeNote(sanitizeNote(x))` est égal à `sanitizeNote(x)`, pour les notes, les blocs de chaque type, les dossiers, les programmes et les séances.
- **A2, robustesse** : `sanitize*` ne lève jamais d'exception, quel que soit le JSON reçu (types faux, champs inconnus, tableaux géants, valeurs hors limites). La sortie ne contient que des champs de la liste blanche, et les champs optionnels sont absents plutôt qu'à `false`.
- **A3, aller-retour** : sauvegarder puis recharger (IndexedDB via fake-indexeddb, et le repli localStorage) rend exactement les mêmes données. Même chose pour export de sauvegarde puis import, et pour partage `.inkline` puis réception.
- **A4, compatibilité** : les sauvegardes v1, v2 et v3 et les notes de chaque format depuis la 1.0 se chargent. Crée des fixtures dans `tests/fixtures/` si elles manquent, en t'appuyant sur les migrations de `storage.js` et `sanitize.js`.
- **A5, filtrage** : un fichier `.inkline` partagé n'emporte ni `folder`, ni `pinned`, ni `cats`. Une partition (`sheet`) n'est jamais classée ni épinglée, et n'apparaît jamais dans les listes du carnet.

### Musique

- **A6, hauteurs** : position sur la portée et MIDI sont cohérents pour chaque clé et chaque armure. Transposer de +n puis de -n rend les mêmes sons. Les accidents valent jusqu'à la fin de la mesure, comme le décrit `pitch.js`.
- **A7, mesures** : après `normalizeStaff`, aucune mesure ne dépasse sa capacité, la durée totale est conservée et une deuxième normalisation ne change rien. Les morceaux d'une note coupée gardent sa hauteur, sont liés entre eux, et leur somme donne la durée d'origine.
- **A8, ordre de lecture** : avec reprises et 1re/2e fins, chaque mesure est jouée au moins une fois (sauf une 1re fin sautée au second passage), l'ordre est fini, et une portée et une grille de même structure donnent le même ordre (`scorePlayOrder` contre `gridPlayOrder`).
- **A9, accords joués** : `chordTimeline` donne des intervalles qui ne se chevauchent pas, sont triés et restent dans la durée de lecture. Une note liée ne relance pas un accord.
- **A10, événements sonores** : le nombre d'événements de `scoreEvents` correspond aux notes jouées multipliées par les passages, et les durées sont positives et égales à celles du modèle.

### Mise en page et dessin

- **A11, une seule géométrie** : pour chaque note posée, un toucher à la position calculée par `layout.js` sélectionne bien cette note via le hit test de `ui/staff/input.js`. Fais-le en test unitaire si la logique est pure, sinon en e2e sur des blocs tirés au hasard.
- **A12, dessin sûr** : `staffSvg` ne lève jamais d'exception sur un bloc valide, son SVG est bien formé (vérifiable avec `js/xml.js`), et aucun texte utilisateur (accord, titre, texte) n'y entre sans échappement. Teste avec des chaînes du genre `<script>`, `"` ou `&`.
- **A13, zoom** : à chaque cran de zoom, rien ne sort de la largeur, et le hit test reste juste (A11 refait à 50 % et à 140 %).

### Import

- **A14, ABC** : `parseAbc` puis `tuneToBlocks` ne lèvent jamais d'exception sur du texte aléatoire ou abîmé. Les blocs produits sont stables par `sanitizeBlock`, et la durée des mesures correspond à celle du fichier (levée et mesure libre comprises).
- **A15, MusicXML** : `parseXml`, `readZip` et `musicXmlTune` ne lèvent jamais d'exception, y compris sur des fichiers tronqués, des balises cassées ou des archives corrompues. Le corpus OpenEWLD (502 fichiers, `github.com/00sapo/OpenEWLD`) passe sans erreur. Ne commite pas le corpus : clone-le dans un dossier ignoré, et prévois un test qui se saute proprement quand il est absent.
- **A16, recueil livré** : `data/public-domain.abc` donne 41 partitions sans rien d'ignoré (ce test existe déjà, garde-le).

### Projet

- **A17, langues** : `en.js` et `fr.js` ont les mêmes clés et les mêmes paramètres `{n}` dans chaque texte. Toutes les clés appelées par `t('…')` et par `data-i18n` existent. Les UI ne contiennent aucune chaîne en dur (vérification statique sur `js/ui/**`).
- **A18, sécurité** : dans `js/ui/**`, chaque `${…}` d'un gabarit HTML passe par `esc()`, ou est prouvé sûr (nombre, constante, HTML déjà échappé). Chaque sélecteur construit passe par `CSS.escape()`. Fais une analyse statique avec une liste d'exceptions justifiées en commentaire. Pas de script inline, pas d'origine tierce.
- **A19, hors ligne** : tout fichier atteint depuis `index.html` (imports JS suivis récursivement, CSS, `data/`) est dans `CORE` de `sw.js`. Le numéro de version est le même dans `common.js`, `package.json`, `package-lock.json` et le nom du cache.
- **A20, architecture** : les modules purs n'importent rien de `js/ui/`, de `audio`, `storage` ou `db`, et ne touchent ni `document`, ni `window`, ni `localStorage`. `ui/nav`, `ui/blocks`, `ui/common` et `ui/state` n'importent aucun écran. Il n'y a aucun cycle d'imports. `lang-init.js` reste le premier import de `main.js`.
- **A21, documentation** : chaque module a un en-tête `@module`, chaque fonction exportée a sa JSDoc, et `npm run docs` ne sort aucun avertissement.

## Ce qui est hors sujet

- Pas de nouvelle fonctionnalité ni de changement d'interface. Si un axiome demande un vrai changement visible, note-le dans le rapport et ne le fais pas.
- Pas de grand refactoring sans un axiome qui le justifie.

## Pour finir

Envoie le rapport en français, puis donne la liste des versions poussées.
