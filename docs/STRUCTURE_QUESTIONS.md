# Quiz Party — Structure de la banque de questions

**Version du document** : 2.2-conception · 14 décembre 2026 (fin d'après-midi)
**Format** : `quiz-party/questions`, version de format **1**
**Changements** : banque alimentée par des **bases existantes** (votre décision), thèmes votables, type **Vrai/Faux** pour le Sprint, licences et crédits, objectifs de stock revus.

---

## 1. Organisation des fichiers

```
data/questions/
├── index.json                    manifeste : paquets publics à charger
├── oqdb/                         importés d'OpenQuizzDB (CC BY-SA 4.0)
│   ├── films.json  series-tv.json  musique.json  sport.json
│   ├── histoire-geo.json  sciences-nature.json  culture-generale.json  insolite.json
│   └── vrai-faux.json
├── qulture/                      importés de Qulture (CC BY 4.0)
│   └── culture-generale.json
├── otqa-fr/                      importés d'OpenTriviaQA-FR (CC BY-SA 4.0), si la licence de la version FR est confirmée
└── CREDITS.md                    sources, auteurs, licences, dates d'import
tools/import/
├── oqdb-to-quizparty.mjs         conversion OpenQuizzDB → format Quiz Party
├── qulture-to-quizparty.mjs
├── filters.mjs                   filtres de qualité (§6)
└── README.md                     procédure d'import pas à pas
```

- Le moteur ne connaît que `index.json`. Ajouter un paquet revient à déposer un fichier et à ajouter une ligne au manifeste, **sans toucher au code**.
- **Aucun appel d'API en jeu** : les bases sont converties une fois, sur ordinateur, puis livrées en fichiers statiques. Le jeu reste hors ligne, sans clé et sans dépendance.
- Les paquets privés (anecdotes de la bande) ne sont jamais dans le dépôt. Ils sont importés depuis le téléphone et stockés dans IndexedDB.

### 1.1 Manifeste `index.json`

```json
{
  "format": "quiz-party/index",
  "formatVersion": 1,
  "paquets": [
    { "fichier": "./oqdb/films.json",        "id": "oqdb-films" },
    { "fichier": "./oqdb/series-tv.json",    "id": "oqdb-series-tv" },
    { "fichier": "./oqdb/vrai-faux.json",    "id": "oqdb-vrai-faux" },
    { "fichier": "./qulture/culture-generale.json", "id": "qulture-cg" }
  ]
}
```

---

## 2. Format d'un paquet

```json
{
  "format": "quiz-party/questions",
  "formatVersion": 1,
  "paquet": {
    "id": "oqdb-films",
    "nom": "Films",
    "langue": "fr",
    "version": "1.0.0",
    "prive": false,
    "licence": "CC-BY-SA-4.0",
    "attribution": "Questions issues d'OpenQuizzDB (openquizzdb.org), adaptées pour Quiz Party",
    "sourceUrl": "https://www.openquizzdb.org/",
    "importeLe": "2026-12-20"
  },
  "questions": [
    {
      "id": "films-0001",
      "type": "qcm",
      "theme": "films",
      "sousTheme": "Animation",
      "niveau": 1,
      "question": "…",
      "choix": ["…", "…", "…", "…"],
      "solution": 2,
      "explication": "…",
      "variantes": ["…"],
      "origine": { "source": "openquizzdb", "ref": "identifiant ou titre du quiz d'origine", "modifie": true },
      "verifieLe": "2026-12-20"
    },
    {
      "id": "vf-0001",
      "type": "vf",
      "theme": "histoire-geo",
      "niveau": 1,
      "affirmation": "Le Rhône prend sa source en Suisse.",
      "solution": true,
      "explication": "Il naît du glacier du Rhône, dans le Valais.",
      "origine": { "source": "quiz-party", "modifie": false }
    }
  ]
}
```

**Compatibilité** : un fichier qui ne contient qu'un **tableau nu** de QCM, comme l'exemple du CCH, reste accepté. Il est alors traité comme un paquet privé anonyme.

### 2.1 Champs communs

| Champ | Type | Obligatoire | Règle |
|---|---|---|---|
| `id` | chaîne | ✓ | unique dans toute la banque active ; motif `^[a-z0-9-]{3,40}$` |
| `type` | `"qcm"` ou `"vf"` | ✓ (défaut `qcm`) | type de question |
| `theme` | identifiant | ✓ | l'un des thèmes du §3, ou un thème libre dans un paquet privé |
| `sousTheme` | chaîne | — | 40 caractères au plus |
| `niveau` | entier | ✓ | 1 = facile, 2 = moyen, 3 = difficile |
| `explication` | chaîne | ✓ | 10 à 200 caractères ; apporte une information (l'« anecdote » des sources) |
| `origine` | objet | ✓ pour les paquets importés | `source`, `ref` (référence dans la base d'origine), `modifie` (vrai si nous avons retouché le texte) |
| `verifieLe` | date ISO | recommandé | date du dernier contrôle |
| `tags` | tableau | — | filtres de l'éditeur |

### 2.2 Champs propres au QCM (`type: "qcm"`)

| Champ | Règle |
|---|---|
| `question` | 10 à 220 caractères, se termine par « ? » ou « : » |
| `choix` | exactement 4 chaînes non vides de 60 caractères au plus, **distinctes après normalisation** |
| `solution` | index **0 à 3** |
| `variantes` | formes acceptées à l'oral (Prise de risque « Sans indice ») |
| `oralOk` | `false` si la question ne se prête pas à une réponse orale sans choix (vaut `true` par défaut) |
| `typeReponse` | `date`, `nombre`, `lieu`, `personne`, `titre`, `mot` ou `autre` : alimente l'indice de l'écran « Joker ? » de Tous en scène (**D17, validée**). Déduit à l'import (années → `date`, chiffres → `nombre`, listes de pays et villes → `lieu`), puis vérifié ; `autre` par défaut. |

### 2.3 Champs propres au Vrai/Faux (`type: "vf"`)

| Champ | Règle |
|---|---|
| `affirmation` | 10 à 160 caractères, phrase affirmative sans négation double |
| `solution` | `true` (Vrai) ou `false` (Faux) |

Pour chaque thème et chaque niveau, la banque vise environ **50 % de Vrai et 50 % de Faux**, pour qu'on ne puisse pas gagner en répondant toujours la même chose.

---

## 3. Thèmes, vote et stock

### 3.1 Thèmes votables

| Identifiant | Libellé | Emblème |
|---|---|---|
| `films` | Films | 🎬 |
| `series-tv` | Séries TV | 📺 |
| `musique` | Musique | 🎵 |
| `sport` | Sport | 🏅 |
| `histoire-geo` | Histoire et géographie | 🌍 |
| `sciences-nature` | Sciences et nature | 🔬 |
| `culture-generale` | Culture générale | 🧠 |
| `insolite` | Insolite | 🦄 |
| *(virtuel)* `quiz-general` | **Quiz général** — toutes les questions de la banque | 🎲 |

Les catégories des bases sources sont rattachées à ces thèmes par une **table de correspondance** dans `tools/import/` (par exemple « Cinéma » → `films`, « Animaux » → `sciences-nature`, « Jeux & Consoles » → `insolite` en attendant un thème dédié). Ajouter un thème revient à ajouter une ligne et un paquet, sans toucher au moteur.

### 3.2 Règle de stock pour le vote

Un thème n'est **proposé au vote** que s'il reste, à la difficulté choisie, au moins :

- **10 QCM jamais vus dans la soirée** pour une manche de Tous en scène (ou le nombre de questions de la manche dans les modes à tour de rôle) ;
- **+ 3** de réserve pour le départage.

Avec la difficulté « Mélangé », le compte porte sur tous les niveaux. « Quiz général » est toujours disponible tant que la banque entière a du stock. Le Sprint du **Grand Pari** puise dans les `vf`, avec **15 affirmations** réservées par partie (D19).

### 3.3 Objectifs de volume

| Version | QCM | Vrai/Faux | Par thème votable (8) | Par niveau et par thème |
|---|---|---|---|---|
| v0.1.0 | **≥ 480** | — | ≥ 60 | ≥ 20 |
| v0.2.0 | **≥ 800** | **≥ 200** | ≥ 100 | ≥ 30 |
| v1.0.0 | **≥ 1 500** | ≥ 400 | ≥ 180 | ≥ 60 |

Calcul de référence : une soirée de 3 parties de Tous en scène à difficulté fixe consomme jusqu'à 9 manches × 10 = 90 QCM d'un même niveau, répartis sur 6 à 9 thèmes différents, plus 45 Vrai/Faux.

---

## 4. Sources retenues et écartées

| Source | Contenu | Licence affichée | Décision |
|---|---|---|---|
| **OpenQuizzDB** (openquizzdb.org) | Très grande base francophone, nombreuses catégories ; téléchargement JSON et CSV | Badge **CC BY-SA 4.0** sur la page de téléchargement | **Source principale.** Conversion hors ligne. À l'import du premier fichier, je vérifierai que la licence s'applique bien à chaque quiz, ainsi que la structure réelle (niveaux, propositions, anecdote). |
| **Qulture** (data.gouv.fr) | Corpus vérifié : questions, choix, réponses, explications, sources, dates de vérification ; JSON et CSV | **CC BY 4.0** | **Retenue**, mais petite (64 entrées). Les plus sûres, puisqu'elles sont sourcées et datées. |
| **OpenTriviaQA-FR** (GitHub) | Traduction française d'OpenTriviaQA | OpenTriviaQA est sous **CC BY-SA 4.0** | **À confirmer** : licence de la version française et qualité de la traduction. Utile surtout pour les Vrai/Faux. |
| QuizzAPI (quizzapi.fr) | API de questions de culture générale | aucune licence trouvée | **Écartée** pour l'instant : pas de licence connue, et un appel réseau en jeu casserait le hors-ligne. |
| Quiz API (quizapi.io) | Questions techniques (programmation), en anglais | — | **Écartée** : clé API obligatoire, hors sujet. |
| PIAF (data.gouv.fr) | Questions-réponses de compréhension de texte issues de Wikipédia | — | **Écartée** : pas de leurres, pas conçue pour le jeu. |

**Obligations de licence** :

- **CC BY** et **CC BY-SA** : citer la source, signaler les modifications. C'est le rôle des champs `paquet.attribution` et `origine.modifie`, de `CREDITS.md` et de l'écran « Crédits » de l'application.
- **CC BY-SA** : un paquet adapté doit être redistribué **sous la même licence**. Les paquets issus d'OpenQuizzDB et d'OpenTriviaQA restent donc sous CC BY-SA 4.0. Le code de l'application, distinct, peut avoir sa propre licence (D12).
- Les sources « NC » (pas d'usage commercial) ou sans licence ne sont pas intégrées au dépôt public.
- **Usage non commercial** : il ne dispense pas de ces obligations. CC BY et CC BY-SA s'appliquent à toute rediffusion, commerciale ou non, et un dépôt GitHub public en est une. Concrètement, il suffit d'un écran « Crédits » et d'une mention de licence dans les fichiers de questions (D12). Le code de l'application, lui, n'a besoin d'aucune licence.

---

## 5. Chaîne d'import (sur ordinateur, avant chaque version)

```
Téléchargement manuel (JSON/CSV) ─► conversion (tools/import/*.mjs)
   ─► rattachement aux thèmes ─► niveaux 1/2/3
   ─► filtres automatiques (§6) ─► dédoublonnage (sources + banque existante)
   ─► relecture : toutes les questions signalées + un échantillon d'au moins 10 % par thème
   ─► paquets data/questions/<source>/*.json + CREDITS.md ─► validation (§7) ─► livraison
```

- **Niveaux** : si la source a trois niveaux (par exemple débutant, confirmé, expert), ils sont repris tels quels ; sinon, niveau 2 par défaut, puis recalibrage selon les taux de réussite.
- **Vrai/Faux** : repris des sources qui en proposent ; sinon écrits à partir de faits de QCM déjà contrôlés (une affirmation vraie avec la bonne réponse, une fausse avec un leurre), puis relus.
- **Mélange des choix** : les sources fixent parfois la bonne réponse en première position. Le moteur mélange donc toujours les choix.

## 6. Filtres de qualité

Une question est **écartée automatiquement** ou **signalée pour relecture** si :

| Filtre | Action |
|---|---|
| mots datés : « actuel », « actuellement », « aujourd'hui », « en ce moment », « dernier », « record », « le plus récent » | signalée (la réponse a pu changer) |
| année récente (moins de 3 ans avant l'import) dans l'énoncé ou la réponse | signalée |
| choix identiques après normalisation, ou moins de 4 choix | écartée (ou réparée si la source a plus de 4 propositions) |
| « Toutes ces réponses », « Aucune de ces réponses », « A et B » | écartée (incompatible avec le mélange des choix) |
| énoncé de plus de 220 caractères, choix de plus de 60 | signalée (affichage) |
| quasi-doublon d'une question existante | doublon écarté, meilleure version gardée |
| contenu blessant (liste de mots) | écartée |
| paroles de chanson ou longue citation d'une œuvre protégée | écartée |

**En jeu** : un bouton « ⚑ Contester » sur l'écran de correction écarte la question sur ce téléphone et la note dans un rapport exportable. Je corrige la banque à la version suivante.

---

## 7. Validation à l'import dans l'application

L'import se fait en deux temps : **analyse**, puis **application**. La banque active n'est jamais modifiée si l'analyse contient une erreur bloquante.

| Contrôle | Gravité | Message type |
|---|---|---|
| JSON illisible | bloquant | « Fichier illisible ligne 42, colonne 7 : virgule manquante ? » |
| Format inconnu ou version de format trop récente | bloquant | « Format 2 non pris en charge. Mettez à jour Quiz Party. » |
| Champ obligatoire absent ou vide | bloquant pour l'entrée | « Question n°12 (`films-0012`) : explication manquante » |
| `niveau` hors de 1 à 3 ; `solution` hors de 0 à 3 (QCM) ou non booléenne (VF) ; nombre de choix différent de 4 | bloquant pour l'entrée | « … `solution` vaut 4, attendu 0 à 3 » |
| Choix identiques après normalisation | bloquant pour l'entrée | « … choix 2 et 4 identiques » |
| `id` déjà présent | bloquant pour l'entrée | « … identifiant déjà utilisé » |
| Quasi-doublon | avertissement | « … ressemble à `films-0044` » |
| Thème sous le seuil de stock (§3.2) | avertissement | « Séries TV, niveau 3 : 8 questions, il en faut 13 pour être proposé au vote » |
| Licence absente dans un paquet public | avertissement | « Paquet sans licence : il sera traité comme privé » |

Le rapport affiche par exemple « 118 valides, 2 refusées, 3 avertissements », avec [Importer les 118 valides] et [Annuler]. Les textes sont toujours affichés en texte brut.

---

## 8. Import et export CSV

Encodage UTF-8 avec BOM, séparateur `;` (détection automatique de `,`). La colonne `bonne_reponse` contient **toujours la bonne réponse en clair**, suivie des trois leurres : il n'y a donc aucun index à saisir.

```csv
type;id;theme;sous_theme;niveau;question_ou_affirmation;bonne_reponse;leurre_1;leurre_2;leurre_3;explication;variantes
qcm;histoire-geo-0001;histoire-geo;Capitales;1;Quelle ville est la capitale du Portugal ?;Lisbonne;Porto;Faro;Braga;Lisbonne se situe sur l'estuaire du Tage.;Lisboa
vf;vf-0001;histoire-geo;Fleuves;1;Le Rhône prend sa source en Suisse.;VRAI;;;;Il naît du glacier du Rhône, dans le Valais.;
```

Pour un Vrai/Faux, `bonne_reponse` vaut `VRAI` ou `FAUX` et les leurres restent vides. `variantes` : valeurs séparées par `|`.

**Implémenté en v0.7.0** (`js/questions/csv.js`), identique au `questions.csv` de la base de questions, plus deux colonnes facultatives propres au jeu : `type_reponse` et `oral_ok` (`oui` / `non`). À la lecture :

- séparateur `;`, `,` ou tabulation détecté sur la première ligne ; guillemets et retours à la ligne dans les cellules acceptés ;
- en-têtes avec ou sans accents, et quelques synonymes (`question`, `réponse`, `leurre 1`, `difficulté`…) ;
- `theme` : identifiant ou libellé d'un thème du jeu (« Films »), sinon **thème perso** (`perso-…`) qui garde son libellé ;
- `niveau` : 1, 2, 3 ou facile, moyen, difficile ; `type` et `id` facultatifs (déduits ou créés) ;
- chaque ligne refusée est signalée avec son **numéro de ligne**, les autres sont importées après confirmation.

À l'export, un thème perso est écrit par son libellé, pour qu'il survive à l'aller-retour.

---

## 9. Paquets privés et éditeur (v0.7.0)

Écran **Mes questions** (accueil ou Réglages) : paquets privés, écriture et modification de QCM et de Vrai/Faux, **thèmes perso** (« Notre bande », « Famille Martin »), validation avec messages en clair, détection d'un énoncé déjà présent dans la banque, recherche dans un paquet, import JSON ou CSV (un paquet déjà présent est remplacé après confirmation), export JSON ou CSV, modèle CSV téléchargeable.

- Un thème perso est **proposé au vote** comme les autres dès qu'il a assez de questions pour une manche (environ 10, davantage en Mélangé ou à beaucoup de joueurs). Son libellé est déclaré dans `paquet.themes` (`{ "perso-notre-bande": { "label": "Notre bande", "icon": "⭐" } }`).
- Stockage dans IndexedDB uniquement, jamais dans le dépôt public ; inclus dans la sauvegarde exportée. « Effacer la soirée » les conserve, « Tout effacer » les supprime (D3).

## 10. Historique et anti-répétition

Une question n'est jamais répétée dans une partie. Pendant la soirée, elle n'est reprise qu'avec accord explicite. D'une soirée à l'autre, le tirage privilégie les questions jamais vues, puis les plus anciennes. Il en va de même pour les Vrai/Faux.

## Catégories et collections (v1.0.0-rc.2, base v1.2.0)

`data/questions/categories.json` vient de la base (`tools/categories.py`). Chaque question a une **catégorie principale**, déduite de son couple thème × sous-thème (`categories[].sousThemes`), et parfois une ou deux **catégories secondaires** (`secondaires` : identifiant de question → catégories). Les **collections** (`collections[]`, avec la liste des identifiants) servent aux soirées à thème.

Règle de tirage : une question est jouable si au moins une de ses catégories est active ; une collection choisie restreint en plus le tirage à ses questions. Dans les réglages, une catégorie désactivée est notée `cat:<id>` et la collection choisie `col:<id>`, dans `themesOff`. Format détaillé : `DICTIONNAIRE_DONNEES.md` de la base.
