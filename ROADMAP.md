# Quiz Party — Feuille de route

**Version du document** : 2.7 · 18 décembre 2026 (v1.0.0-rc.2)
Chaque version livrée = archive `quiz-party-vX.Y.Z.zip` complète (sources, ressources, questions, tests, README, CHANGELOG, ROADMAP) + compte rendu de tests qui distingue simulations et appareils réels.

Légende : **[DEMANDE]** version ou contenu demandé · **[RECO]** jalon intermédiaire recommandé · **(Dx)** décision.

---

## Vue d'ensemble

```
v0.0  Conception ──► D1–D19 tranchées ; D4 considérée validée ; plus de décision bloquante
v0.1.0  Socle + Apéro + Prise de risque · 30 questions, vote, difficulté · ≥ 480 QCM importés        [DEMANDE]
v0.2.0  Le Grand Pari (un téléphone) · ≥ 800 QCM + 200 V/F                                           [DEMANDE, adapté]
v0.3.0  Module connecté (Cloudflare) : Tous en scène sur smartphones + vote sur smartphones          [DEMANDE]
v0.4.0  Contre-la-montre                                                                             [RECO]
v0.5.0  Le Duel (D14)                                                                                [LIVRÉ]
v0.6.0  Le Fauteuil classique (D18) · Sprint à 15 (D19)                                              [LIVRÉ]
v0.7.0  Éditeur, CSV, paquets privés, thèmes perso au vote                                           [LIVRÉ]
v0.8.0  Réglages par mode (longueur, durées, barèmes, thèmes) · cartes à imprimer                   [LIVRÉ]
v0.9.0  Thème clair, taille du texte, audit d'accessibilité, statistiques de soirée                  [LIVRÉ]
v1.0.0-rc.1  Base v1.1.0 (10 000 entrées) · 46 catégories au choix · mode développeur et banc        [LIVRÉ]
v1.0.0-rc.2  Base v1.2.0 · 103 catégories, catégories multiples, 16 collections (soirées à thème)    [LIVRÉ]
v1.0.0  Six modes · ≥ 1 500 QCM · recette complète                                                   [DEMANDE]
Après v1.0.0 : blind test, duels                                                     [DEMANDE : à envisager]
```

---

## État au 17 décembre 2026

- v0.1.0 et v0.1.1 livrées (Apéro, Prise de risque, fichier de test autonome).
- v0.2.0 livrée : Le Grand Pari. Reste du lot v0.2.0 : cartes imprimables.
- **v0.3.0 livrée : Tous en scène sur smartphones**, avec le service Cloudflare (`service-live/`). À faire de votre côté : déployer le service (10 min), puis une soirée test sur de vrais téléphones. Reporté : vote sur smartphones dans les modes à un seul téléphone.
- **v0.4.0 livrée : Contre-la-montre.**
- **v0.5.0 livrée : Le Duel** ; v0.5.1 : banque `quiz-party-database` v1.0.0-rc.2 (3 220 QCM, 628 V/F).
- **v0.6.0 livrée : Le Fauteuil classique** (D18) et Sprint à 15 affirmations (D19). Les six modes prévus pour la v1.0.0 sont jouables.
- **v0.6.1 : banque `quiz-party-database` v1.0.0-rc.3** (3 741 QCM, 675 V/F, 123 sous-thèmes). L'objectif v1.0.0 (≥ 1 500 QCM, ≥ 400 V/F) est atteint en volume ; reste la relecture humaine.
- **v0.7.0 livrée : Mes questions** (éditeur, thèmes perso proposés au vote, import et export CSV et JSON).
- **v0.8.0 livrée : réglages par mode** (longueur, durées, barèmes, thèmes autorisés) **et cartes à imprimer** du Grand Pari.
- **v0.9.0 livrée : thème clair, taille du texte, audit d'accessibilité automatisé (aucune violation WCAG 2.1 AA), statistiques de soirée.**
- **v1.0.0-rc.1 livrée : base v1.1.0 (10 000 entrées), choix parmi 46 catégories, mode développeur avec banc de validation de l'échantillon (400 questions).**
- Prochaines étapes : **validation de l'échantillon entre collègues** (banc, 12 défauts critiques au plus), relecture des entrées `connaissance-ia`, déploiement du service 0.4.0 pour les téléphones, puis **recette sur iPhone et Android réels** (`tests/RECETTE.md`) ; la v1.0.0 sera publiée après cette recette.

## v0.1.0 — Le socle

