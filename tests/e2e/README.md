# Parcours de bout en bout (Playwright, Python)

Ces scripts jouent des parties entières dans Chromium, comme un joueur : ils cliquent sur les boutons, prennent des captures dans /tmp/shots-*, vérifient l'absence d'erreur console et de défilement horizontal.

```bash
pip install playwright && python -m playwright install chromium   # ou Chrome du système
cd ..                                   # dossier qui contient quiz-party/
python3 -m http.server 8765 &           # le jeu est alors sur http://localhost:8765/quiz-party/
python3 quiz-party/tests/e2e/e2e.py            # Apéro et Prise de risque, 320 et 390 px
python3 quiz-party/tests/e2e/e2e_gp.py         # Le Grand Pari (ajouter « court » pour le seul cas express)
python3 quiz-party/tests/e2e/e2e_relais.py     # Contre-la-montre (pause, rechargement, départage)
python3 quiz-party/tests/e2e/e2e_duel.py       # Le Duel (2 joueurs express, 2 équipes)
python3 quiz-party/tests/e2e/e2e_fauteuil.py   # Le Fauteuil (4 joueurs : 1re partie puis défense ; 3 équipes)
python3 quiz-party/tests/e2e/e2e_editor.py     # Mes questions (écrire, exporter, réimporter, thème perso au vote)
python3 quiz-party/tests/e2e/e2e_categories.py # Catégories multiples et collections (écran 320 px, deux Apéro express filtrés)
python3 quiz-party/tests/e2e/e2e_options.py    # Réglages par mode et cartes à imprimer (nécessite pdfinfo)
python3 quiz-party/tests/e2e/e2e_a11y.py URL /chemin/axe.min.js   # Audit WCAG 2.1 AA, 2 thèmes, texte 130 % (npm install axe-core dans un dossier temporaire)
python3 quiz-party/tests/e2e/e2e_scene.py URL_DU_JEU URL_DU_SERVICE   # Tous en scène, avec « npx wrangler dev » lancé
```

Les scripts utilisent `/usr/bin/google-chrome` : adaptez `executable_path` si besoin. Ce sont des **simulations** : elles ne remplacent pas la recette sur téléphone (`tests/RECETTE.md`).
