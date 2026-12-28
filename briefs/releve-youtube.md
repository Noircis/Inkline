# Inkline : le bloc « Relevé »

Concept, axiomes et logique. Écrit le 28 décembre 2026, sur la version **2.47.1**. Les six choix du premier concept sont **validés** (partie 12), et ce fichier tient compte des ajouts demandés ensuite : le nom « Relevé », la recherche YouTube et l'import d'un fichier audio.

**Où on en est** : la logique pure existe, prouvée par ses tests (`js/transcription.js`, `tests/axioms/transcription.test.js`). Rien n'est encore visible dans l'appli, et rien ne contacte YouTube.

## En bref

- Un bouton **Relevé** dans une note, à côté de Portée, Rythme et Grille. Il propose deux sources : **YouTube** ou **un fichier audio**.
- **Les mêmes commandes pour les deux** : vitesse, boucle, régions nommées et commentées.
- **YouTube** : piloté sans script tiers. Boucle avec un trou d'environ 0,1 s. Pas de lecture hors ligne. Publicités possibles.
- **Fichier audio** : hauteur conservée, hors ligne, sans publicité, rien ne quitte le téléphone. À vérifier à l'oreille : un silence à chaque tour quand on ralentit à 50 %.
- **Le prix** : Inkline contacterait pour la première fois un site extérieur, après accord et un appui. Et les fichiers audio prennent de la place.

## 1. À quoi ça sert

Relever un solo, une ligne de basse ou une grille sans jongler entre un lecteur et le carnet. L'enregistrement, ses passages repérés et ce que tu écris sont dans la même note.

Ce n'est pas un logiciel de montage : on ne coupe rien, on pose des repères dessus.

## 2. Parcours principal sur téléphone

1. Dans une note, appuyer sur **Relevé**. Une feuille propose **Chercher sur YouTube**, **Coller un lien** ou **Fichier audio**.
2. **Recherche** : taper quelques mots, valider, choisir un résultat. Un lien collé dans le même champ est reconnu directement.
3. **Fichier audio** : le sélecteur d'Android s'ouvre. Le fichier est copié dans Inkline, qui affiche sa taille et la place restante.
4. Le bloc Relevé apparaît dans la note : titre, bouton **Ouvrir**, liste des régions.
5. **Ouvrir** affiche le lecteur en haut de l'écran. Il y reste pendant que la note défile dessous.
6. Sous le lecteur, une barre courte : lecture, reculer de 2 s, vitesse, début, fin, boucle.
7. Pendant l'écoute, **Début** puis **Fin** créent une région, qui tourne en boucle tout de suite. Des boutons de 0,1 s ajustent chaque borne.
8. On nomme la région (« Pont », « Lick mesure 12 ») et on la commente si on veut.
9. Toucher une région y revient et la met en boucle. On écrit la musique dans une portée ou une grille juste en dessous.
10. Quitter la note arrête la lecture. Verrouiller l'écran met une vidéo en pause, c'est obligatoire. Un fichier audio continue.

## 3. Où ça vit dans l'appli

| Option                                                       | Gagne                                                                                                          | Coûte                                                                                       |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **A. Bloc dans une note, lecteur fixé en haut (recommandé)** | Vidéo, régions et relevé ensemble. Dossiers, recherche, partage, annulation et sauvegardes servent tels quels. | Le lecteur doit vivre hors de la note, voir ci-dessous.                                     |
| B. Écran « Relevé » à part                                   | Plus de place pour les commandes.                                                                              | On écrit la musique ailleurs, donc on perd l'intérêt principal. Nouveau magasin de données. |
| C. Lien simple dans un texte, qui ouvre YouTube              | Presque rien à coder, aucune question de sécurité.                                                             | Ni vitesse, ni boucle, ni régions pilotées.                                                 |

**Contrainte trouvée dans le code** : Inkline redessine la note entière à chaque changement de structure (`renderScreen`). Un lecteur placé dans le bloc serait détruit et rechargé à chaque fois qu'on déplace un bloc ou qu'on annule. Le bloc contient donc les données, et le lecteur est un élément unique, hors de la zone redessinée. C'est aussi ce qui le garde visible.

### Ce qui existe déjà et peut servir

- **Annulation, recherche, dossiers, partage** : le bloc en profite. `search.js` lit déjà le titre, les noms et les commentaires d'un relevé.
- **Carnet de travail** : un élément de programme peut déjà pointer vers un bloc d'une note (`kind: 'block'`). « Travailler ce relevé » viendrait donc presque seul, dans une phase suivante.
- **Métronome** : la montée progressive du tempo donne l'idée d'une vitesse qui monte à chaque tour de boucle. Caler le clic sur la vidéo est hors périmètre.
- **Exercices d'oreille** : rien à reprendre directement. La détection de hauteur a besoin du son, que YouTube ne donne pas. Avec un fichier audio, elle deviendrait possible plus tard.

## 4. Ce que YouTube permet : faits vérifiés

Pages lues le 28 décembre 2026. Les numéros renvoient aux sources en bas du fichier.

### Documenté par YouTube

