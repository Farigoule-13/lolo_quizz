# Recette manuelle — Quiz Party v0.9.0

Cochez chaque ligne et notez l'appareil réel utilisé (modèle, système, navigateur). Distinguez toujours *simulation* et *appareil réel*.

## Appareils

| Appareil | Système | Navigateur | Testé par | Date |
|---|---|---|---|---|
| iPhone … | iOS … | Safari | | |
| iPhone … (app installée) | iOS … | écran d'accueil | | |
| Android … | Android … | Chrome | | |
| Android … (app installée) | | | | |

## Parcours

- [ ] Accueil → Nouvelle soirée → 8 personnes, 4 équipes, 8 prénoms → première question en moins de 60 s (chronométré)
- [ ] Doublon de prénom signalé (« Léa » / « léa »)
- [ ] Mélanger, échanger deux personnes, renommer une équipe
- [ ] Apéro 4 binômes : 28 questions, 3 votes de thème, 7 réponses par binôme
- [ ] Vote à égalité : roue, thème identique après rechargement pendant la roue
- [ ] Urne secrète : chaque personne vote, écran masqué entre deux votants
- [ ] La question n'est jamais visible avant « Prêts ! »
- [ ] Double appui rapide sur une réponse : une seule réponse comptée
- [ ] Prise de risque : Deux choix (la solution figure toujours), Quatre choix, Sans indice + validation par le joueur suivant + rectification
- [ ] Égalité en tête : départage, podium « vainqueur au départage » ou victoire partagée
- [ ] Revanche : scores à zéro, nouvelles questions
- [ ] Changer de mode → Chacun pour soi, sans ressaisir les prénoms (8 joueurs → 32 questions)
- [ ] Victoires de la soirée par composition
- [ ] Difficile avec stock insuffisant : message et options

## Le Grand Pari

- [ ] 4 binômes, 30 questions : le lecteur change à chaque question et lit sans jamais voir la solution
- [ ] Jokers : annonce dans l'ordre affiché, Écho et Vol avec cible, Bouclier proposé seulement en manche 3
- [ ] Signal « MONTREZ ! » visible et compréhensible sans son ; saisie des doigts ; maintien d'une seconde pour révéler
- [ ] Correction d'une saisie après révélation : bandeau visible, total recalculé, impossible après la question suivante
- [ ] Mises : impossibles au-delà du score ; 👑 Mise royale jusqu'à 3 après un palier 5
- [ ] Sprint : 👍 / 👎 / poing, série remise à zéro, joker surprise au palier 3, choix au palier 5
- [ ] Égalité en tête : question commune aux ex æquo, lecteur d'une autre unité
- [ ] Reprise après rechargement en pleine saisie de grille : saisies conservées, rien n'est compté deux fois

## Tous en scène (v0.3.0) — service déployé, un téléphone par unité

- [ ] Création du salon en moins d'une minute ; QR code scanné par l'appareil photo d'un iPhone et d'un Android ; code saisi à la main
- [ ] Choix des pupitres ; « Lever le rideau » seulement quand tous sont pris
- [ ] Vote sur les téléphones : changement d'avis possible, clôture dès que tous ont voté ou à 30 s
- [ ] « Joker ? » : indice lisible, cibles pour Blocage et Vol, fermeture anticipée ; Réduction = 2 propositions dont la bonne
- [ ] Manche 2 : bonus +3/+2/+1 conformes à l'ordre perçu autour de la table (Wi-Fi et 4G mélangés)
- [ ] Les Loges : la dernière unité choisit en premier, ouverture visible sur tous les téléphones
- [ ] Buzzer : faux départ, première main, proposition barrée, main passée une fois, deux buzz presque simultanés
- [ ] Verrouiller l'écran d'un pupitre 30 s puis le rouvrir : il revient à son siège, son unité a 0 aux questions manquées
- [ ] Couper le Wi-Fi de l'hôte : pause chez tous, un autre pupitre reprend ; l'hôte revient par « Revenir au salon »
- [ ] Écran qui reste allumé pendant la partie (iPhone : Safari 16.4 ou plus)
- [ ] Égalité en tête : départage au buzzer entre les seules unités à égalité

## Contre-la-montre (v0.4.0)

- [ ] Série de 45 s : la question suivante apparaît sans délai, même en tapant vite ; « Passer » fonctionne
- [ ] Le chrono reste juste quand on enchaîne (comparer avec un chronomètre)
- [ ] Verrouiller l'écran en pleine série : à la reprise, chrono figé, nouvelle question, l'ancienne est « interrompue » dans la correction
- [ ] Fermer l'onglet en pleine série puis « Reprendre la partie » : temps restant conservé à 1 s près
- [ ] En équipes : le nom du coéquipier change à chaque question
- [ ] Correction en fin de série lisible à 320 px, bouton Contester
- [ ] Égalité en tête : mini-relais de 20 s

## Le Duel (v0.5.0)