| Lot | Contenu |
|---|---|
| Coquille | `index.html`, design system, routeur, version affichée, réglages son et animations, `.nojekyll`, écran « Crédits » |
| Personnes et équipes | liste de la soirée, noms par défaut, doublons, mélange équilibré, échanges, porte-parole tournant, compositions |
| Moteur | journal idempotent, machine à étapes, rng avec graine, chrono, départage ordinaire, plan de 30 questions arrondi au nombre d'unités, 3 manches |
| Vote et difficulté | vote du thème avant chaque manche (main levée ou Urne, roue en cas d'égalité) ; Facile / Moyen / Difficile / Mélangé |
| Modes | **Apéro**, **Prise de risque** |
| Banque | import d'OpenQuizzDB et de Qulture (`tools/import/`) : ≥ 480 QCM sur 8 thèmes + Quiz général, filtres, `CREDITS.md`, bouton « Contester » |
| Sauvegarde, PWA, podium | IndexedDB, reprise, deux niveaux d'effacement (D3), export de sauvegarde, hors-ligne, revanche, victoires par composition |
| Tests | S10–S17, S22, propriétés, `tests/index.html`, `RECETTE.md` |

## v0.2.0 — Le Grand Pari

| Lot | Contenu |
|---|---|
| **Le Grand Pari** | 3 × 10 questions aux doigts (1, 2, 3 points + mise) ; jokers Écho, Double, Bouclier, Vol annoncés après la lecture (D1) ; **Sprint Vrai/Faux** avant Q22 avec paliers 3 et 5 et Mise royale ; départage commun ; correction après révélation (D2) |
| Commun | lecteur tournant, grilles, maintien pour révéler, rideau, roue, classement animé, cartes imprimables, mode Urne |
| Banque | ≥ 800 QCM et ≥ 200 Vrai/Faux |
| Tests | S1–S9, S19–S21, reprise en pleine saisie, revanche avec jokers réinitialisés |

**Critères de sortie** : partie commentée du Grand Pari rejouée à l'identique ; soirée test à 8 en 4 binômes ; iPhone et Android réels.

## v0.3.0 — Module connecté : Tous en scène

| Lot | Contenu |
|---|---|
| Service | Worker Cloudflare + Durable Object par salon (dossier `service-live/`), offre gratuite (D7) ; salon éphémère effacé en fin de partie |
| Rejoindre | QR code et code de 4 lettres, choix du siège, reconnexion au même siège, Screen Wake Lock |
| Vote sur smartphones | une voix par appareil, repli automatique à main levée |
| Tous en scène | un smartphone par unité, **sans écran partagé** (D16) ; hôte = premier pupitre ; 2 jokers de chaque type au départ (D15) ; Loges avant Q12 ; réponses secrètes sur pupitre ; **bonus de rapidité** +3 / +2 / +1 en manche 2 ; **buzzer** en manche 3 (5 s, main passée une fois) ; écran « Joker ? » de 10 s avec indice et choix secrets, Réduction à 2 propositions ; ex æquo à moins de 100 ms ; synchronisation d'horloge pour l'affichage du TOP |
| Coupures | pause pour tous si le service ou l'hôte décroche, élection d'un nouvel hôte, reprise sans perte de score ; un pupitre absent marque 0 sans bloquer la partie |
| Tests | S23–S29, double buzz, coupure et reconnexion, 4G et Wi-Fi, iPhone qui verrouille l'écran |

## v0.4.0 — Contre-la-montre [LIVRÉ]

Relais de 45 s, 10 questions au plus, question interrompue comptée comme passée (D6).

## v0.5.0 — Le Duel [LIVRÉ] · v0.6.0 — Le Fauteuil classique [LIVRÉ, D18]

Duel à deux (D14). Fauteuil dès 3 unités : qualifications en Duo / Carré / Cash, barrage en Cash, finale du Duel, champion conservé pendant la soirée (règne), qui lit et valide pendant les qualifications, choisit les thèmes et garde le Fauteuil en cas d'égalité. « La Corde » est abandonnée.

## v0.7.0 — Questions maison [LIVRÉ]

Éditeur, paquets privés et thèmes perso proposables au vote, import et export CSV (QCM et Vrai/Faux) et JSON. Reporté : calibrage des niveaux à partir des réponses (demande des statistiques de jeu).

## v0.8.0 — Finitions de soirée [LIVRÉ]

Cartes imprimables du Grand Pari (1 à 4, Vrai/Faux, passe, jokers et mises), réglages par mode (longueur, durées, barèmes, thèmes autorisés) dans « Personnaliser ». Reporté : vote sur smartphones pour les modes à un seul téléphone (attend le déploiement du service).

## v0.9.0 — Accessibilité et confort [LIVRÉ]

Thème clair, taille du texte, audit automatisé (axe-core, WCAG 2.1 AA) sans violation, statistiques de soirée. À faire sur appareils : essai réel avec VoiceOver et TalkBack (l'audit automatisé ne le remplace pas).

## v1.0.0 — Version complète

Six modes dans les deux configurations (12 combinaisons), ≥ 1 500 QCM et ≥ 400 Vrai/Faux contrôlés, thème clair, audit d'accessibilité, recette complète sur appareils réels.

## Après v1.0.0

- **Blind test** : extraits originaux ou sous licence libre, ou « fredonné par le lecteur ».
- **Duels**.

---

## Risques suivis

| Risque | Effet | Parade |
|---|---|---|
| Réseau faible pendant Tous en scène | rapidité injuste, coupures | ex æquo à moins de 100 ms, alerte de latence, pause et reprise ; sans réseau, jouer au Grand Pari |
| Erreurs dans les bases importées | contestations | filtres, relecture, bouton « Contester » |
| Licence mal respectée | retrait de contenu | écran « Crédits », mention CC BY-SA sur les fichiers (D12) |
| Partie de 45 à 50 minutes trop longue | lassitude | Partie express de 12 questions |
| 8 jokers de départ trop nombreux (D15) | parties chaotiques | réglage `jokers.start` ajustable après la soirée test |
| Effacement des données par iOS | perte des victoires | `storage.persist`, export de sauvegarde |