| Sujet                   | Ce que dit la source                                                                                                                                                                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vitesses                | Le lecteur annonce ses vitesses, par exemple 0,25, 0,5, 1, 1,5 et 2. Une vitesse non prise en charge est arrondie vers 1. Demander une vitesse ne garantit pas de l'obtenir : il faut écouter l'événement de changement. [1] |
| Saut                    | `seekTo` va à l'image clé la plus proche avant l'instant demandé, sauf si ce passage est déjà chargé. [1] Avec le paramètre `start`, l'écart est en général de deux secondes au plus. [2]                                    |
| Boucle d'un passage     | Aucune fonction prévue. Le paramètre `loop` répète la vidéo entière. [2] Il faut donc surveiller le temps et revenir au début soi-même.                                                                                      |
| Taille                  | Au moins 200 × 200 px. 480 × 270 est conseillé en 16:9. [1] [3]                                                                                                                                                              |
| Rien devant le lecteur  | Aucun élément ne doit recouvrir une partie du lecteur, ses commandes comprises. [3]                                                                                                                                          |
| Arrière-plan            | Interdit de proposer une lecture depuis un lecteur qui n'est pas affiché à l'écran. [4]                                                                                                                                      |
| Audio seul              | Interdit de séparer, d'isoler ou de modifier le son ou l'image. [4]                                                                                                                                                          |
| Téléchargement          | Interdit de télécharger, de mettre en cache ou de rendre disponible hors ligne sans accord écrit de YouTube. [4] Les conditions générales l'interdisent aussi, sauf autorisation ou loi applicable. [5]                      |
| Publicités              | Interdit de les bloquer ou de les modifier. [4] En mode confidentialité renforcée elles ne sont pas personnalisées. [6]                                                                                                      |
| Vidéos refusées         | Un auteur peut interdire l'intégration : erreurs 101 et 150. Vidéo supprimée ou privée : erreur 100. [1] La plupart des vidéos avec limite d'âge ne se lisent pas hors de YouTube. [6]                                       |
| Identité                | Le lecteur doit recevoir l'adresse du site (en-tête `Referer`), sinon erreur 153. [1] [3]                                                                                                                                    |
| `youtube-nocookie.com`  | La vue ne sert pas à personnaliser YouTube ni les publicités. [6] La page ne promet pas que rien n'est enregistré.                                                                                                           |
| Obligations de l'appli  | Lien vers les conditions de YouTube, et règles de confidentialité que l'utilisateur accepte avant d'utiliser la fonction. [4] L'aide précise que ces règles couvrent tout usage du lecteur intégré. [6]                      |
| Données venues de l'API | Conservation limitée à 30 jours sans autorisation, puis effacer ou rafraîchir. [4]                                                                                                                                           |

### Essayé

Page locale sur PC, navigateur intégré de l'appli Claude, avec la CSP actuelle d'Inkline plus la seule règle `frame-src https://www.youtube-nocookie.com`. Deux vidéos publiques et un identifiant inexistant.

| Essai                                                              | Résultat                                                                                                                                                 |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Piloter le lecteur par messages, sans charger de script de YouTube | Marche : lecture, pause, saut, vitesse, temps, erreurs. Aucun blocage de la CSP.                                                                         |
| Vitesses annoncées                                                 | 0,25 à 2 par pas de 0,25.                                                                                                                                |
| Vitesses intermédiaires                                            | 0,55, 0,6, 0,65, 0,8, 0,85, 0,9, 0,95, 1,05, 1,1 et 1,3 acceptées telles quelles, ce que la documentation ne promet pas. 0,05 devient 0,25, 3 devient 2. |
| Précision du saut                                                  | Six sauts : la position annoncée est exactement celle demandée, puis la lecture reprend après 0,3 s environ, en comptant le chargement.                  |
| Fréquence du temps reçu                                            | Une position toutes les 0,26 s environ. Entre deux, on la calcule.                                                                                       |
| Boucle de 3 s à vitesse 1                                          | Chaque tour dure 3,09 à 3,11 s, soit 0,1 s de trou, régulier (6 tours).                                                                                  |
| Boucle de 2 s à vitesse 0,5                                        | Chaque tour dure 4,14 à 4,16 s au lieu de 4, soit 0,15 s de trou (5 tours).                                                                              |
| Vidéo inexistante                                                  | Erreur 150 reçue, et non 100. L'appli ne peut donc pas toujours dire pourquoi une vidéo est refusée.                                                     |

Ces mesures viennent des positions annoncées par le lecteur, pas du son lui-même : je n'ai pas pu écouter. Le son peut donc repartir un peu à côté de la position annoncée.

### Supposé, à vérifier en phase 2

- La hauteur gardée et la qualité du son au ralenti.
- Tout ce qui précède **sur ton téléphone Android**, en 4G comme en wifi, et dans l'appli installée.
- La lecture qui démarre avec le bouton d'Inkline, sans devoir toucher le lecteur lui-même.
- Une publicité pendant une boucle : je n'en ai pas rencontré. Je suppose qu'il faut suspendre la boucle.
- Une vraie vidéo dont l'auteur interdit l'intégration : je n'ai essayé qu'un identifiant inexistant.
- La stabilité des messages : leur **format n'est pas documenté**. C'est le script officiel qui les envoie d'habitude. YouTube peut le changer.
- Je lis les règles comme quelqu'un qui code, pas comme un juriste.

## 5. Sécurité : quatre façons de piloter le lecteur

