# Quiz Party

Le jeu de culture générale des soirées entre amis, sur **un seul téléphone**, sans compte, sans installation, sans animateur.
« Le plateau, c'est chez vous. »

**Version : 1.0.0-rc.2** · Modes : **Le Fauteuil** (dès 3), **Le Duel** (à deux), **Tous en scène** (un smartphone par équipe ou joueur), **Le Grand Pari**, **Apéro**, **Prise de risque** et **Contre-la-montre**, chacun pour soi (2 à 12) ou en équipes (2 à 6 équipes de 1 à 6).

## Nouveautés de la v1.0.0-rc.2 : 103 catégories, catégories multiples et soirées à thème

- **Base `quiz-party-database` v1.2.0** : les mêmes 10 000 questions, mieux classées. Les sauvegardes, le « déjà vu » et les questions contestées restent valables, et l'échantillon du banc de validation est inchangé (une session commencée se poursuit).
- **103 catégories** au lieu de 46. Sur l'écran 🎯 Catégories, chaque thème est une rubrique **repliable** (« Voir les 12 catégories ») avec ses boutons Toutes / Aucune.
- **Une question peut appartenir à plusieurs catégories** (1 725 questions) : une musique de film est aussi dans « Comédies musicales, B.O. et scène », une capitale aussi dans son continent. **Une question reste tirée tant qu'au moins une de ses catégories est active.** Les palmarès n'entrent jamais dans une catégorie grand public : « Soirée grand public » les écarte toujours.
- **🎉 Soirée à thème** : 16 collections (Noël, Paris, Années 1980, États-Unis, Japon, Animaux, À table !, En famille…). Une collection choisie restreint les tirages à ses questions, parmi les catégories actives, dans tous les modes sauf Tous en scène. « Aucune » revient au jeu complet.
- Les anciennes préférences de catégories (identifiants de la v1.1.0) sont sans effet : au premier lancement, toutes les catégories sont actives.

## Nouveautés de la v1.0.0-rc.1 : 10 000 questions, catégories et banc de validation

- **Banque de 10 000 questions** (base `quiz-party-database` v1.1.0) : 9 150 QCM et 850 Vrai/Faux, sur 8 thèmes.
- **🎯 Catégories** (accueil, et « Personnaliser » de chaque mode) : 46 catégories fines regroupées par thème (Littérature et théâtre ; Gastronomie ; Sagas, héros et SF ; Chanson française ; Football ; Géographie et pays du monde ; Bêtes curieuses…). Préréglages en un geste : *Tout le jeu*, *Soirée grand public* (sans les palmarès ni les listes pointues), *Culture pop*, *Savoirs et patrimoine* ; « Toutes / Aucune » par thème, inversion, « Tout réactiver ». Une alerte s'affiche sous 120 QCM disponibles. Le choix est mémorisé et respecté par tous les tirages, dans tous les modes.
- **🛠 Mode développeur** (lien en pied d'accueil, ou `?dev` à la fin de l'adresse) : un **banc de validation** pour tester entre collègues l'échantillon statistique de 400 questions de la base. Voir plus bas.

## Mode développeur : valider l'échantillon de questions

Le banc sert à décider si la banque est assez fiable pour être publiée. La base fournit un échantillon de **400 questions** tirées au hasard (tirage stratifié par thème, niveau et type, graine publique) dans `data/questions/echantillon-validation.json`.

1. Accueil → **🛠 Développeur** → **Banc de validation**. Projetez le PC sur la télévision.
2. Ajoutez au moins deux joueurs. Chacun répond :
   - **au clavier du PC** (une rangée de touches AZERTY par joueur : A Z E R, U I O P, Q S D F, J K L M, W X C V) ou à la souris ;
   - ou **sur son téléphone** : bouton « Téléphones », QR code ou lien `?banc=CODE`. Il faut alors le service connecté (voir `service-live/README.md`) et le jeu publié en HTTPS (GitHub Pages).
