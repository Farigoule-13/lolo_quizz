# Quiz Party — Architecture technique

**Version du document** : 2.4-conception · 14 décembre 2026 (15 h) — six modes ; Tous en scène uniquement sur smartphones (module connecté en v0.3.0, sans écran partagé) ; Le Grand Pari ; Le Fauteuil

---

## 1. Principes

1. **Site statique pur** : HTML5, CSS et modules ES natifs (`<script type="module">`). Ni compilation, ni framework, ni dépendance à l'exécution, ni appel réseau en dehors des fichiers du site.
2. **Moteur pur et testable** : les règles sont des fonctions sans accès au DOM ni au stockage. Elles tournent à l'identique dans le navigateur et sous Node pour les tests.
3. **Journal d'événements** : l'état d'une partie se déduit d'un journal d'événements horodatés et identifiés. Les scores sont **recalculés** à partir du journal, jamais incrémentés à la main. Rejouer le journal donne toujours le même résultat, ce qui empêche structurellement tout double crédit.
4. **Données séparées du moteur** : les questions sont des fichiers JSON chargés par manifeste, et les modes s'enregistrent dans un registre.
5. **Chemins relatifs partout** (`./data/…`), pour fonctionner aussi bien à `https://compte.github.io/quiz-party/` qu'en local.
6. **Sécurité** : aucun `innerHTML` avec des données. Les textes importés passent par `textContent`. Une politique CSP stricte est déclarée en `<meta>` (Pages ne permet pas les en-têtes HTTP personnalisés).

---

## 2. Arborescence du dépôt

```
quiz-party/                         ← racine du dépôt = racine du site
├── index.html                      point d'entrée unique
├── manifest.webmanifest            PWA (start_url "./", scope "./")
├── sw.js                           service worker à la racine (portée ./)
├── .nojekyll                       désactive Jekyll sur GitHub Pages
├── README.md  CHANGELOG.md  ROADMAP.md  LICENSE
├── css/
│   ├── tokens.css                  variables du design system
│   ├── base.css                    reset, typographie, zones de sécurité
│   ├── components.css              boutons, grille, chrono, pastilles
│   └── screens.css                 mises en page par écran
├── js/
│   ├── main.js                     démarrage, chargement, routeur
│   ├── config.js                   VERSION, valeurs par défaut, barèmes, limites
│   ├── core/
│   │   ├── journal.js              ajout d'événement idempotent, relecture
│   │   ├── machine.js              étapes et transitions autorisées
│   │   ├── rng.js                  aléa avec graine (mulberry32), mélange de Fisher-Yates
│   │   ├── timer.js                chrono par échéance, pause et reprise
│   │   ├── tiebreak.js             départages ordinaire et commun
│   │   ├── vote.js                 vote de thème, égalités, tirage reproductible
│   │   └── jokers.js               main de jokers, effets, Loges, Sprint (partagé par les modes)
│   ├── modes/
│   │   ├── registry.js             liste des modes disponibles
│   │   ├── apero.js
│   │   ├── risque.js
│   │   ├── scene.js                Tous en scène (classique, rapidité, buzzer ; smartphones uniquement)
│   │   ├── grandpari.js            Le Grand Pari (Écho, Double, Bouclier, Vol, mises, Sprint)
│   │   ├── relais.js               (v0.4.0 : moteur dans core/relais.js, écrans dans ui/screens/relais.js)
│   │   └── fauteuil.js             Le Fauteuil : prétendants + face-à-face « La Corde » (v0.5.0)
│   ├── roster/
│   │   ├── people.js               personnes, noms par défaut, doublons
│   │   └── teams.js                mélange équilibré, échanges, porte-parole
│   ├── scoring/
│   │   ├── score.js                calcul des scores à partir du journal
│   │   └── standings.js            classement, ex æquo, victoires par composition
│   ├── questions/
│   │   ├── loader.js               manifeste, chargement des paquets
│   │   ├── validator.js            validation, rapport d'erreurs
│   │   ├── dedupe.js               doublons exacts et quasi-doublons
│   │   ├── draw.js                 réservation, équilibrage, historique
│   │   ├── csv.js                  import et export CSV
│   │   └── packs.js                paquets privés (IndexedDB)
│   ├── storage/
│   │   ├── db.js                   IndexedDB avec repli localStorage puis mémoire
│   │   ├── migrations.js           schéma versionné
│   │   └── backup.js               export et import de sauvegarde
│   ├── ui/
│   │   ├── router.js               écran courant déduit de l'étape
│   │   ├── dom.js                  petites aides : h(), textContent, focus
│   │   ├── components/             button.js, grid.js, stepper.js, ring.js…
│   │   └── screens/                home.js, players.js, teams.js, modes.js,
│   │                               handoff.js, question.js, scene-*.js, podium.js…
│   ├── fx/
│   │   ├── audio.js                synthèse Web Audio, coupé par défaut
│   │   ├── haptics.js              vibration (Android seulement)
│   │   └── motion.js               transitions, réduction des animations
│   └── i18n/fr.js                  tous les textes de l'interface
├── data/
│   ├── questions/
│   │   ├── index.json              manifeste des paquets publics
│   │   ├── musique.json  cinema-series.json  sport.json
│   │   └── monde.json  sciences.json  insolite.json
│   ├── modeles/
│   │   ├── modele-import.json
│   │   └── modele-import.csv
│   └── schema/question.schema.json documentation formelle (JSON Schema)
├── assets/
│   ├── fonts/                      Unbounded, Atkinson Hyperlegible Next (woff2, OFL)
│   ├── icons/                      icônes PWA, emblèmes SVG
│   └── print/cartes-reponses.svg   cartes 1-4, Passe, mises 0-2
├── tests/
│   ├── index.html                  lanceur de tests dans le navigateur (sans dépendance)
│   ├── run.mjs                     lanceur Node (node --test)
│   ├── unit/*.test.js
│   ├── scenarios/*.json            parties scriptées et résultats attendus
│   └── RECETTE.md                  liste de vérification sur appareils
├── tools/
│   ├── validate-questions.mjs      validation de la banque en ligne de commande (Node, facultatif)
│   └── import/                     conversion hors ligne des bases existantes (OpenQuizzDB, Qulture…)
│       ├── oqdb-to-quizparty.mjs  qulture-to-quizparty.mjs
│       ├── themes-map.json         correspondance catégories sources → thèmes Quiz Party
│       └── filters.mjs             filtres de qualité (mots datés, doublons, choix invalides)
└── docs/
    ├── CAHIER_DES_CHARGES.md  ARCHITECTURE.md  REGLES_DU_JEU.md
    └── DESIGN_SYSTEM.md  STRUCTURE_QUESTIONS.md
```