| Façon                                       | Script tiers dans Inkline                                                                                                      | Fiabilité                              | Avis                           |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- | ------------------------------ |
| **1. Lecteur intégré, piloté par messages** | Aucun. `script-src 'self'` ne bouge pas. On ajoute `frame-src https://www.youtube-nocookie.com`.                               | Essayé, bon. Format non documenté.     | **Recommandé**                 |
| 2. Script officiel de YouTube               | Oui, avec accès à toutes les notes. Il en charge un second.                                                                    | La seule voie documentée.              | Trop cher pour un carnet privé |
| 3. Script officiel dans une page à part     | Oui. Sur le même site, cette page peut lire les notes. L'isoler vraiment retire son identité au lecteur et emboîte les cadres. | Fragile                                | Non                            |
| 4. Copie du script dans le dépôt            | Du code de YouTube, figé.                                                                                                      | Vieillit, et la licence pose question. | Non                            |

Avec la façon 1, le code de YouTube reste dans son cadre : le navigateur l'empêche de lire Inkline. Inkline n'écoute que les messages de cette origine et de ce cadre précis, et vérifie chaque valeur reçue.

**Si YouTube change le format** : le lecteur se lit toujours avec ses propres commandes, qui ont leur menu de vitesse. Inkline peut encore ouvrir une région avec le paramètre documenté `start`, à la seconde près. On perd la boucle. L'appli le détecte (pas de réponse du lecteur) et le dit.

**Ce que YouTube reçoit** à l'ouverture : l'adresse IP, le navigateur, l'adresse du site Inkline et la vidéo demandée. Jamais les notes, les noms de régions ni les commentaires.

**Avant la première ouverture** : une feuille explique cela, avec les liens vers les conditions de YouTube et les règles de Google, et un bouton pour accepter. Elle ne revient pas ensuite.

## 5 bis. Recherche YouTube dans l'appli

Vérifié le 28 décembre 2026. La page de recherche de YouTube **ne peut pas être affichée dans Inkline** : le site l'interdit (`X-Frame-Options: SAMEORIGIN`, essayé). L'ancienne recherche du lecteur intégré est arrêtée depuis le 15 novembre 2020. [2] Il reste :

| Façon                                | Comment                                                                                             | Limites                                                                                                                                                 | Avis                             |
| ------------------------------------ | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| **1. API officielle, avec ta clé**   | Champ et résultats dans Inkline. On ajoute `connect-src https://www.googleapis.com`.                | **100 recherches par jour** et par clé. [12] La clé est gratuite, à créer dans la console Google. Interdit de la mettre dans un projet open source. [4] | **Recommandé**                   |
| **2. Sans clé : passer par YouTube** | Le champ ouvre YouTube sur la recherche. On revient avec le lien : coller, puis plus tard Partager. | On sort de l'appli un instant.                                                                                                                          | **Secours, toujours disponible** |
| 3. Clé commune dans le code          | Aucun réglage pour l'utilisateur.                                                                   | Le dépôt est public : la clé serait visible, et les 100 recherches partagées entre tous.                                                                | Non                              |
| 4. Services non officiels            | Recherche sans clé.                                                                                 | Interdit : seules les API de YouTube peuvent servir à lire ses données. [4]                                                                             | Non                              |

- La clé se saisit dans les Réglages, par toi. Elle reste sur le téléphone, hors des sauvegardes et des partages.
- Une recherche part **seulement quand tu valides**, jamais pendant la frappe : 100 par jour, ça se compte.
- Résultats **en texte** (titre et chaîne). Les vignettes viendraient d'un troisième site : à ajouter seulement si les titres ne suffisent pas.
- Les résultats ne sont pas enregistrés. Le titre du bloc reste écrit par toi (règle des 30 jours).
- Essayé : le serveur de Google accepte les demandes venant d'une page web. Une vraie recherche n'a pas été essayée, faute de clé.

## 5 ter. Publicités : la réponse

**Non, pas de façon garantie ni autorisée pour Inkline.**

- Les vidéos intégrées peuvent afficher des publicités, avec les mêmes réglages que sur YouTube. Même l'auteur ne peut pas les couper seulement dans les vidéos intégrées. [13]
- Les bloquer ou les sauter est interdit. [4]
- Un lecteur sans publicité existe, « Player for Education », mais il est réservé aux plateformes scolaires qui l'ont acheté. [14]
- YouTube Premium retire les publicités sur YouTube. [15] Je n'ai trouvé aucune source qui le promette dans un lecteur intégré, encore moins sur `youtube-nocookie.com`.
- Je n'en ai pas vu pendant mes essais, sur deux vidéos seulement. Ça ne prouve rien.

**La voie sans publicité est le fichier audio.** Pour une vidéo, la boucle se suspend pendant une publicité et reprend ensuite.

## 5 quater. Fichier audio

### Essayé

Mp3 de 4 minutes à 192 kbit/s, une note à 440 Hz, son capté et mesuré. Navigateur sur PC.

| Essai                         | Résultat                                                                           |
| ----------------------------- | ---------------------------------------------------------------------------------- |
| Hauteur, de 0,25 à 2 fois     | 440 ou 441 Hz partout : **hauteur conservée**.                                     |
| Boucle à vitesse 1            | 35 à 38 ms de silence par tour, durée juste.                                       |
| Boucle à 0,75                 | 63 à 65 ms.                                                                        |
| Boucle à 0,5                  | **Environ 1 s de silence par tour**, et de petites coupures juste après le retour. |
| Deux lecteurs qui se relaient | Aucun gain.                                                                        |

**Mesuré à nouveau avec le vrai lecteur de l'appli** (28 décembre 2026, Chrome sur PC, son capté, passage de 2 s) : la seconde de silence ne se retrouve pas.