- [ ] À deux, une partie complète : Duo, Carré et Cash comptent 1, 3 et 5 points
- [ ] Cash : solution affichée, l'adversaire valide, « Rectifier » possible jusqu'à la question suivante
- [ ] Manche 2 : thème précis tiré au sort, lisible sur l'écran de passage
- [ ] Maître des thèmes correct (2 victoires, 1 victoire + 1 égalité) ; chifoumi sinon
- [ ] Finale : 4 thèmes, imposé puis choisi ; partie 3 : chacun le sien ; thèmes non choisis jamais reproposés
- [ ] Égalité en finale : mort subite en Cash
- [ ] Historique des duels : bonnes dates, thèmes, scores ; thèmes joués proposés en dernier au duel suivant

## Le Fauteuil (v0.6.0)

- [ ] À 4, première partie : tout le monde joue les qualifications ; les deux meilleurs vont en finale
- [ ] Égalité pour la 2ᵉ place : barrage en Cash entre les seuls ex æquo
- [ ] Le vainqueur « s'assoit dans le Fauteuil » ; « Partie suivante » : il ne joue pas les qualifications, l'écran de passage indique qu'il lit et valide
- [ ] Finale champion contre challenger : le champion choisit ; une égalité lui laisse le Fauteuil ; le règne s'affiche
- [ ] Ajouter ou retirer un joueur, refaire les équipes, ou « Libérer le Fauteuil » : plus de champion (renommer quelqu'un le garde)
- [ ] À 8 et plus : qualifications raccourcies (3 puis 2 questions par manche), durée annoncée réaliste

## Mes questions (v0.7.0)

- [ ] Écrire une question au pouce : clavier qui ne masque pas le champ, bouton « Ajouter » atteignable
- [ ] Thème perso créé, une dizaine de questions : proposé au vote d'une partie
- [ ] Exporter en CSV, ouvrir dans Excel ou LibreOffice (accents lisibles), modifier, réimporter : paquet remplacé
- [ ] Importer un CSV préparé sur ordinateur avec des erreurs : numéros de ligne corrects
- [ ] Sur iPhone : le fichier exporté arrive dans Fichiers ; l'import retrouve un fichier de Fichiers ou d'iCloud

## Réglages et cartes (v0.8.0)

- [ ] Personnaliser : boutons au pouce, résumé à jour, ★ lisibles
- [ ] Partie de 20 questions à 3 joueurs : 21 questions (arrondi au plus proche), annoncé avant de jouer
- [ ] Un seul thème autorisé : jamais d'autre thème, même au départage
- [ ] Imprimer les cartes depuis un iPhone (Partager → Imprimer) et un Android ; découpe et lisibilité à 2 m

## Accessibilité et soirée (v0.9.0)

- [ ] Thème Auto : bascule quand le téléphone passe en mode clair ou sombre
- [ ] Thème clair en plein jour, thème sombre dans une pièce peu éclairée : tout est lisible
- [ ] Texte A++ et zoom du navigateur à 200 % : aucun texte coupé, pas de défilement horizontal
- [ ] VoiceOver (iPhone) et TalkBack (Android) : une partie d'Apéro jouable sans regarder l'écran ; réponses lues « Réponse 1 : … »
- [ ] La soirée : palmarès et records corrects après 3 parties dans 2 modes

## Interruptions

- [ ] Appel entrant pendant une question → pause, question masquée, « Reprendre »
- [ ] Verrouillage de l'écran pendant le chrono → temps figé
- [ ] Fermeture de l'onglet en pleine partie → « Reprendre la partie » sur l'accueil, même question
- [ ] Mode avion après une première visite → le jeu se lance et se joue

## Affichage et accessibilité

- [ ] Largeur 320 px : aucun défilement horizontal (simulation dans les outils de développement)
- [ ] Zoom 200 % : tout reste lisible et utilisable
- [ ] Encoche et barre d'accueil iPhone : rien n'est masqué
- [ ] Faible lumière : lisible ; son coupé : tout reste compréhensible
- [ ] « Réduire les animations » : plus de roue ni de rideau animés
- [ ] VoiceOver ou TalkBack : boutons nommés, résultat annoncé
- [ ] Ordinateur : navigation complète au clavier

## Données

- [ ] Import d'un paquet valide (modèle `data/modeles/modele-import.json`) puis d'un fichier invalide : rapport, banque intacte
- [ ] Contester une question : elle disparaît du jeu
- [ ] Export puis import d'une sauvegarde
- [ ] Effacer la soirée (paquets privés conservés), Tout effacer
- [ ] Version publiée sous `/quiz-party/` : questions chargées, console sans erreur, version affichée

## Catégories et banc de validation (v1.0.0-rc.1)

- [ ] 🎯 Catégories à 320 px : aucun défilement horizontal ; préréglage « Soirée grand public », puis « Tout réactiver »
- [ ] Une catégorie exclue n'apparaît dans aucune question d'une partie Apéro, Duel ou Fauteuil
- [ ] Moins de 120 QCM disponibles : l'alerte s'affiche
- [ ] Banc en mode PC, 2 joueurs au clavier (A Z E R / U I O P) : réponses, révélation, verdicts
- [ ] Fermer l'onglet au milieu du banc puis revenir : la session reprend à la question suivante
- [ ] Export JSON puis import sur un autre navigateur : mêmes verdicts ; export CSV lisible dans un tableur
- [ ] Banc avec 2 téléphones réels (service 0.4.0 déployé, jeu en HTTPS) : QR code, réponses, verdict affiché sur les téléphones