Les dossiers `tests/`, `tools/` et `docs/` sont publiés mais jamais chargés par le jeu. Le service worker les ignore.

---

## 3. Modèle de données et moteur

### 3.1 Objets principaux

```js
// Soirée (persistante entre les parties)
{ schema: 3, soireeId, startedAt,
  people: [{ id, name, avatar }],
  lastSetup: { config: 'teams', teamCount: 4, teams: [{ id, name, emblem, color, members: [personId] }] },
  compositions: { [compoKey]: { label, wins: { [unitId]: n }, games: n } },
  seenQuestionIds: { [qid]: lastSeenAt } }

// Partie
{ gameId, mode: 'scene', config: 'teams', units: [...], settings: {...},
  seed, reserved: { main: [qid…], tiebreak: [qid…] },
  journal: [ { seq, id, at, type, payload } ],
  step: { name: 'SCENE_GRID', q: 6, ... } }      // dérivé et mis en cache
```

`compoKey` est l'empreinte de la configuration et des membres, triés.

### 3.2 Événements (exemples pour Tous en scène)

| Type | Contenu | Effet |
|---|---|---|
| `QUESTION_SHOWN` | `q` | étape → lecture |
| `GAME_CREATED` | `mode, config, difficulty, seed, units` | graine du tirage, des roues et des Loges |
| `VOTE_LOCKED` | `round, counts{theme:n}` | vote enregistré ; en cas d'égalité, le thème est tiré **à partir de la graine** (même résultat après rechargement) |
| `ROUND_THEME_SET` | `round, theme` | réservation des questions de la manche |
| `JOKER_DECLARED` | `q, unit, joker, target \| null` | annonce (au plus 1 par unité et par question ; doit être en main et utilisable) |
| `LOGE_OPENED` | `unit, loge` | ajoute les jokers de la loge à la main (contenu fixé par la graine) |
| `SPRINT_GRID_LOCKED` / `SPRINT_REVEALED` | `k, answers{unit:true\|false\|'pass'}` | séries mises à jour, places attribuées |
| `SPRINT_REWARD_CHOSEN` | `unit, jokers[]` | jokers ajoutés à la main |
| `TIMER_STARTED` / `TIMER_PAUSED` | `deadline` / `remainingMs` | chrono |
| `BETS_LOCKED` | `q, bets{unit:0..2}` | verrouille les mises (contrôle : mise ≤ solde) |
| `GRID_LOCKED` | `q, answers{unit:0..3 \| 'pass'}` | fige la grille |
| `REVEALED` | `q` | applique le barème (calcul dérivé) |
| `ANSWER_CORRECTED` | `q, unit, from, to` | rectification (D2), recalcul |
| `TIEBREAK_STARTED` / `TIEBREAK_RESULT` | `units, q, answers` | départage |

**Garde d'idempotence** : un événement n'est accepté que si `seq === dernier + 1` **et** si l'étape courante l'autorise. Un double appui, un double onglet ou une relecture après rechargement produisent un événement refusé, jamais un double crédit.