| Fichier                            | Silence par tour à 100 % | À 50 % | Place du retour                                      |
| ---------------------------------- | ------------------------ | ------ | ---------------------------------------------------- |
| wav, m4a                           | aucun                    | aucun  | juste                                                |
| mp3 à débit constant               | 0,02 s                   | 0,02 s | juste                                                |
| mp3 à débit variable               | 0,13 s                   | 0,25 s | environ 0,2 s trop tard                              |
| mp3 à débit variable, sans en-tête | 0,15 s                   | 0,3 s  | **environ 5 s trop loin** à 1 min : fichier trompeur |

Inkline ne calcule donc pas le ralenti lui-même pour l'instant. À reprendre si un mp3 à débit variable gêne vraiment. Pas encore écouté sur téléphone.

### Stockage

| Question              | Réponse                                                                                                                                                                                                                    |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Combien ça pèse       | 1,4 Mo par minute à 192 kbit/s. Un morceau de 5 minutes : 7 Mo. Cinquante morceaux : 360 Mo.                                                                                                                               |
| Combien on a          | Chrome laisse à un site jusqu'à 60 % du disque. [16] La vraie limite est la place libre du téléphone.                                                                                                                      |
| Où                    | IndexedDB, dans un magasin `audio` séparé (schéma 3). Ouvrir le carnet ne lit jamais les sons.                                                                                                                             |
| Doublons              | Le fichier est rangé sous son empreinte. Le même mp3 dans trois notes est stocké une seule fois.                                                                                                                           |
| Ménage                | Un son qu'aucune note n'utilise est effacé **au démarrage suivant**, pas tout de suite : Annuler peut faire revenir le bloc.                                                                                               |
| Disque plein          | L'import est refusé en entier, avec un message. La note ne change pas.                                                                                                                                                     |
| Effacement par Chrome | Possible si le téléphone manque de place, et alors **tout** le site est effacé, notes comprises. [16] Inkline demande déjà le stockage protégé. L'audio augmente ce risque : le rappel de sauvegarde compte encore plus.   |
| Sauvegarde            | La sauvegarde actuelle reste légère, **sans les sons**. Après une restauration, le bloc demande le fichier par son nom et le reconnaît à son empreinte. Une sauvegarde complète avec sons viendrait dans une phase à part. |
| Partage `.inkline`    | Jamais le son : poids et droits d'auteur. Le destinataire reçoit les régions et le nom du fichier, et choisit le sien.                                                                                                     |
| Sans IndexedDB        | Pas d'import audio : le stockage de secours est trop petit. L'appli le dit.                                                                                                                                                |

Les Réglages montreraient la place prise par les sons et la liste des fichiers, pour en retirer.

## 5 quinquies. Vidéo du téléphone : n'en garder que le son

**Codé, 2.52.0 : `js/mp4.js`, axiomes A37 et A38.** On choisit une vidéo de son téléphone, Inkline n'en garde que le son. Ensuite, c'est un fichier audio comme un autre : ralenti, boucles, passages, écran verrouillé.

### Formats

| Nom | Ce que c'est                                                                   | Poids indicatif, 5 min | Pour nous                                                                    |
| --- | ------------------------------------------------------------------------------ | ---------------------- | ---------------------------------------------------------------------------- |
| MP3 | Un format de son, le plus ancien et le plus répandu.                           | 7 Mo à 192 kbit/s      | Chrome ne sait pas en fabriquer (vérifié) : il faudrait un encodeur externe. |
| M4A | Une boîte, avec en général du son AAC. Même famille que les vidéos MP4 et MOV. | 7 Mo à 192 kbit/s      | Le son de la vidéo y passe **sans conversion**.                              |
| Ogg | Une boîte aussi, avec du son Vorbis ou Opus. Opus est le plus compact.         | 3,5 Mo à 96 kbit/s     | Chrome sait fabriquer de l'Opus, mais il faut tout reconvertir.              |

L'import d'un `.ogg` existant marche déjà.

### Mesuré sur PC

Prototype jetable, vidéo fabriquée de 5 min en 720p, 233 Mo, son AAC à 192 kbit/s :

- MP4 et MOV : **0,4 s**, 7,5 Mo lus sur 233, fichier de 7,4 Mo.
- Le son décodé est **identique au bit près** à celui de la vidéo.
- Chrome lit le résultat, avec la bonne durée et un saut exact à 200 s.
- La position GPS et les dates de la vidéo ne sont plus dans le fichier.

Mesuré ensuite dans Chrome, import complet : 0,5 s pour 233 Mo, 3,2 s pour une vidéo de 50 min et 2,3 Go. Comme pour tout M4A, la forme d'onde manque au-delà de 10 min.

Pas encore vérifié : une vraie vidéo de téléphone, Android ou iPhone, et le temps sur téléphone.

### Parcours

1. « + Relevé », ligne **Fichier audio ou vidéo**.
2. La vidéo est lue par morceaux, jamais chargée entière. Seul le son est copié.
3. La table s'ouvre. La ligne sous le titre montre le nom d'origine et le poids du son.

Refus, chacun avec sa phrase : pas de son, son dans un autre format que l'AAC, vidéo en morceaux (MP4 fragmenté) ou WebM, fichier abîmé, son de plus de 100 Mo, plus de place.

### Sécurité : le fichier est hostile par principe