3. Après les réponses, **Révéler**, puis donnez un verdict : ✅ Valider, ⚠️ À corriger (défaut mineur) ou ❌ Rejeter (défaut critique : fait faux, réponse discutable, énoncé ambigu, réponse donnée par l'énoncé). Cochez les motifs et ajoutez un commentaire si besoin.
4. **La session est sauvegardée après chaque verdict** sur l'appareil : fermez l'onglet, revenez plus tard, la session reprend à la question suivante. **Exporter** produit un fichier JSON (reprise sur un autre PC par **Importer**) et un CSV lisible dans un tableur.
5. Règle de décision, affichée en direct : la banque est **acceptée si l'échantillon compte 12 défauts critiques au plus sur 400**. La borne supérieure de Clopper-Pearson à 95 % du taux de défauts reste alors sous 5 %. Le banc annonce un **rejet anticipé** dès le 13e défaut critique.

## Nouveautés de la v0.9.0 : accessibilité et soirée

- **Thème clair** et **taille du texte** (Réglages → Confort) : Auto / Sombre / Clair ; texte A, A+, A++ (jusqu'à 130 %).
- **Audit d'accessibilité** automatisé (axe-core, WCAG 2.1 AA) sur 21 écrans dans les deux thèmes : aucune violation ; cibles tactiles de 44 px au moins ; réponses lues « Réponse 1 : … » par VoiceOver et TalkBack.
- **La soirée** (accueil et podium) : parties jouées, palmarès, série de victoires, records par mode, thèmes les plus joués.

## Réglages par mode et cartes à imprimer (v0.8.0)

- **Personnaliser** (écran « Quel jeu ? ») : longueur de la partie, durée des séries du Contre-la-montre, barème de Prise de risque, du Grand Pari, du Duel et du Fauteuil, et **thèmes autorisés**. Les valeurs des règles sont marquées ★ ; vos choix sont mémorisés et repris à la revanche. Détail : `docs/REGLES_DU_JEU.md` §2.4 bis.
- **Cartes à imprimer** pour Le Grand Pari : une planche A4 par joueur ou équipe (1 à 4, VRAI, FAUX, PASSE, carte du nom), plus une planche de jokers et de mises en option. Encre économe ; sur iPhone, Partager → Imprimer ou Enregistrer en PDF.

## Mes questions (v0.7.0)

Écrivez vos propres questions sur le téléphone (accueil → **Mes questions**) : QCM ou Vrai/Faux, dans un thème du jeu ou un **thème perso** (« Notre bande », « Le bureau »…), proposé au vote dès qu'il a une dizaine de questions. Import et export **CSV** (même format que la base de questions, lisible dans Excel ou LibreOffice) ou JSON ; un modèle CSV est téléchargeable dans l'écran. Les questions restent sur le téléphone, jamais dans le dépôt public.

## Banque rc.3 (v0.6.1)

**3 741 QCM et 675 Vrai/Faux** (base `quiz-party-database` v1.0.0-rc.3) : 521 QCM et 47 Vrai/Faux originaux (cinéma, séries, musique, jeux, expressions, vie quotidienne…), toutes les cellules thème × niveau au-dessus de 60 QCM, 591 QCM de niveau 1, 123 sous-thèmes. Toujours en recette : relecture humaine en attente.

## Le Fauteuil (v0.6.0)

Dès 3 joueurs ou équipes. Deux manches de **qualification** en Duo, Carré ou Cash ; les deux meilleurs s'affrontent dans la **finale du Duel**, et le vainqueur **s'assoit dans le Fauteuil**. À la partie suivante, le champion lit les questions et valide les Cash pendant les qualifications, puis défend sa place contre le meilleur prétendant ; il choisit les thèmes et garde le Fauteuil en cas d'égalité. Égalité pour une place en finale : barrage en Cash. Changer de joueurs ou d'équipes libère le Fauteuil. Règles : `docs/REGLES_DU_JEU.md` §9.

Aussi : le **Sprint Vrai/Faux** du Grand Pari compte désormais **15 affirmations au plus** (10 auparavant).

## Le Duel (v0.5.0)

Un face-à-face à deux. À chaque question : **Duo** (1 pt), **Carré** (3 pts) ou **Cash** (5 pts). Manche 1 en Quiz général, manche 2 sur un thème précis tiré au sort ; le vainqueur choisit les thèmes de la finale en trois parties (deux fois sur trois celui de l'adversaire). Égalité : mort subite en Cash. Historique des thèmes joués. Règles : `docs/REGLES_DU_JEU.md` §8.

## Contre-la-montre (v0.4.0)

Chacun son tour, **45 secondes pour enchaîner jusqu'à 10 questions**, la suivante apparaît dès qu'on répond. Correction à la fin de la série, 1 point par bonne réponse. En équipes, c'est un relais : le téléphone passe de main en main. Une pause fige le chrono et compte la question affichée comme passée (D6). Égalité : mini-relais de 20 s. Sur un seul téléphone, sans réseau. Règles : `docs/REGLES_DU_JEU.md` §7.

## Tous en scène (v0.3.0)

Chaque équipe (ou joueur) répond sur **son smartphone**, sans écran partagé. L'hôte ouvre un salon ; les autres le rejoignent par **QR code** ou code de 4 lettres. Vote du thème sur les téléphones, écran « Joker ? » de 10 s avec indice, manche 1 classique, manche 2 avec **bonus de rapidité** +3/+2/+1, **Loges** avant la question 12, manche 3 au **buzzer**, départage au buzzer. Règles : `docs/REGLES_DU_JEU.md` §5.

Ce mode a besoin d'Internet et d'un **petit service gratuit Cloudflare** à déployer une fois : voir **`service-live/README.md`**. Tant qu'il n'est pas configuré, la carte « Tous en scène » est grisée et les autres modes fonctionnent comme avant, hors ligne.

## Le Grand Pari (v0.2.0)

Une question pour toute la table. Le téléphone circule : un lecteur différent lit à chaque question, puis au signal « MONTREZ ! » chacun montre 1 à 4 doigts (le poing pour passer) et le lecteur saisit les choix. Trois manches à 1, 2 puis 3 points, jokers Écho, Double, Bouclier et Vol, mises en manche 3 et Sprint Vrai/Faux avec Mise royale. Règles complètes : `docs/REGLES_DU_JEU.md` §6.

## Ce que contenait la v0.1.0

- Démarrage en moins d'une minute : prénoms facultatifs (« Joueur 1… » par défaut), équipes mélangées et équilibrées, échanges d'un toucher.
- Parties de **30 questions** (arrondi pour que chacun en ait autant) en **3 manches**, avec **vote du thème** avant chaque manche (main levée ou urne secrète, tirage au sort en cas d'égalité) et **difficulté** au choix : Facile, Moyen, Difficile ou Mélangé.
- Passage de main avec question masquée, Prise de risque avec aides 1 / 2 / 4 points et validation orale par le joueur suivant, rectification possible.
- Départage des égalités, podium, revanche, changement de mode ou d'équipes sans ressaisie, victoires de la soirée par composition.
- Sauvegarde après chaque action, reprise après interruption, pause automatique, export et import de sauvegarde, effacement en deux niveaux.
- PWA installable, jouable hors ligne après un premier chargement.
- Import de paquets de questions privés (JSON) avec rapport de validation.

## Lancer en local

Les modules JavaScript exigent un petit serveur HTTP (pas d'ouverture directe du fichier) :

```bash
cd quiz-party
python3 -m http.server 8000
# puis ouvrir http://localhost:8000/
```

Pour simuler l'adresse GitHub Pages (sous-dossier du dépôt) :

```bash
cd ..                      # dossier qui contient quiz-party/
python3 -m http.server 8000
# puis ouvrir http://localhost:8000/quiz-party/
```

Sur un téléphone du même Wi-Fi : `python3 -m http.server 8000 --bind 0.0.0.0`, puis `http://<IP de l'ordinateur>:8000/`. Le mode hors ligne ne s'active qu'en HTTPS : testez-le sur la version publiée.

## Version de test en un seul fichier (PC sans Python)

```bash
node tools/build-standalone.mjs      # produit quiz-party-v1.0.0-rc.2-autonome.html
```

Copiez ce fichier sur le PC (clé USB, courriel, partage) et ouvrez-le par **double-clic** dans Chrome ou Edge. Pas de serveur, pas d'installation, pas de réseau. Limites : pas d'installation en application (PWA) ni de service worker, et la sauvegarde dépend du navigateur (Chrome et Edge la conservent). Version réservée aux essais : pour jouer en soirée, utilisez la version publiée sur GitHub Pages.

Tous en scène marche aussi depuis ce fichier (avec le service connecté) : les autres téléphones rejoignent alors avec le code, sans QR code.

Le fichier embarque les catégories et l'échantillon de validation : le **banc de validation en mode PC** (clavier ou souris) fonctionne sans réseau. Pour les téléphones, utilisez la version publiée sur GitHub Pages.

## Publier sur GitHub Pages

1. Créez un dépôt **public** nommé `quiz-party` (offre gratuite).
2. Décompressez l'archive et déposez **son contenu** à la racine de la branche `main` (« Add file → Upload files », ou `git push`). Vérifiez que `index.html` et `.nojekyll` sont à la racine.
3. **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save.**
4. Attendez la fin du déploiement (onglet *Actions*), puis ouvrez `https://<votre-compte>.github.io/quiz-party/`.
5. Vérifiez la version affichée sur l'accueil, puis le mode hors ligne : mode avion, et rechargement.

Une mise à jour publiée s'installe en arrière-plan et s'applique au lancement suivant, jamais en pleine partie. Les sauvegardes ne sont pas touchées.

## Banque de questions livrée

**10 000 entrées : 9 150 QCM et 850 Vrai/Faux**, issues de la base `quiz-party-database` v1.2.0 (paquets « recette »), sur 8 thèmes, 103 catégories (une question peut en avoir plusieurs) et 16 collections. Les fichiers `categories.json` (classification) et `echantillon-validation.json` (400 questions du banc) viennent de la base. Sources et licences : `data/questions/CREDITS.md` et l'écran *Crédits*. Pour mettre à jour la banque, remplacez le contenu de `data/questions/` par le dossier `recette/data/questions/` d'une nouvelle version de la base, puis lancez `node tools/validate-questions.mjs`.

## Ajouter des questions

- **Banque publique** : importez une base existante avec `tools/import/import.mjs` (voir `tools/import/README.md`), puis validez avec `node tools/validate-questions.mjs`.
- **Paquet privé** (anecdotes de la bande) : dans le jeu, *Réglages → Importer un paquet de questions (JSON)*. Il reste sur le téléphone, jamais dans le dépôt. Modèle : `data/modeles/modele-import.json`. Format complet : `docs/STRUCTURE_QUESTIONS.md`.

## Tests

```bash
node tests/run.mjs            # tests automatiques (Node 18+, sans installation)
```

Service connecté : `cd service-live && npm install && npx wrangler dev --port 8787`, puis `node test/ws.test.mjs` (Tous en scène) et `node test/banc.test.mjs` (banc de validation).

Les mêmes tests (hors outils d'import) tournent dans le navigateur : ouvrez `tests/index.html` via le serveur local. La recette manuelle sur appareils est dans `tests/RECETTE.md`. Les parcours automatisés dans le navigateur sont dans `tests/e2e/`.

## Arborescence

```
index.html  manifest.webmanifest  sw.js  .nojekyll
css/        tokens, base, composants, écrans
js/         main.js (démarrage), app.js (état), config.js (réglages et VERSION)
  core/     moteur à journal d'événements, aléa reproductible, soirée
  modes/    apero.js, risque.js, registry.js…
  dev/      banc de validation (mode développeur), loi binomiale
  roster/   personnes et équipes
  questions/ validation, banque, tirage, type de réponse
  storage/  IndexedDB → localStorage → mémoire
  ui/       DOM et écrans ; fx/ sons synthétisés
data/       questions (index.json + paquets), modèles, schéma
tools/      import des bases existantes, validation
service-live/ service Cloudflare de Tous en scène et du banc (Worker + Durable Object), guide de déploiement
  js/live/  moteur partagé avec le service, connexion des pupitres, session ; js/vendor/ générateur de QR code (MIT)
tests/      tests automatiques et recette
docs/       cahier des charges, règles, design system, architecture, structure des questions
```

## Licences

- **Code** : pas de licence déclarée (décision D12).
- **Questions reprises** : licence de leur source (CC BY-SA 4.0 ou CC BY 4.0), voir `data/questions/CREDITS.md` et l'écran *Crédits*.
- **Polices** : Unbounded et Atkinson Hyperlegible Next, SIL Open Font License 1.1 (`assets/fonts/`).
- **Sons et identité** : créations originales.