### 3.3 Contrat d'un mode

```js
export default {
  id: 'grandpari',
  label: 'Le Grand Pari',
  configs: ['solo', 'teams'],
  defaults: { totalQuestions: 30, difficulty: 'mixed',       // 'easy' | 'medium' | 'hard' | 'mixed'
              rounds: [{ pts: 1, n: 10 }, { pts: 2, n: 10 }, { pts: 3, n: 10, bets: [0, 1, 2] }],
              vote: { proposals: 4, always: ['quiz-general'], excludePlayed: true },
              jokers: { start: ['echo', 'double'], maxPerQuestion: 1 },
              sprint: { beforeQuestion: 22, max: 10, paliers: { 3: 'joker-aleatoire', 5: 'joker-choisi+mise-royale' },
                        thinkSeconds: 8 },
              thinkSeconds: 15, tiebreakMax: 3 },
  plan(settings, units)       // → { perRound: 10, needsPerTheme: 13, vf: 15, estMinutes: 45 }
  initialStep(game)           // → première étape
  allowed(step)               // → types d'événements acceptés à cette étape
  reduce(game, event)         // → nouvelle étape (pure)
  scoreDelta(game, q)         // → { unit: delta } pour la question q (pure, utilisée par score.js)
  isOver(game), standings(game)
}
```

Les modes Apéro, Risque, Relais et Fauteuil suivent le même contrat. L'interface ne connaît que les **étapes** (`step.name`) et affiche l'écran correspondant.

### 3.4 Barème du Grand Pari (pseudo-code exact)

```js
// Renvoie les variations de score de toutes les unités pour une question.
function deltasGrandPari(round, answers, correct, bets, jokers, scoreAvant) {
  const d = {};                                                     // unité → variation
  const ok = u => answers[u] === correct;
  for (const u of Object.keys(answers)) {
    const j = jokers[u];                                            // { type, target } ou undefined
    let v = 0;
    if (ok(u)) {
      v = round.pts * (j?.type === 'double' ? 2 : 1);               // Double : base ×2, pas la mise
      if (round.bets) v += bets[u];
    } else {
      if (round.bets && j?.type !== 'bouclier') v -= bets[u];        // Bouclier : mise protégée (manche 3)
      if (j?.type === 'echo' && answers[u] !== 'pass'
          && ok(j.target)) v += 1;                                   // réponse directe de la cible, sans chaîne
    }
    d[u] = (d[u] ?? 0) + v;
  }
  for (const u of Object.keys(answers)) {                           // Vol, appliqué en dernier
    const j = jokers[u];
    if (j?.type === 'vol' && ok(u) && !ok(j.target)
        && scoreAvant[j.target] + (d[j.target] ?? 0) > 0) { d[u] += 1; d[j.target] = (d[j.target] ?? 0) - 1; }
  }
  return d;                                                         // mise ≤ solde et Vol conditionnel : aucun total négatif
}
```

### 3.5 Tirage et équité

- **Réservation au lancement** : `draw.reserve(plan)` sélectionne toutes les questions nécessaires, départage compris, à partir d'une graine enregistrée. Une partie rechargée retrouve exactement les mêmes questions dans le même ordre, avec le même mélange des choix.
- **Priorité** : jamais vue dans la soirée, puis jamais vue du tout, puis vue il y a le plus longtemps. Les thèmes sont répartis à tour de rôle, avec le même niveau pour toutes les unités d'un tour.
- **Stock insuffisant** : le rapport (« niveau 3 : 9 sur 12 ») est affiché **avant** le lancement, avec trois options : élargir les thèmes, raccourcir, ou réutiliser des questions déjà vues avec accord.
- **Mélange des choix** : la solution est suivie par son index après permutation. Deux choix ne sont jamais « fixés » en position.

### 3.6 Chronomètre