Un MP4 est une suite de tableaux qui annoncent des tailles et des positions. Un fichier piégé ment sur ces nombres. J'ai attaqué le prototype, laissé exprès sans protection :

| Piège                                                    | Sans protection                         | Règle                                                                                   |
| -------------------------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------- |
| Des morceaux qui désignent tous la même zone             | **1,25 Mo devient 750 Mo**              | Les morceaux se suivent sans se chevaucher : le son n'est jamais plus gros que la vidéo |
| 4 milliards d'échantillons annoncés                      | **bloqué**, arrêté après 12 s           | Chaque nombre est comparé à la taille du fichier avant toute boucle                     |
| Table des matières annoncée à 4 Go, tableaux trop courts | erreur du langage, pas un message clair | Table de 32 Mo au plus, toute lecture reste dans sa boîte                               |
| Boîtes emboîtées sans fin, ou de taille nulle            | non essayé                              | Chemin fixe, sans récursion, nombre de boîtes borné                                     |

Et aussi :

- **Vie privée** : les boîtes gardées sont dans une liste fermée. Position, dates, modèle du téléphone, titres, image et sous-titres ne passent pas.
- **Aucune dépendance** : un module pur à nous, `js/mp4.js`. Pas d'encodeur externe, pas de WebAssembly, politique de la page inchangée.
- **Rien ne sort** : tout se fait sur le téléphone, hors ligne. Le son n'est ni dans les sauvegardes, ni dans les partages (A34).
- **Dernier contrôle** : le fichier fabriqué doit être lu par le navigateur avant d'être rangé, sinon tout est refusé.
- **Nom du fichier** : borné et affiché comme du texte, comme aujourd'hui.

## 6. Modèle de données

Un bloc `transcription` dans `note.blocks` (« Relevé » en français, « Transcription » en anglais) :

| Champ     | Type              | Règle                                                                                           |
| --------- | ----------------- | ----------------------------------------------------------------------------------------------- |
| `id`      | id                | Comme les autres blocs.                                                                         |
| `type`    | `'transcription'` |                                                                                                 |
| `src`     | optionnel         | `{ kind: 'youtube', vid }` ou `{ kind: 'audio', file, name, size }`. Absent : source à choisir. |
| `title`   | texte, optionnel  | Écrit par l'utilisateur. 200 caractères au plus.                                                |
| `rate`    | nombre, optionnel | De 0,25 à 2, par pas de 0,05. Absent : 1.                                                       |
| `regions` | liste             | Triée par début, puis par fin.                                                                  |
| `loopId`  | id, optionnel     | La région en boucle. Absent : pas de boucle.                                                    |
| `fold`    | optionnel         | Comme les autres blocs.                                                                         |

`vid` : 11 caractères parmi lettres, chiffres, `-` et `_`. `file` : empreinte du fichier, 32 caractères.

Une région :

| Champ    | Type                      | Règle                                                                        |
| -------- | ------------------------- | ---------------------------------------------------------------------------- |
| `id`     | id                        | Unique dans le bloc.                                                         |
| `a`, `b` | entiers, en millisecondes | `0 <= a`, et `b - a` d'au moins 500. Au plus 24 h.                           |
| `name`   | texte, optionnel          | Une ligne, 80 caractères au plus. Absent : « Région 3 », calculé.            |
| `text`   | texte, optionnel          | Commentaire. Limité pour les données des autres seulement, comme les textes. |

Choix derrière ce modèle :

- **Une source invalide ne fait jamais perdre les régions** : ce que tu as écrit vaut plus que le lien.
- **On garde l'identifiant, pas le lien.** Un lien collé contient souvent un code de suivi (`si=…`). L'adresse est reconstruite par l'appli, donc une note piégée ne peut pas ouvrir un autre site.
- **Millisecondes entières** : pas d'arrondi qui dérive, valider deux fois donne la même chose.
- **Régions qui se chevauchent : permises.** Un motif peut être dans un couplet.
- **Titre écrit à la main.** Le lecteur le donne, mais les règles limitent la conservation des données de l'API à 30 jours. Pour la même raison, la durée de la vidéo n'est pas enregistrée.
- Une région qui dépasse la fin de la vidéo est gardée. La lecture s'arrête à la fin réelle.

**Partage et sauvegardes** : le bloc voyage dans un `.inkline` et dans une sauvegarde, sans nouveau format. Celui qui reçoit la note accepte lui-même le contact avec YouTube. Le son d'un fichier n'y est jamais.

**Attention, version plus ancienne** : une Inkline d'avant cette fonction supprime un type de bloc qu'elle ne connaît pas. Un ami pas à jour recevra la note sans le relevé.

## 7. Hors ligne ou vidéo perdue

| Situation                                       | Ce qui se passe                                                                                                       |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Fichier audio absent (restauration, note reçue) | « Choisis le fichier _solo.mp3_ ». Le même est reconnu, un autre est accepté après confirmation. Les régions restent. |
| Vidéo hors ligne                                | Tout reste lisible et modifiable : titre, régions, commentaires. « Ouvrir la vidéo » dit qu'il faut une connexion.    |
| Vidéo supprimée, privée ou intégration refusée  | « Cette vidéo ne peut pas être lue ici », avec un lien **Ouvrir dans YouTube**. Rien n'est effacé.                    |
| Même morceau sous un autre lien                 | « Changer le lien » garde les régions. Un décalage global est une idée pour plus tard.                                |
| Le lecteur ne répond pas                        | Mode simple : commandes de YouTube seules, régions ouvertes à la seconde.                                             |

