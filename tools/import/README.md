# Importer une base de questions existante

L'import se fait **une fois, sur ordinateur**, avant de publier. Le jeu n'appelle jamais d'API : il lit des fichiers statiques.

## Prérequis

Node.js 18 ou plus. Aucune installation de paquet.

## 1. Télécharger les fichiers sources

| Source | Où | Licence |
|---|---|---|
| OpenQuizzDB | https://www.openquizzdb.org/ → téléchargements JSON des quiz francophones | CC BY-SA 4.0 (à vérifier sur chaque quiz) |
| Qulture | https://www.data.gouv.fr/datasets/corpus-de-questions-de-culture-generale-qulture → `qulture-reviewed-questions.json` | CC BY 4.0 |
| OpenTriviaQA-FR | dépôt GitHub de la version française | CC BY-SA 4.0 (à confirmer) |

Placez les fichiers dans un dossier hors du dépôt, par exemple `~/sources/oqdb/`.

## 2. Convertir

```bash
node tools/import/import.mjs --source oqdb --licence CC-BY-SA-4.0 \
  --attribution "Questions issues d'OpenQuizzDB (openquizzdb.org), adaptées pour Quiz Party" \
  --url https://www.openquizzdb.org/ ~/sources/oqdb/

node tools/import/import.mjs --source qulture --licence CC-BY-4.0 \
  --attribution "Corpus Qulture (qulture-app.com), via data.gouv.fr" \
  --url https://www.qulture-app.com/open-data/ ~/sources/qulture/qulture-reviewed-questions.json
```

Le script :

1. reconnaît les questions quelle que soit l'imbrication du fichier (niveaux « débutant / confirmé / expert » compris) ;
2. rattache chaque catégorie à un thème Quiz Party grâce à `themes-map.json` ;
3. écarte les entrées invalides (réponse introuvable, propositions identiques, « toutes ces réponses »…) ;
4. signale pour relecture les questions datées (« actuellement », « record », années récentes) ;
5. écarte les doublons, y compris avec les autres sources déjà importées ;
6. déduit le type de réponse attendue (date, nombre, lieu, personne, titre…) ;
7. écrit `data/questions/<source>/<thème>.json`, puis met à jour `index.json` et `CREDITS.md` ;
8. produit `tools/import/rapport-<source>.md`.

## 3. Relire

Ouvrez le rapport : relisez **toutes les questions signalées** et un échantillon d'au moins 10 % par thème. Corrigez directement les fichiers JSON (passez `origine.modifie` à `true` si vous retouchez un texte). Les catégories non reconnues sont listées : ajoutez-les à `themes-map.json`, puis relancez l'import.

## 4. Valider

```bash
node tools/validate-questions.mjs
```

## Obligations de licence

- Citer la source : c'est fait par `CREDITS.md` et l'écran « Crédits » du jeu.
- CC BY-SA : les fichiers de questions reprises restent sous CC BY-SA 4.0, même dans un projet non commercial.
- Ne jamais intégrer de source « NC » ou sans licence au dépôt public.
