# Journal des versions

## v1.0.0-rc.2 — 18 décembre 2026

### Ajouté
- **Base `quiz-party-database` v1.2.0** dans `data/questions/` : mêmes 10 000 questions (identifiants et textes inchangés), **103 catégories**, **catégories multiples** (1 725 questions dans deux ou trois catégories) et **16 collections**. Échantillon du banc inchangé (mêmes 400 questions, même ordre).
- **Catégories multiples** (`js/questions/categories.js`) : `categoriesOf()` renvoie la catégorie principale puis les secondaires du champ `secondaires`. Règle de tirage : une question est exclue seulement si **toutes** ses catégories sont désactivées (ou si son thème entier l'est). Les questions des paquets privés ne sont jamais exclues par une catégorie.
- **Soirée à thème** : choix d'une collection sur l'écran 🎯 Catégories, noté `col:<id>` dans `themesOff`. Il passe donc, comme les catégories, dans l'événement de création de la partie, les sauvegardes, la revanche et tous les tirages (vote, Quiz général, Duel, Fauteuil, départages, Sprint). Les préréglages, « Inverser » et « Tout réactiver » gardent la collection choisie. Le résumé (accueil, Personnaliser) affiche la collection.
- Écran 🎯 Catégories : rubriques de thème **repliables** (ouverture mémorisée pendant la visite), stock affiché par catégorie en comptant les secondaires et la collection choisie, note sur les catégories multiples.
- Tests : 2 tests unitaires (catégories multiples, collections, fichier de la v1.1.0 encore lu) ; parcours `tests/e2e/e2e_categories.py` (écran à 320 px, Apéro express avec la collection Animaux, Apéro avec une seule catégorie qui reçoit des questions d'un autre thème).

### Corrigé
- Boutons « Toutes / Aucune » de l'écran 🎯 Catégories : le nom lu par les lecteurs d'écran contient maintenant le texte affiché (« Aucune catégorie en Films (tout désactiver) »). axe-core signalait 8 violations `label-content-name-mismatch` ; il n'en signale plus, en thème sombre comme en thème clair.
- Parcours `tests/e2e/e2e_options.py` : il cherchait encore les boutons « Thèmes autorisés », remplacés par l'écran 🎯 Catégories depuis la v1.0.0-rc.1, et échouait. Il règle désormais le Sport seul depuis cet écran.

### Modifié
- Service connecté : adresse `https://quiz-party-live.lolo-quizz.workers.dev` inscrite dans `js/config.js` (`LIVE.url`), pour que Tous en scène et le banc sur téléphones fonctionnent sans réglage.
- Un fichier `categories.json` de la v1.1.0 reste lu (catégorie principale seule, sans collection).
- Les préférences de catégories enregistrées avec les identifiants de la v1.1.0 (par exemple `cat:cg-litterature`) n'ont plus d'effet.

## v1.0.0-rc.1 — 17 décembre 2026

Version présentée entre collègues avant la recette sur appareils réels.

### Ajouté
- **Banque `quiz-party-database` v1.1.0 : 10 000 entrées** (9 150 QCM, 850 Vrai/Faux), contre 7 508 avec la v1.0.1. Les identifiants et contenus des 7 508 entrées précédentes sont inchangés : sauvegardes, « déjà vu » et questions contestées restent valables.
- **Choix des catégories** (`js/ui/screens/categories.js`, `data/questions/categories.json`) : 46 catégories fines regroupées par thème, accessibles depuis l'accueil (🎯 Catégories) et depuis « Personnaliser » ; préréglages *Tout le jeu*, *Soirée grand public*, *Culture pop*, *Savoirs et patrimoine* ; Toutes / Aucune par thème, inversion, « Tout réactiver » ; alerte sous 120 QCM. Les catégories exclues sont enregistrées dans `themesOff` (`cat:<id>`) et respectées par tous les tirages (vote, Quiz général, Duel, Fauteuil, départages, Sprint). Nouvelle catégorie « Langue, presse et médias » 📰.
- **Mode développeur** (`?dev` ou lien en pied d'accueil) et **banc de validation** (`js/dev/banc.js`, `js/dev/binom.js`, `js/ui/screens/dev.js`) :
  - échantillon de 400 questions tiré par la base (stratifié thème × niveau × type, allocation de Hamilton, tirage systématique, graine `quiz-party-1.1.0-validation`) ;
  - 2 joueurs ou plus, au clavier ou à la souris du PC (une rangée AZERTY par joueur), ou sur téléphone par QR code (`?banc=CODE`, salon « banc » du service connecté) ;
  - révélation, verdict Valider / À corriger / Rejeter, motifs à cocher, commentaire ;
  - sauvegarde automatique (IndexedDB) après chaque verdict, reprise, liste et statistiques, export JSON et CSV, import d'une session ;
  - règle de décision : acceptation si 12 défauts critiques au plus sur 400 (borne de Clopper-Pearson unilatérale à 95 % ≤ 4,82 %), rejet anticipé au 13e.
- **Service connecté 0.4.0** : salon « banc » (`js/live/banc-engine.js`) à côté de Tous en scène, tests `service-live/test/banc.test.mjs`.
- Le fichier de test autonome embarque `categories.json` et l'échantillon.
- Tests : `tests/unit/categories.test.js` (classification, préréglages, tirages filtrés, loi binomiale et sessions du banc).

### Corrigé
- Fichier de test autonome : l’écran 🎯 Catégories ne s’ouvrait pas (« Oups… »). `tools/build-standalone.mjs` gère désormais les imports circulaires (`setup.js` ↔ `categories.js`) en déclarant les fonctions exportées en tête de module, comme les modules ES.

### Modifié
- Dans « Personnaliser », le résumé des réglages indique le nombre de catégories actives, et la rubrique « Catégories » remplace la liste des thèmes autorisés quand la classification est disponible.

## v0.9.0 — 15 décembre 2026

### Ajouté
- **Thème clair « Plateau de jour »** : Réglages → Confort → Apparence (Auto, qui suit le téléphone ; Sombre ; Clair). Jetons dédiés, couleur de barre du navigateur adaptée, contour des emblèmes d'équipe en clair.
- **Taille du texte** : A (100 %), A+ (115 %), A++ (130 %).
- **Écran « La soirée »** (accueil et podium) : nombre de parties et de questions, parties par mode, palmarès (victoires / parties), plus longue série de victoires, record par mode, thèmes les plus joués (`js/core/stats.js`). Chaque fin de partie enregistre désormais les noms, scores et thèmes ; les parties plus anciennes comptent dans les totaux et les victoires.
- **Audit d'accessibilité automatisé** `tests/e2e/e2e_a11y.py` (axe-core 4.14, WCAG 2.1 A et AA) : 21 écrans en thème sombre et 21 en thème clair, à 320 px ; cibles tactiles ; texte à 130 % sans défilement horizontal sur 8 écrans.
- Tests : 2 tests des statistiques. 102 tests automatiques au total.

### Corrigé (audit)
- Boutons de réponse : le nom lu par les lecteurs d'écran contient désormais le texte affiché (« Réponse 1 : … » en texte masqué, emoji des doigts en décor CSS).
- Boutons de taille du texte : nom accessible cohérent avec « A+ », « A++ ».
- En-têtes repliables (« Personnaliser », « Options », « Format CSV ») et liens des Crédits : 48 px de haut au moins ; cases à cocher qui ne rétrécissent plus.
- Retour de l'écran des cartes : « Personnaliser » reste ouvert.

## v0.8.0 — 15 décembre 2026

### Ajouté
- **Réglages par mode** dans « Personnaliser » (`js/core/options.js`), valeurs des règles marquées ★ :
  - longueur : Apéro et Prise de risque 12 / 20 / 30 / 40 questions ; Grand Pari 4 / 7 / 10 par manche ; Contre-la-montre 1 / 2 / 3 manches ; Duel et Fauteuil 3 / 4 / 6 par manche ;
  - durée des séries du Contre-la-montre : 30 / 45 / 60 s ;
  - barèmes : Prise de risque 1·2·4, 1·3·5 ou 1·2·3 ; manches du Grand Pari 1·2·3, 1·1·1 ou 1·2·4 ; Duel et Fauteuil 1·3·5 ou 1·2·4 ;
  - **thèmes autorisés** : un thème exclu disparaît de tous les tirages (vote, Quiz général, thèmes du Duel, départages, Sprint) ; au moins un thème reste autorisé ;
  - résumé des réglages modifiés à côté de « Personnaliser » ; choix mémorisés par mode ; la revanche reprend les réglages de la partie ;
  - les écrans (aides, bouton « Accordé », explications avant la partie, barre du Grand Pari) affichent le barème choisi.
- **Cartes à imprimer** du Grand Pari (`js/ui/screens/cards.js`, `css/print.css`) : planche A4 de 8 cartes par unité (1 à 4, VRAI, FAUX, PASSE, nom), planche jokers et mises en option ; accessibles depuis « Personnaliser » et l'écran d'explication.
- Tests : 5 tests des réglages (défauts, longueurs, barèmes, anciennes parties) ; parcours `tests/e2e/e2e_options.py` (Prise de risque 12 questions, barème 1·3·5, Sport seul, revanche, mémorisation ; cartes en PDF : 3 et 6 pages). 100 tests automatiques au total.

### Modifié
- Les réglages sont enregistrés dans l'événement de création de la partie : une partie sauvegardée avant la v0.8.0 se reprend avec les valeurs d'origine.
- L'interrupteur « Partie express » est remplacé par le choix de la longueur (il reste pour Tous en scène) ; « Apéro express » de l'accueil choisit 12 questions. Les parcours Playwright ont été adaptés.

## v0.7.0 — 15 décembre 2026

### Ajouté
- **Éditeur « Mes questions »** (accueil et Réglages) :
  - paquets privés sur le téléphone : créer, renommer, supprimer, chercher une question ;
  - écrire, modifier et supprimer des **QCM** (bonne réponse + 3 mauvaises, mélangées à l'affichage) et des **Vrai/Faux**, avec thème, niveau, explication, sous-thème, réponses acceptées à l'oral et réponse libre autorisée ou non ;
  - messages d'erreur en clair, avertissement si un énoncé identique existe déjà dans la banque, bouton « Ajouter et écrire la suivante » ;
  - **thèmes perso** (« Notre bande »…) avec leur libellé, **proposés au vote** comme les autres dès qu'ils ont assez de questions pour une manche ; le nombre de questions et l'état « proposé au vote » s'affichent.
- **Import et export CSV** (`js/questions/csv.js`) au format du `questions.csv` de la base (« ; », BOM, bonne réponse en clair puis 3 leurres, `VRAI`/`FAUX`, variantes séparées par « | ») + colonnes facultatives `type_reponse` et `oral_ok`. Lecture tolérante (séparateur « , » ou tabulation, en-têtes accentués, thèmes par libellé, niveaux en mots, identifiants créés) ; chaque ligne refusée est signalée avec son numéro. Le fichier `questions.csv` complet de la base (4 416 lignes) se relit sans erreur, et l'aller-retour export → import est identique.
- Import d'un fichier **CSV ou JSON** depuis l'éditeur ou les Réglages ; réimporter un paquet déjà présent le **remplace** après confirmation (ses propres identifiants ne sont plus signalés comme doublons). Export **JSON** d'un paquet. Modèle CSV téléchargeable.
- Tests : 6 tests CSV (lecture, format de la base, saisie « maison », erreurs par ligne, aller-retour, thème perso au vote) ; parcours navigateur `tests/e2e/e2e_editor.py`. 95 tests automatiques au total.

### Modifié
- La banque affiche le libellé des thèmes perso (déclaré par `paquet.themes`) au lieu de leur identifiant.
- Réglages : l'ancien bouton « Importer un paquet (JSON) » est remplacé par l'accès à Mes questions et par un import CSV ou JSON.
- Les zones de texte utilisent la police du jeu.

## v0.6.1 — 15 décembre 2026

### Modifié
- **Banque de questions : base `quiz-party-database` v1.0.0-rc.3** (paquets de recette, empreintes SHA-256 vérifiées) : **3 741 QCM et 675 Vrai/Faux** (contre 3 220 et 628), validée par le jeu : 4 416 questions, 0 erreur.
  - Nouveau lot original `quiz-party/` (521 QCM, 47 V/F, CC BY-SA 4.0) : Disney et Pixar, James Bond, comédies françaises, séries, rap et variété, jeux de société, expressions, marques, vie quotidienne…
  - Toutes les cellules thème × niveau dépassent 60 QCM ; niveau 1 : 591 QCM (contre 390) ; 142 V/F de niveau 1 (contre 109).
  - 123 sous-thèmes, dont 69 d'au moins 12 QCM (Duel) et 28 d'au moins 24 (manche 2 du Fauteuil à 4 prétendants).
  - `typeReponse` sur tous les QCM ; variantes orales enrichies (nom de famille seul, etc.).
  - Continuité : les 3 848 identifiants de la rc.2 sont conservés, aucune bonne réponse modifiée (31 énoncés reformulés). Les sauvegardes, l'historique « déjà vu » et les questions contestées restent valables.
- Aucune modification du code du jeu en dehors du numéro de version.

## v0.6.0 — 15 décembre 2026

### Ajouté
- **Le Fauteuil classique** (D18, validée le 15/12), dès 3 joueurs ou équipes, sur un seul téléphone, en individuel et en équipes :
  - **qualifications** en deux manches (Quiz général, puis thème précis tiré au sort, même niveau question par question pour tous), Duo 1 / Carré 3 / Cash 5 ; 6 questions par prétendant et par manche jusqu'à 4 prétendants, 3 de 5 à 8, 2 au-delà (express : 3, puis 2) ;
  - sans champion : les **deux meilleurs** vont en finale, le premier choisit les thèmes (égalité entre eux : chifoumi) ;
  - avec un champion : il ne joue pas les qualifications, **lit les questions et valide les Cash** ; le meilleur prétendant devient challenger ; le champion choisit les thèmes et **garde le Fauteuil en cas d'égalité** ;
  - **barrage en Cash** pour une place en finale (ceux qui trouvent passent, trop nombreux : eux seuls rejouent ; tirage au sort reproductible après 10 séries ou faute de questions) ;
  - **finale du Duel** (3 parties, choix des thèmes, mort subite sans champion) ;
  - **règne** : le vainqueur s'assoit dans le Fauteuil ; nombre de défenses réussies affiché ; bouton « Partie suivante (défense du Fauteuil) » ; changer de joueurs ou d'équipes, ou « Libérer le Fauteuil », le libère ; champion conservé dans la sauvegarde de la soirée ;
  - les finales du Fauteuil rejoignent l'historique des thèmes (marquées 👑).
- Tests : 7 tests du Fauteuil (nombre de questions, qualification et barrage, champion qui garde ou perd le Fauteuil, trop de gagnants au barrage, chifoumi, tirage au sort, réservation pour 5 joueurs) et 1 test du Sprint à 15 ; parcours navigateur `tests/e2e/e2e_fauteuil.py`. 89 tests automatiques au total.

### Modifié
- **Sprint Vrai/Faux du Grand Pari : 15 affirmations au plus** (D19 du 15/12, 10 auparavant). Les parties sauvegardées avec un Sprint de 10 se reprennent sans changement.
- Moteur du Duel généralisé à plus de deux unités (`js/core/duel.js`) : le Duel se comporte exactement comme avant (mêmes tests). `reserveDuel` réserve pour 2 à 12 joueurs.
- Le Duel : les trois interprétations sont confirmées (D14) ; la mention « à confirmer » est retirée des règles.
- Règles (`docs/REGLES_DU_JEU.md` 2.5) : §6.4 Sprint à 15, §8.4 confirmé, §9 Fauteuil classique réécrit ; décisions D14, D18, D19 et convention « D11 (jeu) / D11 (base) » dans le cahier des charges.

## v0.5.1 — 15 décembre 2026

### Modifié
- **Banque de questions : base `quiz-party-database` v1.0.0-rc.2** (paquets de recette) : **3 220 QCM et 628 Vrai/Faux** (contre 790 et 125), 8 sources (Insee, Met, Nobel, OpenQuizzDB, Qulture, UNESCO patrimoine immatériel et mondial, Wikipédia), 103 sous-thèmes dont 33 d'au moins 12 questions pour le Duel. Validée par le jeu : 3 848 questions, 0 erreur. Relecture humaine toujours en attente côté base. Licences par paquet : `data/questions/CREDITS.md`.
- Les parcours Playwright sont désormais livrés dans `tests/e2e/`.

## v0.5.0 — 15 décembre 2026

### Ajouté
- **Le Duel** (D14 du 15/12), face-à-face à 2 joueurs ou 2 équipes, sur un seul téléphone :
  - à chaque question, après lecture : **Duo** (2 propositions) 1 pt, **Carré** (4) 3 pts, **Cash** (réponse libre validée par l'adversaire) 5 pts ;
  - manche 1 en Quiz général, manche 2 sur un **thème précis tiré au sort** (sous-thème), même niveau question par question ; 6 questions chacun (3 en express) ;
  - le vainqueur des manches 1 et 2 devient **maître des thèmes** ; égalité de manches : **chifoumi** ;
  - **finale en 3 parties** : 4 thèmes proposés à chaque partie, le maître impose le thème de l'adversaire puis prend le sien (parties 1 et 2), puis chacun choisit le sien (partie 3) ; les thèmes non choisis sont retirés ;
  - victoire au total de la finale ; égalité : **mort subite en Cash** ;
  - **historique des duels** (accueil et podium) : thèmes joués, scores, vainqueurs ; les thèmes les moins joués sont proposés en premier ; inclus dans la sauvegarde manuelle.
- Moteur `js/core/duel.js`, thèmes précis `js/questions/duelThemes.js`, écrans `js/ui/screens/duel.js` ; les écrans de question de Prise de risque sont réutilisés.
- Tests : 5 tests du Duel (barème, choix des thèmes et retraits, chifoumi, mort subite, thèmes proposés et repli) ; parcours navigateur 2 joueurs (320 px, express) et 2 équipes (390 px), avec rechargement en pleine finale. 81 tests automatiques au total.

### Modifié
- Validation orale : le bouton « Accordé » affiche les points du mode (+4 en Prise de risque, +5 en Duel).
- Règles §8 (Le Duel) et §9 (proposition du **Fauteuil classique**, D18, à valider) ; « La Corde » est abandonnée.

## v0.4.0 — 15 décembre 2026

### Ajouté
- **Contre-la-montre** (relais), téléphone partagé, en individuel et en équipes :
  - 3 manches votées (1 en express) ; à chaque manche, une série par unité : **45 s, 10 questions au plus**, question suivante dès la réponse, « Passer » possible ;
  - **correction en fin de série** (question, bonne réponse, réponse donnée, bouton Contester), 1 point par bonne réponse ;
  - même thème et même suite de niveaux pour toutes les unités ; ordre de passage qui tourne d'une manche à l'autre ;
  - en équipes, **relais** : l'écran indique le coéquipier qui doit répondre ;
  - **pause (D6)** : chrono figé, question affichée comptée comme passée, écran « Série en pause » ; après un rechargement brutal, reprise avec le temps sauvegardé chaque seconde ;
  - égalité en tête : **mini-relais de 20 s** (5 questions), trois au plus, puis victoire partagée ;
  - seules les questions affichées sont marquées comme vues.
- Moteur `js/core/relais.js` (journal d'événements, branché sur la façade `js/core/game.js`) ; écrans `js/ui/screens/relais.js`.
- Tests : 5 tests du moteur (séries, rotation, refus des doubles appuis, pause D6, départages, partie express) ; parcours navigateur à 390 px (4 binômes, pause, rechargement, série jusqu'au gong) et 320 px (3 joueurs, égalité à 0 et départage). 76 tests automatiques au total.

### Modifié
- Règles §7 détaillées (déroulé, pause, départage, questions consommées).
- Écran « Quel jeu ? » : carte Contre-la-montre ; « Partie express » vaut 1 manche pour ce mode.

## v0.3.0 — 14 décembre 2026

### Ajouté
- **Tous en scène**, un smartphone par unité (2 à 12 pupitres), sans écran partagé (D16), en individuel et en équipes :
  - salon à code de 4 lettres et **QR code** (le lien transmet l'adresse du service), choix du pupitre, l'hôte lance la partie ;
  - **vote du thème sur les téléphones** (une voix par pupitre, modifiable, tirage au sort en cas d'égalité, clôture à 30 s) ;
  - écran **« Joker ? »** de 10 s avant chaque question avec l'indice (thème, sous-thème, niveau, type de réponse), choix secret, fermeture anticipée quand tous ont choisi ; **2 jokers de chaque type** (D15) : Réduction (2 propositions dont la bonne), Double, Blocage (premier annoncé, les suivants rendus), Vol (rien si la cible ne gagne rien) ;
  - manche 1 à 1 point (15 s) ; manche 2 à 2 points + **bonus de rapidité +3/+2/+1** selon l'ordre de réception, ex æquo sous 100 ms (D13) ;
  - **Les Loges** avant la question 12 : unités + 3 loges, la dernière au classement choisit en premier, une loge « Rappel » à deux jokers ;
  - manche 3 au **buzzer** : TOP après 1 s, faux départ = 1 s de pénalité, 5 s pour répondre, 3 points, proposition fausse barrée, main passée une seule fois, buzzer rouvert 5 s si personne d'autre n'avait buzzé, buzz simultanés (< 100 ms) = question à tous pour 1 point ;
  - départage au buzzer entre les ex æquo (3 questions, puis victoire partagée) ; podium ; victoire enregistrée dans la soirée du téléphone hôte ;
  - **coupures** : un pupitre absent marque 0 sans bloquer la partie et retrouve son siège ; si l'hôte décroche, pause pour tous, nouvel hôte élu, reprise du chrono où il s'était arrêté ; « Revenir au salon » sur l'accueil ; écran maintenu allumé (Screen Wake Lock) ;
  - Réglages → Tous en scène : adresse du service et test de connexion.
- **Service connecté** `service-live/` (Cloudflare Workers + Durable Objects SQLite, offre gratuite, D7) : serveur faisant foi, horodatage à la réception, alarmes pour les chronos, WebSocket en hibernation, salon effacé 6 h après la dernière action, guide de déploiement.
- Moteur pur `js/live/scene-engine.js`, partagé tel quel par le service et les tests (horloge injectée).
- Tests : 14 tests du moteur (jokers et leurs interactions, rapidité, Loges, buzzer, faux départ, simultanés, réouverture, pause de l'hôte, départages), test d'intégration WebSocket du service, parcours à 3 navigateurs. 71 tests automatiques au total.

### Modifié
- `index.html` : la directive `connect-src` autorise `*.workers.dev` (et `localhost` pour les essais).
- Accueil : bouton « Rejoindre un salon » ; écran Crédits : générateur de QR code (MIT).

### Non livré
- Vote sur smartphones pour les modes à un seul téléphone (Apéro, Prise de risque, Grand Pari) : reporté.
- Restent du lot v0.2.0 : cartes imprimables, banque de 800 QCM et 200 Vrai/Faux.

## v0.2.0 — 14 décembre 2026

### Ajouté
- **Le Grand Pari**, mode à questions communes sur un seul téléphone, en individuel et en équipes :
  - 30 questions en 3 manches votées (1, 2 puis 3 points + mise) ; partie express 4/4/4 ;
  - lecteur tournant parmi toutes les personnes, porte-parole tournant ; réflexion de 15 s ou temps libre, signal « MONTREZ ! » (visuel, son et vibration facultatifs) ;
  - grille de saisie des doigts montrés, **maintien d'une seconde pour révéler** (confirmation au clavier) ;
  - jokers **Écho, Double, Bouclier, Vol**, annoncés après la lecture dans un ordre qui tourne (D1) ; main de départ Écho + Double ;
  - **mises** en manche 3 (0 à 2, plafonnées au score) ;
  - **Sprint Vrai/Faux** après la 1re question de la manche 3 : 10 affirmations au plus, palier 3 = joker surprise, palier 5 = joker au choix + **Mise royale** (mises jusqu'à 3) ;
  - correction d'une saisie après révélation jusqu'à la question suivante, affichée à toute la table (D2) ;
  - départage commun aux ex æquo (3 questions au plus, puis victoire partagée), lecteur conseillé hors des unités à égalité ;
  - détail des effets à chaque correction (joker, mise, vol subi), classement en fin de manche.
- Moteur `js/core/common.js` (journal d'événements) et façade `js/core/game.js` ; écrans `js/ui/screens/gp.js` et `shared.js`.
- Tests : la **partie commentée des règles (§6.6) est rejouée à l'identique** (8/7/7/5 → 21/23/20/17 → 38/36/35/33 → 35/40/40/33, Verts au départage) ; jokers, Écho sans chaîne, mises, correction D2, Sprint ; 200 parties aléatoires. 57 tests au total.

### Non livré dans cette version (prévu au plan v0.2.0)
- Cartes de réponse imprimables.
- Banque cible de 800 QCM et 200 Vrai/Faux : la base v0.0.2 en fournit 790 et 125.

## v0.1.1 — 14 décembre 2026

### Ajouté
- `tools/build-standalone.mjs` : construit une **version de test en un seul fichier HTML** (`quiz-party-v0.1.1-autonome.html`), ouvrable par double-clic sur un PC sans Python ni serveur, et sans réseau. Le fichier intègre le code, les styles, les polices et les 915 questions.
- L'accueil affiche « fichier de test » dans cette version.

### Modifié
- `js/app.js` : la banque peut être lue depuis le fichier lui-même (version autonome) ; aucun changement pour la version publiée.

## v0.1.0 — 14 décembre 2026

### Ajouté
- Modes **Apéro** et **Prise de risque**, en individuel (2 à 12) et en équipes (2 à 6 × 1 à 6).
- Partie standard de **30 questions** en **3 manches** ; le nombre de tours est arrondi pour que chaque unité ait autant de questions (28 pour 4 unités, 32 pour 8, 24 pour 12) ; option « Partie express » (12 questions).
- **Vote du thème** avant chaque manche : 4 thèmes proposés dont Quiz général, une voix par personne, main levée ou urne secrète, roue de tirage au sort en cas d'égalité (résultat reproductible après rechargement).
- **Difficulté** : Facile, Moyen, Difficile, Mélangé (même niveau pour toutes les unités d'un tour).
- Liste de personnes de la soirée, noms par défaut, doublons signalés, équipes mélangées et équilibrées, échanges, renommage, porte-parole tournant.
- Moteur à **journal d'événements** : refus des doubles appuis, relecture identique après rechargement, aucun double crédit.
- Départage ordinaire (questions distinctes, 3 séries, puis victoire partagée), podium avec ex æquo, victoires par composition.
- Prise de risque : aides 1 / 2 / 4, réponse orale validée par le joueur suivant, rectification avant la question suivante.
- Chrono facultatif (20 ou 30 s), pause automatique quand la page devient invisible.
- Sauvegarde IndexedDB (repli localStorage puis mémoire avec avertissement), export et import de sauvegarde, « Effacer la soirée » (garde les paquets privés) et « Tout effacer ».
- Import de paquets privés JSON avec rapport de validation ; bouton « Contester » qui retire une question de ce téléphone.
- PWA (manifeste, service worker, hors ligne), identité « Plateau de nuit », sons synthétisés (coupés par défaut), réduction des animations.
- Outils : `tools/import/import.mjs` (bases existantes), `tools/validate-questions.mjs`.
- 47 tests automatiques, dont 300 parties aléatoires de contrôle.

### Banque de questions
- Intégration des paquets « recette » de la base **quiz-party-database v0.0.2** (produite séparément) : 790 QCM et 125 Vrai/Faux, sources Insee COG (Etalab 2.0), Nobel Prize Outreach (CC0), OpenQuizzDB (CC BY-SA 4.0), Qulture (CC BY 4.0). Crédits complets dans `data/questions/CREDITS.md`.
- **Statut éditorial : relecture humaine en attente** (indiqué par la base elle-même). Les Vrai/Faux sont chargés mais ne servent qu'à partir du Grand Pari (v0.2.0).

### Limites connues
- Seuls Histoire et géographie, Culture générale et Sciences et nature ont assez de questions pour être proposés au vote ; Films, Séries TV, Musique, Sport et Insolite (9 à 10 QCM chacun) ne le sont pas encore. Quiz général est toujours disponible.
- Peu de questions de niveau 1 (72) : la difficulté « Facile » ne permet pas une partie de 30 questions à 8 joueurs (le jeu le signale et propose une alternative).
- Pas encore testé sur iPhone ni Android réels (voir `tests/RECETTE.md`).