## 8. Comment font les autres

| Outil               | Vitesse                                        | Boucle                                                                                   | Régions                                                                            |
| ------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Transcribe! [7] [8] | 5 à 200 %, réglage libre et boutons tout prêts | Bouton A-B pendant l'écoute                                                              | Repères de section, de mesure et de temps, plus des boucles nommées et rappelables |
| Soundslice [9] [10] | Marche avec YouTube, dès 25 %                  | Glisser sur les notes. Il conseille un MP3 plutôt qu'une vidéo pour des boucles précises | Suit la partition                                                                  |
| Anytune [11]        | Curseur, et montée à chaque tour               | Boucles déplaçables, pause réglable entre deux tours                                     | Repères et boucles nommés                                                          |

D'après leurs sites, lus en partie par des résumés de recherche. Je n'ai pas essayé les logiciels, et les pages d'Anytune sont anciennes. À retenir : **Début et Fin en un appui pendant l'écoute**, des vitesses toutes prêtes, une liste nommée sous le lecteur. Plus tard, la vitesse qui monte à chaque tour.

## 9. Points de design à respecter

- Sur 390 px de large, un lecteur 16:9 fait environ 358 × 201 px : juste au-dessus du minimum. Sur un écran plus étroit, garder 200 px de haut.
- Il reste environ 640 px pour la note et la palette. C'est **le point difficile de la maquette**, surtout avec le clavier ouvert.
- Les feuilles du bas, dont le métronome, ne doivent jamais passer devant le lecteur : elles s'arrêtent dessous, ou bien la vidéo se ferme.
- Un seul lecteur à la fois. Écouter une portée met la vidéo en pause, et inversement.

## 10. Hors périmètre

- YouTube : télécharger la vidéo ou son son, lire en arrière-plan, masquer l'image, passer les publicités.
- Changer la hauteur sans la vitesse, égaliseur, séparation des instruments, forme d'onde, détection d'accords : tout cela demande le son, que YouTube ne donne pas.
- Listes de lecture, vidéos en direct, autres sites que YouTube. Enregistrer au micro.
- Caler le métronome ou la portée sur la vidéo.

Forme d'onde, hauteur et séparation deviendraient possibles **pour un fichier audio** seulement : idées pour plus tard, pas dans la première version.

## 11. Axiomes proposés

Même style que `AXIOMS.md`. Ils portent le préfixe **V** pour l'instant et recevront leur numéro en entrant dans `AXIOMS.md` avec l'écran.

**Déjà prouvés** par `tests/axioms/transcription.test.js`, sur la logique seule : V1, V2, V3, V4, V8 et V16, et la partie données de V5 et V6. J'ai cassé la logique exprès à six endroits : chaque fois, un test est tombé. Ils ont aussi trouvé un vrai défaut dans la saisie des commentaires, corrigé. Le reste attend l'écran, le stockage ou le lecteur.

### Données et liens

| Id  | Axiome                                                                                                                                                                                                                                          | Prouvé par                                 |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| V1  | Toute région a un début positif ou nul et une fin au moins 0,5 s plus tard. La liste est toujours triée, sans deux régions de même id. Créer, déplacer, ajuster ou importer garde cette règle.                                                  | aléatoire : suites d'actions au hasard     |
| V2  | Modifier une région ne change aucune autre région. Supprimer celle qui tourne en boucle arrête la boucle : `loopId` désigne toujours une région existante, ou est absent.                                                                       | aléatoire                                  |
| V3  | La vitesse enregistrée est entre 0,25 et 2, par pas de 0,05. À vitesse 1, le champ est absent.                                                                                                                                                  | aléatoire                                  |
| V4  | Un texte est reconnu comme lien seulement s'il désigne une vidéo YouTube (`watch`, `youtu.be`, `shorts`, `live`, `embed`). Toutes les formes d'une même vidéo donnent le même identifiant. Tout autre texte est refusé, sans erreur ni blocage. | liste de liens réels, et aléatoire         |
| V5  | L'adresse du lecteur est toujours `https://www.youtube-nocookie.com/embed/` suivie d'un identifiant valide, quelle que soit la note importée. Le lien collé n'est jamais enregistré.                                                            | aléatoire, avec des notes piégées          |
| V6  | Un relevé suit les règles de tous les blocs : validé deux fois, enregistré, exporté ou partagé, il est le même. Une source invalide est retirée, jamais les régions.                                                                            | aléatoire : extension de A1, A2, A3 et A22 |
| V7  | Les notes et sauvegardes d'avant la fonction se chargent à l'identique, sans champ ajouté.                                                                                                                                                      | fichiers : extension de A4                 |

### Lecture

| Id  | Axiome                                                                                                                                                                            | Prouvé par                                            |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| V8  | En boucle, la position demandée est toujours le début de la région, jamais ailleurs. Le retour est demandé une fois par tour, au plus 50 ms après la fin prévue, à toute vitesse. | aléatoire, avec un faux lecteur et une fausse horloge |
| V9  | La vitesse affichée est celle que le lecteur annonce, pas celle qu'on a demandée.                                                                                                 | aléatoire, faux lecteur                               |
| V10 | Un message du lecteur, quel qu'il soit, ne provoque pas d'erreur et ne change jamais la note. Un message d'une autre origine ou d'un autre cadre est ignoré.                      | aléatoire, e2e                                        |