Le chrono repose sur une **échéance** (`deadline = Date.now() + ms`) et non sur un compteur incrémenté. À chaque événement `visibilitychange` (page masquée), l'application enregistre `TIMER_PAUSED` avec le temps restant et affiche l'écran de pause. Pour le relais, le temps restant est aussi sauvegardé chaque seconde (écart d'au plus 1 s après un rechargement brutal).

---

### 3.5 Tous en scène : configuration et barème

```js
// modes/scene.js : valeurs par défaut
{ rounds: [ { pts: 1, n: 10, speed: false },
            { pts: 2, n: 10, speed: true, bonus: [3, 2, 1], tieWindowMs: 100 },
            { pts: 3, n: 10, buzzer: true, answerSeconds: 5, passHand: 1, openDelayMs: 1000 } ],
  jokers: { start: { reduction: 2, double: 2, blocage: 2, vol: 2 }, kinds: ['reduction', 'double', 'blocage', 'vol'],
            declare: 'before-question', windowSeconds: 10, closeWhenAllChosen: true,
            hint: ['theme', 'sousTheme', 'niveau', 'typeReponse'], maxPerQuestion: 1,
            },
  loges: { beforeQuestion: 12, extra: 3, doubleLoge: 1 },
  transport: 'live' }   // réseau obligatoire ; pas d'écran partagé (D16)
```

- **Ordre de rapidité** : seul l'horodatage de **réception** par l'objet Cloudflare du salon fait foi (§8.4). Les bonnes réponses sont classées par ordre de réception, et deux réponses à moins de `tieWindowMs` d'écart partagent le rang.
- **Ordre des effets** sur une question : Blocage (réponse ignorée) → points de base et bonus → Double (×2 des points gagnés) → Vol (points de la cible transférés). Un Vol sur une unité bloquée ou qui ne gagne rien ne rapporte rien.
- **Buzzer** : événements `BUZZ_OPENED`, `BUZZ_RECEIVED{unit, t}`, `HAND_GIVEN{unit}`, `HAND_ANSWER{choice}`, `HAND_PASSED{to}`, `QUESTION_CLOSED`. Le passage de main suit l'ordre des buzz reçus. S'il n'y en a pas d'autre, le buzzer se rouvre 5 s.
- **Sans écran partagé** : chaque pupitre affiche la question, le chrono, l'indice, les effets des jokers et le classement. Le premier pupitre est l'hôte de la partie (`role: 'host'`) ; si son appareil décroche, le salon élit le pupitre connecté le plus ancien comme nouvel hôte.

### 3.6 Le Fauteuil : « La Corde »

État `{ champion, challenger, rope: -5..+5, turn, asked: {champion: n, challenger: n} }`. Bonne réponse : déplacement de 1, 2 ou 3 cases selon l'aide. Sans indice raté : 1 case pour l'adversaire. Victoire à ±5. Après 5 questions chacun : `rope > 0` → challenger, sinon champion. Le champion est conservé dans `soiree.fauteuil` avec son nombre de défenses.

## 4. Persistance

| Magasin (IndexedDB `quizparty`) | Contenu | Écrit quand |
|---|---|---|
| `settings` | son, animations, thème, dernière configuration | à chaque changement |
| `soiree` | personnes, compositions, victoires, questions vues | à chaque fin de partie et modification de la liste |
| `game` | partie en cours (journal + graine + réservation) | **après chaque événement** (transaction unique) |
| `packs` | paquets privés importés | à l'import ou à l'édition |

- **Repli** : IndexedDB, sinon localStorage (sans paquets privés volumineux), sinon mémoire, avec le bandeau « Partie temporaire : elle ne survivra pas à la fermeture ».
- **Migrations** : chaque enregistrement porte `schema: n` et `migrations.js` applique les montées de version au démarrage. On ne supprime jamais un enregistrement qu'on ne sait pas lire : il est mis de côté et signalé.
- **Persistance renforcée** : appel à `navigator.storage.persist()` dès qu'une soirée est créée.
- **Sauvegarde manuelle** : « Données → Exporter » produit un fichier `.json` (soirée + paquets privés), réimportable. C'est le seul rempart fiable contre l'effacement par iOS et contre la séparation entre Safari et l'app installée.
- **Effacement** : « Effacer la soirée » et « Tout effacer » (D3), chacun avec confirmation.

---

## 5. PWA et hors-ligne

- `manifest.webmanifest` : `name` « Quiz Party », `display: standalone`, `orientation: portrait`, `start_url: "./"`, `scope: "./"`, icônes 192/512 px et version masquable, `background_color` et `theme_color` égales à `#120E24`.
- `sw.js` :
  - **précache** de la coquille (HTML, CSS, JS, polices, icônes, `data/questions/*`) sous un nom de cache qui contient `VERSION` ;
  - données servies depuis le cache puis rafraîchies en arrière-plan ;
  - nouvelle version : installation en attente. L'application affiche « Mise à jour prête » **sur l'accueil uniquement** et ne l'active jamais en pleine partie ;
  - les anciens caches sont supprimés **sans toucher** à IndexedDB (les sauvegardes survivent aux mises à jour).
- Le jeu est entièrement jouable sans réseau après un premier chargement réussi.

---

## 6. Lancement local

Les modules ES ne fonctionnent pas en `file://`. Il faut un petit serveur HTTP :

```bash
cd quiz-party
python3 -m http.server 8000          # ou : npx serve .
# ouvrir http://localhost:8000/
```

**Simuler le sous-chemin de GitHub Pages** :

```bash
cd ..                                # dossier parent de quiz-party/
python3 -m http.server 8000
# ouvrir http://localhost:8000/quiz-party/
```

**Tester sur un téléphone du même Wi-Fi** : `python3 -m http.server 8000 --bind 0.0.0.0`, puis ouvrir `http://<IP-de-l-ordinateur>:8000/`. Le service worker exige HTTPS hors `localhost` : sur le téléphone, le hors-ligne se teste sur la version publiée.

**Tests** : `node --test tests/` (Node 20 ou plus, sans installation), ou ouvrir `http://localhost:8000/tests/` dans le navigateur.

## 7. Publication sur GitHub Pages

1. Créer un dépôt **public** `quiz-party` (GitHub Free).
2. Décompresser `quiz-party-vX.Y.Z.zip` et déposer **son contenu** à la racine de la branche `main`, par glisser-déposer dans « Add file → Upload files » ou en ligne de commande. Vérifier que `index.html` et `.nojekyll` sont à la racine.
3. **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save.**
4. Attendre la fin du déploiement (onglet *Actions*), puis ouvrir `https://<compte>.github.io/quiz-party/`.
5. Vérifier l'affichage de la version, le chargement des questions (aucune erreur dans la console) et le hors-ligne (mode avion, puis rechargement).
6. Partager l'URL ou son QR code (« Réglages → Partager le jeu » génère un QR code localement).

---

## 8. Configurations matérielles et jeu connecté (module connecté dès la v0.3.0, facultatif)

> **Décision D16 (14/12, 15 h)** : Tous en scène retient la configuration **B/C sans écran TV ni écran partagé**. Les colonnes « écran TV » ci-dessous sont conservées pour l'historique de l'étude.

### 8.1 Comparaison

| Critère | **A. Téléphone partagé** (v0.1–v1.0) | **B. Un téléphone par équipe** + hôte | **C. Un téléphone par joueur** + hôte | **+ écran TV** (avec B ou C) |
|---|---|---|---|---|
| Appareils pour 4 binômes | 1 | 4 pupitres (l'hôte peut jouer) | 8 | + 1 navigateur sur la TV, un ordinateur en HDMI ou une tablette |
| Réponses | gestes simultanés, fair-play | **privées** jusqu'à la clôture | privées | la TV montre question, chrono et classement |
| Rapidité et buzzer | impossible, sans objet | possible | possible | la TV affiche le premier buzz |
| Réseau | aucun après le premier chargement | Wi-Fi ou 4G pour tous, **service de synchronisation** | idem, plus de connexions | idem |
| Coût | 0 € | 0 € dans les offres gratuites (voir 8.3) | 0 € (8 à 13 connexions par salon) | 0 € |
| Confidentialité | rien ne sort du téléphone | prénoms et réponses transitent par un tiers | idem | idem |
| Ambiance | lecture à voix haute, gestes, très conviviale | concertation privée par binôme, suspense de clôture | chacun le nez sur son écran | **la plus « plateau »**, les regards se tournent vers la TV |
| Risques | lisibilité à 8 sur un seul écran | batterie, réseau, iOS qui met l'onglet en veille | idem, en pire | appairage de la TV |
| **Recommandation** | **base du jeu** | **première cible connectée** | option | fortement conseillé avec B |

### 8.2 Limites de GitHub Pages

- **Hébergement statique uniquement** : pas de code serveur, pas de WebSocket, pas de base de données. Le jeu connecté exige donc un service tiers en plus de Pages.
- Taille du site publiée : 1 Go au plus. Bande passante : 100 Go par mois (limite souple). Builds : 10 par heure (limite souple). Pour un site de quelques Mo joué entre amis, ces plafonds ne seront jamais atteints.
- Pas d'en-têtes HTTP personnalisés (CSP via `<meta>`). HTTPS fourni, ce qui autorise service worker et PWA.
- Dépôt public obligatoire en GitHub Free : les questions et les solutions sont lisibles par qui le veut (fair-play accepté, I-20). Publier depuis un dépôt privé demande un forfait payant.

### 8.3 Options de synchronisation étudiées (à valider : D7)

| Option | Principe | Coût et limites de l'offre gratuite | Confidentialité | Arbitrage buzzer | Avis |
|---|---|---|---|---|---|
| **Cloudflare Workers + Durable Objects** | Un « objet » par salon, à exécution unique, qui fait autorité sur l'état, l'horloge et le score. WebSocket avec hibernation. | Disponible sur l'offre gratuite Workers depuis 2025 : 100 000 requêtes par jour, 5 Go de stockage par compte. Une soirée en consomme quelques milliers. | Données sur l'infrastructure Cloudflare. Salon effacé automatiquement en fin de partie (alarme). Seuls les prénoms et les réponses y transitent. | **Excellent** : ordre total de réception, un seul fil d'exécution. | **Recommandé**. Demande un compte Cloudflare et un petit Worker à déployer (dépôt séparé `quiz-party-live`). |
| Firebase Realtime Database (offre Spark) | Base temps réel ; règles de sécurité ; le téléphone de l'hôte fait l'arbitre. | Gratuit, 100 connexions simultanées au plus (plafond non relevable sur Spark). | Google. Compte et projet Firebase. | Moyen : horodatage serveur possible, mais la logique d'arbitrage est côté client. | Viable, plus de logique côté client. |
| Supabase Realtime (offre gratuite) | Canaux de diffusion et de présence. | 200 connexions simultanées et 100 messages par seconde, mais **projet mis en pause après une semaine d'inactivité**, à réactiver depuis le tableau de bord. | Supabase (UE possible). | Moyen. | Peu adapté à un usage occasionnel (pause). |
| WebRTC pair à pair (ex. PeerJS) | Le téléphone de l'hôte est le serveur ; un service public ne sert qu'à la mise en relation. | Gratuit, sans garantie. Un relais TURN payant peut être nécessaire hors Wi-Fi commun. | Données chiffrées de pair à pair, le service de mise en relation ne voit que des identifiants. | Bon tant que l'hôte est stable. | Fragile : si l'iPhone de l'hôte se verrouille, tout s'arrête. |

**Décision D7 validée** : Cloudflare Durable Objects.

**Vote sur smartphones (D10)** : première brique du jeu connecté. Le téléphone de l'hôte ouvre un salon éphémère (code de 4 lettres + QR code). Les smartphones ouvrent la page `./vote/?s=ABCD` du même site GitHub Pages, sans installation, et envoient une seule voix par appareil (jeton anonyme en stockage local). Le salon renvoie les comptes à l'hôte, puis s'efface après 10 minutes. Si le réseau manque, le vote retombe à main levée sans bloquer la partie. Seul un identifiant anonyme et un numéro de thème transitent : aucun prénom.

**Recommandation (inchangée)** : prototype sur Cloudflare Durable Objects, sans compte joueur, avec un code salon à 4 lettres et un QR code. Le client connecté vit dans `js/live/` et n'est chargé qu'à l'activation. Le jeu local reste à 100 % fonctionnel sans lui.

### 8.4 Arbitrage du buzzer

1. **Ouverture synchronisée** : le serveur annonce « ouverture à T+3 s ». Chaque client estime son décalage d'horloge (petit échange de type NTP à la connexion, puis toutes les 30 s) pour afficher le signal en même temps à ±30 ms près.
2. **Ordre** : le serveur horodate chaque buzz **à la réception**. C'est la seule horloge qui compte et le serveur ne traite qu'un message à la fois.
3. **Buzz anticipé** (reçu avant T) : ignoré, avec le retour « Trop tôt ! » sur le pupitre. Option : blocage de 1 s du pupitre (faux départ).
4. **Buzz tardif** : reçu alors que la question est déjà attribuée ou close, il est ignoré avec le retour « Trop tard ». S'il arrive pendant la **réouverture**, il est traité normalement.
5. **Buzz simultanés** : deux buzz reçus à moins de **100 ms** d'écart (fenêtre réglable) sont jugés indécidables. Selon le CCH, la question est alors posée **à tous, sans prime** (réponses privées, 1 point par bonne réponse, sans bonus).
6. **Buzz répétés** : seul le premier buzz d'un pupitre compte pour une ouverture donnée.
7. **Réseau instable** : si la latence médiane d'un pupitre dépasse 250 ms ou si sa gigue dépasse 100 ms, l'hôte est prévenu et l'option Buzzer se désactive pour la manche. Elle repasse en réponses privées sans vitesse.

### 8.5 Déconnexions

| Situation | Comportement |
|---|---|
| Un pupitre perd le réseau | Son siège est conservé (jeton secret dans le stockage local). Retour automatique dans le même siège à la reconnexion. Une pastille « ⚠ hors ligne » apparaît sur la TV et chez l'hôte. |
| Une question se clôt pendant l'absence | Sans réponse, le pupitre compte comme ayant passé (0). L'hôte peut **saisir la réponse à sa place** via la grille du mode local, si l'équipe l'a montrée avec les doigts. |
| Le détenteur du buzz se déconnecte pendant ses 5 s | Traité comme une expiration : réouverture aux autres. |
| L'hôte se déconnecte | La partie vit sur le serveur et continue de s'afficher. Les phases qui demandent l'hôte attendent. N'importe quel pupitre peut « prendre la main d'hôte » avec le code hôte affiché au départ. |
| Le serveur est injoignable | Bascule proposée vers le **mode téléphone partagé** sur l'appareil de l'hôte, avec reprise des scores locaux. |
| iOS met l'onglet en veille | Demande de maintien de l'écran allumé (Screen Wake Lock) et rappel « Gardez l'écran allumé ». |

---

### 8.6 Ce que fait la v0.3.0 (écarts avec l'étude ci-dessus)

- **Où est le code** : `service-live/` dans le même dépôt (et non un dépôt séparé). `src/worker.js` importe directement `js/live/scene-engine.js` : un seul moteur, testé sous Node avec une horloge simulée (`tests/unit/scene.test.js`) et exécuté par le Durable Object.
- **Serveur faisant foi** : l'état complet du salon vit dans le Durable Object (stockage SQLite). Chaque message est horodaté à la réception (`Date.now()` du service). Les échéances (vote, joker, question, buzz, main, loge) sont des **alarmes** du Durable Object ; les pings du client reçoivent une réponse automatique sans réveiller l'objet (hibernation).
- **Vue filtrée** : chaque pupitre reçoit `viewFor(état, siège)` : jamais la solution avant la correction, ni les choix de jokers ou les réponses des autres.
- **Tirage des questions** : c'est le **pupitre hôte** qui tire les propositions de vote et les questions dans **sa** banque (mêmes règles que les autres modes : jamais vues d'abord, ordre des choix mélangé avec sa graine), puis les envoie au service. Le service ne stocke aucune banque.
- **Hôte qui décroche** : pause pour tous, le pupitre connecté le plus ancien devient hôte et reprend (pas de code hôte). Le chrono reprend là où il s'était arrêté. Quand l'hôte est absent, n'importe quel pupitre peut passer à la question suivante.
- **Pupitre absent** : la question se clôt sans l'attendre, il marque 0, il retrouve son siège avec son jeton (stockage local) et l'accueil propose « Revenir au salon ».
- **Horloge** : chaque vue porte l'heure du serveur ; le pupitre en déduit son décalage et active le buzzer au TOP. Un buzz reçu avant le TOP est un faux départ (1 s de pénalité après le TOP).
- **Non fait en v0.3.0** : mesure de latence et désactivation du buzzer sur réseau instable (§8.4, point 7) ; bascule automatique vers le téléphone partagé si le service tombe (le jeu propose seulement le Grand Pari à la création) ; vote sur smartphones pour les modes à un seul téléphone (D10).
- **Sécurité** : CORS limité par `ALLOWED_ORIGINS`, messages de 64 Ko au plus, jetons de 16 à 64 caractères, 12 pupitres au plus, salon effacé 6 h après la dernière action. Pas de limitation de débit par adresse IP dans cette version.

## 9. Plan de tests

### 9.1 Niveaux

| Niveau | Outil | Contenu | Quand |
|---|---|---|---|
| **Unitaires** | `node --test`, aucune dépendance | rng, mélange, validation, doublons, réservation, barèmes de chaque mode, Écho, mises, départages, classement, équipes, doublons de noms, migrations | à chaque modification |
| **Scénarios** | fichiers `tests/scenarios/*.json` rejoués par le moteur | parties scriptées avec résultats attendus | à chaque modification |
| **Propriétés** | génération aléatoire avec graine | 1 000 parties aléatoires par mode et configuration (invariants ci-dessous) | avant chaque livraison |
| **Navigateur** | `tests/index.html` | mêmes tests exécutés dans Safari et Chrome | avant chaque livraison |
| **Recette manuelle** | `tests/RECETTE.md` | parcours complets, sur appareils réels et en simulation (outils de développement) | avant chaque livraison |

### 9.2 Invariants vérifiés automatiquement

- Le score final est égal à la somme des écarts du journal, et rejouer le journal deux fois donne le même état.
- Rejouer chaque événement deux fois (double appui simulé) ne change rien.
- Aucun score négatif. Aucune mise supérieure au solde.
- Aucune question répétée dans une partie. Mêmes niveaux pour toutes les unités d'un tour.
- Chaque unité a eu exactement le nombre d'occasions prévu (par exemple 5 réponses par équipe pour 2 équipes en 5 tours).
- Un Écho n'est jamais compté sur une passe, jamais en chaîne, jamais au-delà de 2 points.

### 9.3 Scénarios de référence

| # | Scénario | Attendu |
|---|---|---|
| S1 | Partie commentée du Grand Pari (`REGLES_DU_JEU.md` §6.6) | 8/7/7/5 → 21/23/20/17 → 38/36/35/33 → 35/40/40/33, victoire des Verts en D2 |
| S2 | Cas chiffré du CCH seul (Q12 à partir de 17/15/14/12) | 15/19/19/12, départage Verts–Roses |
| S3 | Écho croisé (A → B et B → A, les deux faux) | 0 et 0, aucune cascade |
| S4 | Mise de 2 avec un solde de 1 | refusée par le moteur, grisée dans l'interface |
| S5 | Rechargement après `GRID_LOCKED` et avant `REVEALED` | reprise sur « Maintenir pour révéler », aucun point crédité |
| S6 | Rechargement après `REVEALED` | scores identiques, pas de double crédit |
| S7 | Revanche | scores à zéro, jokers réinitialisés, aucune question déjà vue |
| S8 | 8 joueurs en individuel dans Tous en scène | 30 questions communes, grille de 8 lignes, 11 loges |
| S9 | Départage à 3 unités | élimination progressive, partage après 3 questions |
| S10 | 2 équipes de 4, Apéro, 5 tours | 10 questions, 5 par équipe |
| S11 | Prise de risque « Sans indice », puis rectification | total recalculé sans doublon, rectification impossible après la question suivante |
| S12 | Stock insuffisant au niveau 3 | rapport affiché, trois options proposées, aucun lancement silencieux |
| S13 | Import d'un fichier invalide | rapport ligne par ligne, banque active intacte |
| S14 | Bascule d'équipes à individuel avec 13 personnes | « Chacun pour soi » refusé avec explication |
| S15 | Vote 3/3/1/1 puis rechargement pendant la roue | même thème tiré avant et après le rechargement |
| S16 | Thème déjà joué | absent du vote suivant ; Quiz général toujours présent |
| S17 | Difficulté « Difficile » avec stock insuffisant | thèmes non proposés ; message et options |
| S18 | Loges (Tous en scène) : rechargement après 2 ouvertures | mêmes contenus, ordre de choix conservé, pas de joker en double |
| S19 | Sprint de la partie commentée (Grand Pari) | paliers 3 : Roses et Jaunes (3), Bleus (5), Verts (9) ; paliers 5 : Roses (5), Bleus (7), Jaunes (9) ; arrêt après les 10 affirmations fournies (15 au plus depuis D19) |
| S20 | Sprint : palier 5 atteint | joker choisi + mises jusqu'à 3 en manche 3, toujours plafonnées au solde |
| S21 | Jokers : Double + mise, Bouclier hors manche 3, Vol sur une unité à 0, deux jokers sur une question | 6 + mise ; Bouclier non proposé ; Vol sans effet ; second joker refusé |
| S22 | Modes à tour de rôle à 4, 8 et 12 unités | 28, 32 et 24 questions, nombre égal par unité, 3 manches votées (2 pour 12 unités) |
| S23 | Tous en scène Q14 de l'exemple (`REGLES_DU_JEU.md` §5.10) | Bleus 0, Jaunes 8, Verts 0, Roses 8 |
| S24 | Tous en scène Q25 : faux au premier buzz, juste au second | 7 barré, main aux Bleus, +3 ; Roses bloqués sans réponse possible |
| S25 | Deux buzz à 40 ms d'écart, puis à 150 ms | simultanés (question à tous, 1 pt) ; puis ordre normal |
| S26 | Réduction jouée avant Q25, puis buzz et erreur | pupitre à 2 propositions dès l'affichage ; la main passe normalement ; les autres ne voient que la proposition barrée |
| S26 bis | Écran « Joker ? » | indice affiché sans énoncé ni propositions ; fermeture à 10 s ou quand tout le monde a choisi ; « Pas de joker » par défaut ; rechargement pendant l'écran → choix déjà faits conservés |
| S27 | Deux Blocages sur la même unité | le premier compte, le second est rendu |
| S28 | Pupitre déconnecté pendant la manche 2 | pas de réponse = 0 ; retour au même siège ; partie non bloquée |
| S29 | L'hôte perd le réseau en manche 2 | pause pour tous, nouvel hôte élu, reprise sans perte de score |
| S30 | Fauteuil : corde à +5 à la 3ᵉ question du challenger | victoire immédiate ; au centre après 10 questions, le champion garde le fauteuil |

### 9.4 Recette manuelle (extrait de `tests/RECETTE.md`)

- **Appareils réels** : iPhone (Safari et app installée), Android (Chrome et app installée). Chaque compte rendu indique les modèles et versions **réellement** testés.
- **Simulation** : largeurs 320, 360, 390, 768, 1280 px ; zoom 200 % ; `prefers-reduced-motion` ; mode sombre ; réseau coupé.
- **Interruptions** : appel entrant, verrouillage, changement d'application, fermeture de l'onglet en pleine saisie de grille, mise à jour de l'application entre deux parties.
- **Publication** : site ouvert sous `/quiz-party/`, console sans erreur, hors-ligne après une première visite, version affichée.
- **Accessibilité** : VoiceOver et TalkBack sur un parcours complet, navigation au clavier sur ordinateur, contraste vérifié.
- **Combinaisons** : les 10 combinaisons mode × configuration en v1.0.0 (4 en v0.1.0, 6 en v0.2.0).

### 9.5 Compte rendu de livraison (modèle)

```
## Tests v0.X.Y
- Automatiques : 212/212 réussis (Node 22) · navigateur : Safari 18 macOS ✓, Chrome 1xx ✓
- Simulation : largeurs 320–1280 ✓ · zoom 200 % ✓ · animations réduites ✓
- Appareils réels : iPhone 13 / iOS 18.x Safari ✓ · Pixel 7 / Android 15 Chrome ✓   ← ou « non testé »
- Anomalies restantes : …
```