### Vie privée et règles de YouTube

| Id  | Axiome                                                                                                                                                                                | Prouvé par                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| V11 | Aucune requête ne part vers un autre site avant l'accord de l'utilisateur, puis un appui sur « Ouvrir la vidéo ». Ouvrir, chercher, importer ou partager une note n'en envoie aucune. | e2e : toutes les requêtes sont surveillées          |
| V12 | L'adresse envoyée ne contient que l'identifiant, l'origine du site et des réglages du lecteur. Jamais un texte de la note.                                                            | aléatoire sur l'adresse, statique sur les commandes |
| V13 | Le lecteur ouvert fait au moins 200 × 200 px, tient dans la largeur, et rien ne passe devant lui.                                                                                     | e2e : tailles d'écran, chaque feuille ouverte       |
| V14 | Un seul lecteur existe. Il se met en pause dès que la page est cachée, et disparaît quand on quitte la note.                                                                          | e2e                                                 |
| V15 | Sans réseau ou avec une vidéo refusée, titre, régions et commentaires se lisent et se modifient, et rien n'est effacé.                                                                | e2e : YouTube bloqué, erreurs simulées              |

### Fichiers audio et recherche

| Id  | Axiome                                                                                                                                                | Prouvé par                                                |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| V16 | Un fichier audio reste stocké tant qu'une note l'utilise, et le ménage n'efface que des fichiers inutilisés.                                          | aléatoire                                                 |
| V17 | Le son ne quitte jamais le téléphone : ni dans un `.inkline`, ni dans une sauvegarde, ni sur le réseau.                                               | aléatoire sur les fichiers produits, e2e sur les requêtes |
| V18 | Un fichier audio rangé puis relu est le même, à l'octet près. Un import qui échoue (place, format, coupure) ne laisse ni bloc, ni morceau de fichier. | aléatoire, avec un stockage qui refuse au hasard          |
| V19 | Les deux sources obéissent aux mêmes commandes : la même suite d'actions donne les mêmes régions, la même boucle et la même vitesse.                  | aléatoire, faux lecteurs                                  |
| V20 | Une validation envoie une recherche, qui ne contient que les mots tapés et la clé. Rien ne part pendant la frappe.                                    | e2e : requêtes surveillées                                |
| V21 | La clé n'est jamais dans une sauvegarde, un partage ou le code.                                                                                       | aléatoire, statique                                       |
| V22 | Tout résultat de recherche, même piégé, est affiché comme du texte et donne un identifiant valide, ou est ignoré.                                     | aléatoire                                                 |

### Vidéo du téléphone (section 5 quinquies)

| Id  | Axiome                                                                                                                                                                                       | Prouvé par                                                           |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| V23 | Le son tiré d'une vidéo contient les mêmes données, dans le même ordre et avec les mêmes temps. Rien n'est converti.                                                                         | aléatoire, sur des MP4 fabriqués                                     |
| V24 | Le fichier gardé ne contient que du son et ce qu'il faut pour le lire : jamais l'image, la position, les dates ni le modèle du téléphone.                                                    | aléatoire : marques secrètes dans chaque autre boîte, puis cherchées |
| V25 | Tout fichier, même piégé, finit en son lisible ou en refus expliqué. Jamais d'erreur ni de blocage.                                                                                          | aléatoire : octets changés, fichiers coupés, tailles fausses         |
| V26 | Le temps et la mémoire restent en proportion de la taille réelle du fichier, pas de ce qu'il annonce. Le son gardé n'est jamais plus gros que la vidéo, à la petite table des matières près. | les pièges du tableau ci-dessus, avec temps limité                   |
| V27 | La vidéo n'est jamais rangée ni chargée entière. Un refus ne laisse rien et la note ne change pas (A33).                                                                                     | octets lus comptés, e2e                                              |
| V28 | La même vidéo donne toujours le même fichier, donc la même empreinte : choisie de nouveau après une restauration, elle est reconnue.                                                         | aléatoire                                                            |
| V29 | Un fichier audio est importé comme avant, à l'octet près.                                                                                                                                    | A33, inchangé                                                        |

Ils sont entrés dans `AXIOMS.md` en deux règles : A37 (V23, V24 et V28, fidèle et propre), A38 (V25, V26, V27 et V29, sûr).

Les tests e2e utilisent un **faux lecteur** servi par Playwright : la suite ne contacte jamais YouTube. Le vrai lecteur est donc à ajouter à « Not covered », avec le trou de la boucle et les publicités, et à essayer à la main avant chaque version qui y touche.

### Axiomes actuels touchés

| Axiome                  | Effet                                                                                                                                                                                                                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **A18, à changer**      | Il dit « no other origin ». Nouvelle règle : deux autres origines, chacune à un seul endroit et dans un seul module : `https://www.youtube-nocookie.com` dans `frame-src`, `https://www.googleapis.com` dans `connect-src`. Les liens à suivre (YouTube, conditions, règles de Google) entrent dans la liste du test. `script-src 'self'` reste. |
| A1, A2, A3, A4, A22     | Même énoncé, le générateur aléatoire apprend le relevé. **A3 est à préciser** : une sauvegarde contient tout le carnet, sauf le son des fichiers audio.                                                                                                                                                                                          |
| A5                      | Même énoncé. Le lien, le nom du fichier et les commentaires voyagent avec la note partagée.                                                                                                                                                                                                                                                      |
| A17, A19, A20, A21, A28 | Même énoncé, ils vérifient les nouveaux modules d'eux-mêmes. Logique pure et lecteur sont dans deux modules séparés.                                                                                                                                                                                                                             |

À corriger aussi dans le `README.md`, partie sécurité : « no third-party origin is contacted » ne serait plus vrai.

## 12. Choix

### Validés le 28 décembre 2026

1. Inkline peut contacter YouTube, après accord et un appui.
2. Lecteur piloté par messages, sans script tiers, avec le mode simple en secours.
3. Un bloc dans une note, nommé **Relevé**, lecteur fixé en haut.
4. Vitesses : boutons 50, 60, 70, 80, 90 et 100 %, réglage fin par 5 %, de 25 à 200 %.
5. Une vitesse par relevé, pas par région.
6. Un trou d'environ 0,1 s par tour est accepté pour YouTube.

7. Recherche YouTube avec ta clé Google, saisie dans les Réglages. Sans clé, le champ ouvre YouTube et on revient avec le lien.
8. Les sons ne sont pas dans la sauvegarde au début. Inkline redemande le fichier après une restauration.
9. Un fichier fait 100 Mo au plus, avec un avertissement si la place manque.
10. Un fichier audio continue écran verrouillé, comme le métronome. Une vidéo YouTube, jamais.

11. Interface A, « table de montage » : un écran ouvert depuis le bloc de la note, avec une frise sous un trait fixe. Images : `design/mockups/releve/README.md`.

### Validés le 28 décembre 2026 : vidéo du téléphone

1. **M4A, son copié sans conversion** , plutôt que MP3 ou Ogg.
2. MP4 et MOV d'abord. WebM plus tard, si le besoin existe.
3. La vidéo est oubliée après l'import : pas d'image dans la table.
4. Pas de bouton « alléger » au début. Convertir en Opus diviserait le poids par deux environ, avec une perte. À revoir si la place manque.

## 13. Phases suivantes

Chacune attend ton « go ».

1. **Fait** : logique pure et ses axiomes (données, liens, régions, vitesse, boucle, ménage des fichiers).
2. **Fait** : page d'essai sur téléphone, https://noircis.github.io/Inkline/design/essai-releve.html.
3. **Fait** : maquettes, interface A (montage) choisie.
4. **Fait, 2.48.0** : lot 1, fichier audio, stockage, bloc, table de montage, écriture sous le lecteur. Aucun site extérieur. Ses axiomes sont dans `AXIOMS.md` (A29 à A34).
   Essayé sur téléphone : mp3 concluant. **Révision codée, 2.49.0** : la table (forme d'onde, un seul bouton pour marquer, suppression à l'écart, vitesse en une ligne) : `design/mockups/releve-2/`.
5. **Codé, 2.50.0** : lot 2, accord, lecteur YouTube, lien collé (axiome A35). Essayé sur PC avec une vraie vidéo : trou de 0,12 s par tour à 100 %, 0,17 s à 55 %. Reste à essayer sur téléphone.
6. **Codé, 2.51.0** : lot 3, recherche avec la clé, dans la feuille « Nouveau relevé ». Pas encore essayé avec une vraie clé.
7. **Codé, 2.52.0** : lot 4, le son d'une vidéo du téléphone (section 5 quinquies). Reste à essayer avec une vraie vidéo de téléphone.
8. **Plus tard** : partager depuis l'appli YouTube vers Inkline, vitesse qui monte à chaque tour, relevé dans un programme de travail, sauvegarde avec les sons.

## Sources

1. YouTube, référence de l'API du lecteur (mise à jour le 3 décembre 2026) : https://developers.google.com/youtube/iframe_api_reference
2. YouTube, paramètres du lecteur (3 décembre 2026) : https://developers.google.com/youtube/player_parameters
3. YouTube, fonctionnement minimum requis (3 décembre 2026) : https://developers.google.com/youtube/terms/required-minimum-functionality
4. YouTube, règles pour les développeurs, parties III.A, III.E et III.I (6 novembre 2026) : https://developers.google.com/youtube/terms/developer-policies
5. YouTube, conditions d'utilisation, version France en anglais (9 janvier 2026) : https://www.youtube.com/static?template=terms&hl=en&gl=FR
6. Aide YouTube, intégrer une vidéo : https://support.google.com/youtube/answer/171780?hl=en
7. Transcribe!, présentation : https://www.seventhstring.com/xscribe/overview.html
8. Transcribe!, aide et questions fréquentes : https://www.seventhstring.com/xscribe/faq3.html
9. Soundslice, 25 % avec YouTube : https://www.soundslice.com/blog/67/youtube-now-supports-25-percent-speed/
10. Soundslice, boucles vidéo : https://www.soundslice.com/blog/321/tighter-video-looping/
11. Anytune, boucles : https://develop.anytune.us/ios-user-guide/ios-looping/
12. YouTube, quotas de l'API : https://developers.google.com/youtube/v3/determine_quota_cost
13. Aide YouTube, publicités sur les vidéos intégrées : https://support.google.com/youtube/answer/132596?hl=en
14. Aide YouTube, Player for Education : https://support.google.com/youtube/answer/18481571?hl=en
15. Aide YouTube, avantages de Premium : https://support.google.com/youtube/answer/6308116?hl=en
16. MDN, quotas de stockage : https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
