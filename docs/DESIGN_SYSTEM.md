# Quiz Party — Design system, parcours et écrans

**Version du document** : 2.4-conception · 14 décembre 2026 (15 h) — Tous en scène sur pupitres uniquement, sans écran partagé
**Statut** : direction « Plateau de nuit » proposée, à valider (décision D4).

---

## 1. Identité « Plateau de nuit »

### 1.1 Intention

Le salon devient un plateau de prime time : fond nuit profonde, **faisceau de projecteur** qui désigne toujours qui a la main, chiffres énormes et révélations en rideau. L'identité est originale : pas de logo, de forme, de jingle ni de palette empruntés à une émission ou à une application existante. On évite en particulier le code « quatre formes colorées » des quiz en ligne.

- **Promesse** : *« Le plateau, c'est chez vous. »*
- **Trois éléments signature** :
  1. **Le Projecteur** : un disque de lumière dorée qui se pose sur l'unité qui a la main (passage de main, lecteur, vainqueur).
  2. **Le Rideau** : deux panneaux qui s'écartent à la révélation de la solution.
  3. **Les Mains** : les propositions sont numérotées par des pictogrammes de doigts levés (☝ 1, ✌ 2, trois doigts, quatre doigts), qui reprennent le geste de Tous en scène.

### 1.2 Logotype

- Mot-symbole **QUIZ PARTY** en Unbounded Black, capitales, interlettrage serré.
- Le **Q** est un disque de projecteur dont la queue forme un faisceau oblique.
- Déclinaisons : horizontale (accueil), carrée « Q » (icône PWA 192/512 px, version masquable), monochrome.

### 1.3 Ton

Une voix d'animateur bienveillant, qui vouvoie la tablée et tutoie l'équipe désignée. Les phrases sont courtes et vivantes, sans ironie blessante envers les perdants.

| Situation | Texte |
|---|---|
| Passage de main | « Lumière sur les Verts ! » |
| Signal | « 3… 2… 1… MONTREZ ! » |
| Mises | « Faites vos jeux… MISEZ ! » |
| Bonne réponse | « ✓ Juste ! » |
| Erreur | « ✗ Raté… » |
| Passe | « ↷ Passe » |
| Mise perdue | « ✗ Mise envolée : −2 » |
| Bascule au classement | « Changement de leader ! » |
| Égalité | « ÉGALITÉ ! Place au départage. » |
| Victoire | « Les Verts prennent la lumière ! » |

---

## 2. Fondations (design tokens)

### 2.1 Couleurs

Thème sombre par défaut, pensé pour la faible lumière. Contrastes calculés selon la formule WCAG 2.x.

| Jeton | Valeur | Usage | Contraste sur `--bg` |
|---|---|---|---|
| `--bg` | `#120E24` | fond « nuit de plateau » | — |
| `--surface-1` | `#1E1840` | cartes | — |
| `--surface-2` | `#2A2258` | cartes surélevées, grille | — |
| `--line` | `#3D3478` | séparateurs, contours | — |
| `--text` | `#F6F3FF` | texte principal | 17,2:1 |
| `--text-muted` | `#BDB6E0` | texte secondaire | 9,8:1 |
| `--spot` | `#FFC93C` | projecteur, bouton principal | 12,3:1 |
| `--on-spot` | `#1A1300` | texte sur bouton principal | 12,0:1 sur `--spot` |
| `--ok` | `#35D07F` | ✓ Juste (toujours avec mot et icône) | 9,4:1 |
| `--ko` | `#FF6B81` | ✗ Raté, mise perdue | 6,9:1 |
| `--pass` | `#A9A3CC` | ↷ Passe | 7,9:1 |

**Équipes** : couleur + emblème + nom, jamais la couleur seule.

| Équipe | Couleur | Emblème | Contraste sur `--surface-2` |
|---|---|---|---|
| Bleus | `#4FA8FF` | ★ étoile | 5,7:1 |
| Oranges | `#FF8F40` | ▲ triangle | 6,3:1 |
| Verts | `#9BE15D` (vert-anis, distinct de `--ok`) | ◆ losange | 9,1:1 |
| Roses | `#FF7EB6` | ♥ cœur | 6,1:1 |
| Jaunes | `#FFE066` | ● disque | 11,0:1 |
| Violets | `#B79BFF` | ✦ éclat | 6,2:1 |

Chaque couleur atteint au moins 4,5:1 sur toutes les surfaces. Les emblèmes ont des silhouettes distinctes, reconnaissables en niveaux de gris et pour les principales formes de daltonisme.

**Avatars individuels** : initiales sur une pastille colorée + un pictogramme parmi 12 (micro, étoile, éclair, fusée…), générés en SVG à partir du prénom. Ils sont modifiables d'une pression.

### 2.1 bis Thème clair « Plateau de jour » et taille du texte (v0.9.0)

Réglages → Apparence : **Auto** (suit le téléphone, par défaut), **Sombre** ou **Clair**. Le thème clair redéfinit les jetons sous `html[data-theme="light"]` (`css/tokens.css`) :

| Jeton | Sombre | Clair |
|---|---|---|
| `--bg` / `--surface-1` / `--surface-2` | #120E24 / #1E1840 / #2A2258 | #F5F2FC / #FFFFFF / #ECE7FA |
| `--text` / `--text-muted` | #F6F3FF / #BDB6E0 | #17112F / #4E4672 |
| `--spot` (fonds, boutons) | #FFC93C | #FFC93C |
| `--spot-text` (liens, avertissements) | #FFC93C | #7A4E00 |
| `--ok` / `--ko` / `--pass` | #35D07F / #FF6B81 / #A9A3CC | #11743F / #B3172F / #5E5785 |

Les emblèmes d'équipe reçoivent un contour (`--emblem-stroke`) en thème clair pour que les couleurs pâles restent visibles. **Taille du texte** : A (100 %), A+ (115 %), A++ (130 %), appliquée à la racine ; toutes les tailles sont en `rem`. Vérifié sans défilement horizontal à 320 px.

**Audit automatisé** (`tests/e2e/e2e_a11y.py`, axe-core, WCAG 2.1 A et AA) : 21 écrans par thème, aucune violation ; toutes les cibles tactiles mesurent au moins 44 px (une case à cocher compte avec sa ligne entière).

### 2.2 Typographie

Les polices sont auto-hébergées en woff2, sous-ensemble latin étendu, sous licence SIL OFL. Aucun appel externe.

| Rôle | Police | Taille (`clamp`) |
|---|---|---|
| Logo, titres d'écran, chiffres géants | **Unbounded** 700–900 | 28 → 40 px ; chiffres 64 → 120 px |
| Énoncé de question | **Atkinson Hyperlegible Next** 700 | 22 → 30 px (jamais moins de 20 px) |
| Propositions, boutons | Atkinson Hyperlegible Next 700 | 18 → 22 px |
| Texte courant | Atkinson Hyperlegible Next 400 | 16 → 18 px |
| Scores | Unbounded 800, chiffres tabulaires | 20 → 32 px |

Le texte utilise des unités `rem` et le zoom n'est jamais bloqué (`user-scalable` reste autorisé).

### 2.3 Espaces, formes, profondeur

- Grille de 4 px. Espacements : 4, 8, 12, 16, 24, 32, 48.
- Rayons : 12 px pour les boutons, 20 px pour les cartes, 999 px pour les pastilles.
- Profondeur : pas d'ombre portée grise, mais un **halo** (`box-shadow` coloré à faible opacité). Le halo doré `--spot` est réservé à l'élément actif.
- Zones de sécurité : `padding: max(16px, env(safe-area-inset-*))`.

### 2.4 Mouvement

| Animation | Durée | Avec « Réduire les animations » |
|---|---|---|
| Changement d'écran (balayage du projecteur) | 280 ms | fondu de 120 ms |
| Révélation (rideau) | 600 ms | apparition directe |
| Bascule du classement (lignes qui glissent) | 700 ms | réordonnancement instantané + mention « ↑ 2 places » |
| Signal « MONTREZ ! » (flash) | 400 ms | aplat fixe d'une seconde, sans clignotement |
| Chrono (anneau) | continu | anneau conservé, sans pulsation |

Le réglage suit `prefers-reduced-motion` et peut être forcé dans les réglages. Aucun clignotement ne dépasse 3 éclats par seconde.

### 2.5 Son et vibration

Le son est **coupé par défaut**. Tous les sons sont **synthétisés en direct** (Web Audio), donc originaux, légers et disponibles hors ligne.

| Son | Construction |
|---|---|
| Jingle d'ouverture | arpège montant de 4 notes + accord tenu |
| Tic du chrono | clic bref sur les 5 dernières secondes |
| « MONTREZ ! » | coup de gong synthétique (sinus grave + harmoniques) |
| Révélation | court roulement (bruit filtré) puis accord |
| Juste / Raté | deux notes montantes / deux notes descendantes douces |
| Bascule | souffle filtré balayé |

Vibration : uniquement sur Android, en bonus du signal. Safari iOS ne la prend pas en charge. **Toute information sonore a un équivalent visuel.**

---

## 3. Composants

| Composant | Spécification |
|---|---|
| **Bouton principal** | Hauteur 56 px, pleine largeur, fond `--spot`, texte `--on-spot`. Un seul par écran, en bas, à portée du pouce. |
| **Bouton secondaire** | 48 px, contour `--line`, texte `--text`. |
| **Bouton de choix (Apéro, Risque)** | Au moins 64 px de haut, pleine largeur, pictogramme de doigts + numéro + texte. Désactivé après une pression (anti double appui), puis état « verrouillé ». |
| **Bouton « Passer »** | Séparé des choix par 24 px et placé à part, en style secondaire. |
| **Maintenir pour révéler** | Bouton à remplissage progressif sur 1 s. Accessible au clavier (Entrée maintenue ou double confirmation) et pour les lecteurs d'écran (« Révéler la solution, confirmer »). |
| **Stepper** | [−] valeur [+], cibles de 48 × 48 px. |
| **Pastille d'unité** | Emblème + nom + score, halo doré si l'unité a la main. |
| **Grille de saisie** | Une ligne par unité et 5 boutons de 48 × 48 px : [1][2][3][4][↷]. **À moins de 360 px de large, le nom passe au-dessus des boutons** (5 × 48 + 4 × 4 = 256 px, ce qui tient dans 320 − 2 × 16). Après une saisie, le focus descend à la ligne suivante. |
| **Grille de mises** | Même gabarit avec [0][1][2]. 0 est pré-rempli et les mises supérieures au solde sont grisées avec la mention « solde 1 ». |
| **Chrono** | Anneau + secondes en chiffres. Texte « Temps écoulé » à zéro. |
| **Bandeau** | Message temporaire en haut (« Correction : Jaunes 2 → 3 », « Partie temporaire : stockage indisponible »). |
| **Barre de partie** | Toujours visible : mode · manche/tour · question n/N · lecteur ou unité qui a la main. Accès « ⏸ Pause » et « ⚙ ». |

---

## 4. Carte des parcours

```
Accueil ─┬─ Reprendre ───────────────────────────────► étape sauvegardée (après « Reprendre »)
         ├─ Nouvelle soirée ─► Qui joue ? ─► Équipes ─► Mode ─► Explication ─► Partie ─► Podium
         └─ Apéro express ─────────────────────────────────────► Explication ─► Partie ─► Podium
                                                                                          │
Podium ─┬─ Revanche ───────────────────────────────────────────► Partie (scores à zéro)  │
        ├─ Changer de mode ─► Mode (configuration modifiable, prénoms conservés)         │
        └─ Refaire les équipes ─► Équipes ─► Mode ◄──────────────────────────────────────┘

Partie (modes à tour de rôle) :  Passage de main ─► [Aide] ─► Question ─► [Validation orale] ─► Correction ─┐
                                        ▲────────────────────────────────────────────────────────────────┘
Mode ─► Difficulté ─► Explication ─► VOTE du thème (manche 1) ─► Partie

Partie (Tous en scène) : Annonce de manche ─► [Mises (M3)] ─► Question ─► Jokers ? ─► Réflexion
                         ─► MONTREZ ! ─► Grille ─► Révéler ─► Correction ─► … Q10 ─► Classement
                         ─► VOTE (M2) ─► Q11 ─► LES LOGES ─► Q12 … Q20 ─► Classement
                         ─► VOTE (M3) ─► Q21 ─► SPRINT VRAI/FAUX ─► Q22 … Q30 ─► (Départage) ─► Podium
Partie (modes à tour de rôle) : VOTE avant chaque manche, puis la boucle de passage de main
```

---

## 5. Écrans clés (croquis à 320–360 px)

Les croquis sont schématiques ; ▓ désigne le bouton principal.

> **Correspondance v2.2** : les écrans 5.10 à 5.16 (lecteur, jokers annoncés à voix haute, signal « MONTREZ ! », grille, révélation, mises, Sprint) sont ceux du **Grand Pari**. Tous en scène se joue **uniquement sur les pupitres**, sans écran partagé (§5.18 à 5.21). Le Fauteuil est au §5.23.

### 5.1 Démarrage pour 4 binômes : moins d'une minute

| Étape | Action | Pressions | Temps estimé |
|---|---|---|---|
| Accueil | Nouvelle soirée | 1 | 2 s |
| Qui joue ? | En équipes ; joueurs 8 ; équipes 4 | 3–5 | 5 s |
| Prénoms (facultatif) | 8 prénoms au clavier, avec « Suivant » qui enchaîne les champs | — | 25–30 s |
| Équipes | Mélanger (+ un échange éventuel) | 1–3 | 4 s |
| Mode | Tous en scène | 1 | 2 s |
| Explication | C'est parti | 1 | 3 s |
| **Total** | | **7 à 11** | **≈ 45 s** (≈ 15 s sans prénoms) |

### 5.2 Accueil

```
┌────────────────────────────────────┐
│ 🔇 Ambiance        v0.2.0    ⚙    │
│                                    │
│            ◉╱ QUIZ PARTY           │
│     Le plateau, c'est chez vous.   │
│                                    │
│ ┌────────────────────────────────┐ │
│ │ ▶ Reprendre la partie          │ │
│ │   Tous en scène · Manche 2 ·   │ │
│ │   Q16 · saisie en cours (2/4)  │ │
│ └────────────────────────────────┘ │
│ ▓▓▓▓▓▓▓▓ ✚ Nouvelle soirée ▓▓▓▓▓▓▓ │
│ [ ⚡ Apéro express · 3 tours     ] │
│                                    │
│   Règles · Questions · Données     │
└────────────────────────────────────┘
```
« Nouvelle soirée » demande une confirmation si une soirée existe : « Les résultats de la soirée en cours seront effacés. »

### 5.3 Qui joue ?

```
┌────────────────────────────────────┐
│ ←  Qui joue ?                 1/3  │
│ ┌───────────────┬────────────────┐ │
│ │ Chacun p. soi │▓ En équipes ▓▓▓│ │
│ └───────────────┴────────────────┘ │
│ Joueurs        [ − ]   8   [ + ]   │
│ Équipes        [ − ]   4   [ + ]   │
│                                    │
│ Prénoms (facultatif)               │
│ 1 [Léa          ] 2 [Malik       ] │
│ 3 [Inès         ] 4 [Tom         ] │
│ 5 [Chloé        ] 6 [Yanis       ] │
│ 7 [Sarah        ] 8 [Hugo        ] │
│ ⚠ « léa » et « Léa » : doublon     │
│                                    │
│ ▓▓▓▓▓▓▓ Mélanger les équipes ▓▓▓▓▓ │
└────────────────────────────────────┘
```
À 320 px, les champs passent sur une seule colonne. Les doublons sont signalés par un mot et une icône, pas seulement par une couleur.

### 5.4 Équipes

```
┌────────────────────────────────────┐
│ ←  Équipes                    2/3  │
│ Touchez deux prénoms pour échanger │
│ ┌─────────────────┐┌─────────────┐ │
│ │ ★ Bleus         ││ ◆ Verts     │ │
│ │  Léa   · Malik  ││  Inès · Tom │ │
│ └─────────────────┘└─────────────┘ │
│ ┌─────────────────┐┌─────────────┐ │
│ │ ♥ Roses         ││ ● Jaunes    │ │
│ │  Chloé · Yanis  ││ Sarah · Hugo│ │
│ └─────────────────┘└─────────────┘ │
│ [ ↻ Remélanger ]  [ ✎ Noms ]       │
│ ▓▓▓▓▓▓▓▓▓▓▓ Choisir le mode ▓▓▓▓▓▓ │
└────────────────────────────────────┘
```

### 5.5 Choix du mode et vérification du stock

```
┌────────────────────────────────────┐
│ ←  Quel jeu ?                 3/3  │
│ ┌────────────────────────────────┐ │
│ │ 🎭 TOUS EN SCÈNE      ≈ 45 min │ │
│ │ Même question pour tous, jokers│ │
│ │ Loges, Sprint, paris · 30 q.   │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ 🥂 APÉRO               ≈ 25 min │ │
│ │ 7 tours · 28 questions         │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ 🎲 PRISE DE RISQUE     ≈ 30 min │ │
│ └────────────────────────────────┘ │
│ [ Personnaliser ▾ ] thèmes, tours…  │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓ Jouer ▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │
└────────────────────────────────────┘
```
Si le stock manque : « Difficile : seuls 2 thèmes ont assez de questions pour le vote. » avec trois choix : [Passer en Mélangé] [Partie express de 12 questions] [Reprendre des questions déjà vues].

### 5.5 bis Difficulté

```
┌────────────────────────────────────┐
│ ←  Quelle difficulté ?             │
│ [ ● Facile      niveau 1         ] │
│ [ ●● Moyen      niveau 2         ] │
│ [ ●●● Difficile niveau 3         ] │
│ [▓🎲 Mélangé    au hasard ▓▓▓▓▓▓▓] │ ← pré-sélectionné
│ 30 questions · 3 manches votées    │
│ ▓▓▓▓▓▓▓▓▓▓▓▓ Continuer ▓▓▓▓▓▓▓▓▓▓▓ │
└────────────────────────────────────┘
```
Le niveau est indiqué par des points (●, ●●, ●●●), pas seulement par une couleur. Le dernier choix est mémorisé.

### 5.5 ter Vote du thème (téléphone partagé)

```
┌────────────────────────────────────┐
│ MANCHE 2 · Quel thème ?            │
│ Levez la main pour votre thème !   │
│ ☝ 1 🌍 Histoire et géo  [−] 4 [+]  │
│ ✌ 2 🎵 Musique          [−] 2 [+]  │
│ 3 🔬 Sciences et nature [−] 1 [+]  │
│ 4 🎲 Quiz général       [−] 1 [+]  │
│ 8 voix sur 8 personnes ✓           │
│ ▓▓▓▓▓▓▓▓▓▓ Valider le vote ▓▓▓▓▓▓▓ │
│ [ Voter en secret (Urne) ]         │
│ [ Voter sur vos smartphones ⌁ ]    │ ← D10 (v0.3.0)
└────────────────────────────────────┘
```
- En cas d'égalité, une **roue** à 2 à 4 secteurs (emblème + nom) tourne 2 s, puis s'arrête sur le thème tiré. Avec « Réduire les animations », le résultat s'affiche directement avec la mention « Tirage au sort ».
- Le compteur « 8 voix sur 8 » prévient d'un oubli. On peut valider avec moins de voix (abstention).
- **Vote sur smartphones (D10)** : l'écran affiche un QR code et un code de 4 lettres. Chaque personne vote sur son téléphone, et le compteur se remplit en direct. Au bout de 30 s, ou quand tout le monde a voté, le résultat s'affiche.

### 5.6 Passage de main (modes à tour de rôle)

```
┌────────────────────────────────────┐
│ Apéro · Tour 2/5          ⏸   ⚙   │
│                                    │
│              ◉ ◉ ◉                 │
│       LUMIÈRE SUR LES VERTS !      │
│             ◆ Verts                │
│      Porte-parole : Tom            │
│      Score : 3 pts                 │
│                                    │
│  Passez le téléphone, sans regarder│
│                                    │
│ ▓▓▓▓▓▓▓▓▓▓▓▓ Prêts ! ▓▓▓▓▓▓▓▓▓▓▓▓▓ │
└────────────────────────────────────┘
```

### 5.7 Question (Apéro)

```
┌────────────────────────────────────┐
│ ◆ Verts · Tom · Tour 2/5 · 3 pts   │
│ Monde · niveau 1                   │
│                                    │
│ Quelle ville est la capitale       │
│ du Portugal ?                      │
│                                    │
│ [ ☝ 1  Porto                     ] │
│ [ ✌ 2  Lisbonne                  ] │
│ [ 𝟹 3  Faro                      ] │
│ [ 𝟺 4  Braga                     ] │
│                                    │
│            [ ↷ Passer ]            │
└────────────────────────────────────┘
```

### 5.8 Prise de risque : choix de l'aide, puis validation orale

```
┌────────────────────────────────────┐      ┌────────────────────────────────────┐
│ ★ Bleus · Léa · Tour 3/5 · 6 pts   │      │ Réponse orale des Bleus            │
│                                    │      │ Solution : LISBONNE                │
│ Quelle ville est la capitale       │      │ Aussi accepté : Lisboa             │
│ du Portugal ?                      │      │ Lisbonne se situe sur l'estuaire   │
│                                    │      │ du Tage.                           │
│ Quelle aide prenez-vous ?          │      │                                    │
│ [ 2 choix ........... 1 pt ]       │      │ Validation par ◆ Verts (Tom)       │
│ [ 4 choix ........... 2 pts ]      │      │ [ ✓ Accordé +4 ] [ ✗ Refusé 0 ]    │
│ [ Sans indice ....... 4 pts ]      │      │                                    │
│ Choix définitif                    │      │ ↺ Rectifier possible jusqu'à la    │
└────────────────────────────────────┘      │   question suivante                │
                                            └────────────────────────────────────┘
```

### 5.9 Correction (modes à tour de rôle)

```
┌────────────────────────────────────┐
│          ✓ JUSTE !  +1             │
│ Réponse 2 : Lisbonne               │
│ Lisbonne se situe sur l'estuaire   │
│ du Tage.                           │
│ ◆ Verts : 4 pts (+1)               │
│ ──────────────────────────────     │
│ ★ 5  ◆ 4  ♥ 3  ● 2                 │
│ ▓▓▓▓▓▓▓▓▓▓▓▓ Au suivant ▓▓▓▓▓▓▓▓▓▓ │
└────────────────────────────────────┘
```
« Au suivant » mène à l'écran neutre de passage de main : l'unité suivante ne voit jamais sa question pendant que la précédente lit sa correction.

### 5.10 Tous en scène : écran du lecteur

```
┌────────────────────────────────────┐
│ Tous en scène · M2 · Q16/30       │
│ Lecteur : Tom (◆)          ⏸   ⚙   │
│                                    │
│ Quel organe du corps humain        │
│ produit la bile ?                  │
│                                    │
│  ☝ 1  Le pancréas                  │
│  ✌ 2  La rate                      │
│  𝟹 3  Le foie                      │
│  𝟺 4  L'estomac                    │
│  (lisez tout à voix haute)         │
│                                    │
│ ▓▓▓▓▓▓▓▓▓▓ Passer aux Échos ▓▓▓▓▓▓ │
└────────────────────────────────────┘
```
Les propositions ne sont **pas** des boutons. Rien à l'écran ne trahit la solution.

### 5.11 Le Grand Pari : Jokers ? (à chaque question)

```
┌────────────────────────────────────┐
│ JOKERS ?  Chacun annonce à son tour│
│ 1 ● Jaunes  aucun joker            │
│ 2 ★ Bleus   [Non][Écho▸]       Écho→◆│
│ 3 ◆ Verts   aucun joker            │
│ 4 ♥ Roses   [Non][Écho▸]       Non │
│                                    │
│ ▓▓▓▓▓▓▓▓▓▓▓ Lancer 15 s ▓▓▓▓▓▓▓▓▓▓ │
└────────────────────────────────────┘
```
- Chaque ligne n'affiche que les jokers **en main** et **utilisables à ce moment** : le Bouclier n'apparaît qu'en manche 3. Écho et Vol ouvrent un choix de cible (emblèmes des autres unités).
- « Non » est pré-sélectionné. À moins de 360 px, chaque ligne passe sur deux niveaux.
- **Icônes des jokers** (toujours avec leur nom) : Écho ◎ (ondes), Double ×2, Bouclier ⛉, Vol ↶ (main qui attrape).

### 5.11 bis Les Loges (Tous en scène, avant la question 12)

```
┌────────────────────────────────────┐
│ ✦ LES LOGES ✦                      │
│ Au tour des ● Jaunes (4ᵉ) de choisir│
│ ┌───┐┌───┐┌───┐┌───┐┌───┐┌───┐┌───┐│
│ │ 1 ││ 2 ││ 3 ││ 4 ││ 5 ││ 6 ││ 7 ││
│ └───┘└───┘└───┘└───┘└───┘└───┘└───┘│
│ Ordre : ● puis ♥ ◆ puis ★          │
│                                    │
│  (touchez une loge : rideau → joker)│
└────────────────────────────────────┘
```
- Loges de 48 px de large au moins : à 320 px, elles passent sur deux rangées (4 + 3).
- À l'ouverture, le rideau s'écarte et le joker apparaît en grand avec son nom (« ⛉ BOUCLIER pour les Jaunes ! »). La loge ouverte est grisée avec l'emblème du binôme.
- À la fin, les loges restantes s'ouvrent ensemble pour le suspense (« La loge 7 cachait 2 jokers… »).

### 5.11 ter Sprint Vrai/Faux (Le Grand Pari, avant la question 22)

```
┌────────────────────────────────────┐
│ SPRINT VRAI/FAUX · 6/15            │
│ « La Joconde est exposée au        │
│   Louvre. »                        │
│ Séries : ★ ▮▮▮▯▯ 3  ◆ ▮▮▯▯▯ 2      │
│          ♥ ★ 1ʳᵉ    ● ▮▯▯▯▯ 1      │
│ ★ Bleus   [👍 Vrai][👎 Faux][↷]     │
│ ◆ Verts   [👍 Vrai][👎 Faux][↷]     │
│ ● Jaunes  [👍 Vrai][👎 Faux][↷]     │
│ ▒▒▒▒▒▒▒▒ Valider (3/3) ▒▒▒▒▒▒▒▒▒▒▒ │
└────────────────────────────────────┘
```
- Chrono de 8 s, puis « MONTREZ ! » (pouce levé / pouce baissé). Révélation en 1 s : VRAI ou FAUX en grand, avec l'explication en une ligne.
- Les jauges de série (5 cases) se remplissent ; une erreur les vide avec la mention « Série cassée ». Une unité qui a atteint 5 n'a plus de ligne.
- **Palier 3** : « ♥ Roses : 3 d'affilée ! Joker surprise… ⛉ BOUCLIER ». **Palier 5** : « ♥ Roses : 5 d'affilée ! Choisissez un joker » (1 pression), puis le badge **👑 Mise royale** s'affiche à côté du score jusqu'à la fin de la partie.

### 5.12 Tous en scène : réflexion et signal

```
┌────────────────────────────────────┐      ┌────────────────────────────────────┐
│ Q16/30 · Réflexion                 │      │░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│                                    │      │░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│            ╭──────╮                │      │░░░░░░░░░░ 3 … 2 … 1 … ░░░░░░░░░░░░░│
│            │  09  │                │      │░░░░░░░░░░  MONTREZ !  ░░░░░░░░░░░░░│
│            ╰──────╯                │      │░░░░░░░ ☝ ✌ 𝟹 𝟺  ou ✊ Passe ░░░░░░░│
│  Concertez-vous… à voix basse !    │      │░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│ [ ⏩ Tout le monde est prêt ]       │      │  (flash ; tournez l'écran vers     │
│ [ ⏸ Pause ]                        │      │   la table)                        │
└────────────────────────────────────┘      └────────────────────────────────────┘
```

### 5.13 Tous en scène : grille de saisie

```
┌────────────────────────────────────┐
│ Saisissez les choix montrés   3/4  │
│ ★ Bleus   [1][2][3̲][4][↷]   ✓      │
│ ◆ Verts   [1̲][2][3][4][↷]   ✓      │
│ ♥ Roses   [1][2][3̲][4][↷]   ✓      │
│ ● Jaunes  [1][2][3][4][↷]   …      │
│ Écho : ◆ → ★                       │
│                                    │
│ ▒▒▒▒▒▒ Valider la grille ▒▒▒▒▒▒▒▒▒ │ ← actif quand 4/4
└────────────────────────────────────┘
```
Puis un récapitulatif « ★3 ◆1 ♥3 ●… » avec **Maintenir pour révéler** (1 s). Une pression sur une ligne remplie la modifie avant la révélation.

### 5.14 Tous en scène : révélation

```
┌────────────────────────────────────┐
│ ▐▌ RÉPONSE 3 : LE FOIE ▐▌ (rideau)  │
│ La vésicule biliaire ne fait que   │
│ la stocker.                        │
│ ★ Bleus   3  ✓ Juste       +2  →  7│
│ ◆ Verts   1  ✗ Raté               │
│           Écho ★ ✓ Consolation +1 → 5│
│ ♥ Roses   3  ✓ Juste       +2  →  7│
│ ● Jaunes  3  ✓ Juste       +2  →  5│
│ [ ✎ Corriger une saisie ]          │
│ ▓▓▓▓▓▓▓▓▓▓ Question suivante ▓▓▓▓▓ │
└────────────────────────────────────┘
```

### 5.15 Tous en scène : mises (manche 3)

```
┌────────────────────────────────────┐
│ LE GRAND PARI · Q30/30             │
│ Thème : SPORT · niveau 3           │
│ Faites vos jeux… (poing = 0)       │
│ ★ Bleus  17  [0][1][2̲]             │
│ ◆ Verts  15  [0][1̲][2]             │
│ ♥ Roses  14  [0][1][2̲]             │
│ ● Jaunes 12  [0̲][1][2]             │
│ Gain si juste : +3 + mise          │
│ Perte si raté ou passe : − mise    │
│ ▓▓▓▓▓▓▓ Verrouiller les mises ▓▓▓▓ │
└────────────────────────────────────┘
```

### 5.16 Classement entre les manches et podium

```
┌────────────────────────────────────┐      ┌────────────────────────────────────┐
│ FIN DE LA MANCHE 2                 │      │          ◉ LES VERTS               │
│ 1 ★ Bleus   10                     │      │     PRENNENT LA LUMIÈRE !          │
│ 2 ◆ Verts    9  ↑ 1                │      │  ┌───┐                             │
│ 3 ♥ Roses    7  ↓ 1                │      │  │ ◆ │19 ♥ 19   ★ 15   ● 12        │
│ 3 ● Jaunes   7  = ex æquo          │      │  1ᵉʳ (départage) 2ᵉ  3ᵉ   4ᵉ       │
│ Prochaine : LE GRAND PARI          │      │ Victoires ce soir (4 binômes) : ◆1 │
│ 3 pts + mises                      │      │ ▓▓▓▓▓▓▓▓▓▓▓▓ Revanche ▓▓▓▓▓▓▓▓▓▓▓▓ │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓ Manche 3 ▓▓▓▓▓▓▓▓▓▓▓ │      │ [ Changer de mode ]                │
└────────────────────────────────────┘      │ [ Refaire les équipes ]            │
                                            └────────────────────────────────────┘
```

### 5.17 Pause et reprise

```
┌────────────────────────────────────┐
│               ⏸ PAUSE              │
│ Tous en scène · Manche 2 · Q16/30  │
│ Étape : saisie de la grille (3/4)  │
│ Chrono figé : 07 s                 │
│ Rien n'a été compté deux fois.     │
│ ▓▓▓▓▓▓▓▓▓▓▓▓ Reprendre ▓▓▓▓▓▓▓▓▓▓▓ │
│ [ Revenir à l'accueil ]            │
└────────────────────────────────────┘
```
L'écran de pause apparaît automatiquement quand la page devient invisible (appel, verrouillage, changement d'application) et après tout rechargement. Dans les modes à tour de rôle, la question est **floutée** pendant la pause.

---

### 5.18 Tous en scène : créer et rejoindre la partie

```
 PUPITRE DE L'HÔTE (premier smartphone)       PUPITRE D'UNE AUTRE UNITÉ
┌──────────────────────────────┐            ┌──────────────────────────────┐
│ TOUS EN SCÈNE · salon KWZP   │            │ Quiz Party · salon KWZP      │
│     ▓▓▓▓▓▓▓▓▓▓               │            │ Qui êtes-vous ?              │
│     ▓ QR code ▓  à scanner   │            │ [ ★ Bleus      ] libre        │
│     ▓▓▓▓▓▓▓▓▓▓               │            │ [ ◆ Verts      ] ✓ Tom        │
│ Vous êtes : ★ Bleus (Malik)  │            │ [ ♥ Roses      ] libre        │
│ ◆ Verts  ✓ Tom               │            │ [ ● Jaunes     ] libre        │
│ ♥ Roses  … en attente        │            │                              │
│ ● Jaunes … en attente        │            │ Aucune installation, aucun   │
│ ▓▓▓▓ Lancer (2/4 prêts) ▓▓▓▓ │            │ compte.                      │
└──────────────────────────────┘            └──────────────────────────────┘
```
- L'hôte crée les unités (liste de la soirée), puis montre son QR code aux autres. Les sièges ne proposent que les unités déjà créées : aucune saisie au clavier sur les autres pupitres.
- Le lancement exige un pupitre par unité.
- Chaque pupitre affiche en permanence en haut : emblème de l'unité · score · rang · jokers en main (pastilles ½ ×2 ⛔ ↶ avec leur nombre).

### 5.19 Tous en scène : écran « Joker ? » (10 s avant chaque question)

```
┌──────────────────────────────┐
│ Q14 · ⚡ Rapidité · ⏱ 10 s     │
│ INDICE                       │
│ 🌍 Monde · Capitales · ●●     │
│ On attend : 📍 UN LIEU        │
│ JOKER ?        3/4 ont choisi │
│ [ ½ Réduction  (2) ]         │
│ [ ×2 Double     (2) ]         │
│ [ ⛔ Blocage ▸ ◆ ♥ ● (2) ]    │
│ [ ↶ Vol      ▸ ◆ ♥ ● (2) ]    │
│ [ Pas de joker ✓   ]         │
└──────────────────────────────┘
```
Le choix reste secret jusqu'à la correction. Sans choix au bout de 10 s, c'est « Pas de joker ». Les types de réponse ont chacun une icône et un mot : 📅 une date, 🔢 un nombre, 📍 un lieu, 👤 une personne, 🎬 un titre, 💬 un mot, ❔ autre.

### 5.20 Tous en scène : question et réponse (manches 1 et 2)

```
 PUPITRE (sans Réduction)               PUPITRE (avec Réduction)
┌──────────────────────────────┐       ┌──────────────────────────────┐
│ Q14 · ⚡ RAPIDITÉ · ⏱ 13 s    │       │ Q14 · ⚡ RAPIDITÉ · ⏱ 13 s    │
│ Quelle est la capitale de    │       │ Quelle est la capitale de    │
│ l'Australie ?                │       │ l'Australie ?   ½ Réduction  │
│ [ ☝ 1  Sydney              ] │       │                              │
│ [ ✌ 2  Canberra            ] │       │ [ Sydney                   ] │
│ [ 𝟹 3  Melbourne           ] │       │                              │
│ [ 𝟺 4  Perth               ] │       │ [ Canberra                 ] │
│        [ ↷ Passer ]          │       │        [ ↷ Passer ]          │
│ Réponses reçues : ★ ● ·  ·   │       │ Réponses reçues : ★ ● ·  ·   │
└──────────────────────────────┘       └──────────────────────────────┘
après l'envoi : « Réponse envoyée ✓ — 1ʳᵉ arrivée ⚡ » (le rang ne dit pas si c'est juste)
```
Personne ne lit à voix haute : chacun lit sur son pupitre. La correction apparaît sur tous les pupitres en même temps : solution, explication, podium de rapidité (⚡1 +3, ⚡2 +2, ⚡3 +1), effets des jokers (« ↶ Les Roses volent 5 points aux Bleus ! ») et classement.

### 5.21 Tous en scène : buzzer (manche 3)

```
 avant le TOP                   l'unité qui a la main          les autres unités
┌──────────────────────┐      ┌──────────────────────┐      ┌──────────────────────┐
│ Q25 · Sport · 3 pts  │      │ À VOUS ! ⏱ 4 s        │      │ ✋ ● JAUNES ont la    │
│ Combien de joueurs…? │      │ [ 1  5             ] │      │ main (vous : 2ᵉ)     │
│ 1 5 · 2 6 · 3 7 · 4 9│      │ [ 2  6             ] │      │ « 7 »… ✗ RATÉ !       │
│ ╭──────────────────╮ │      │ [ 3  7             ] │      │ À VOUS ! ⏱ 5 s        │
│ │  BUZZ ! (au TOP) │ │      │ [ 4  9             ] │      │ (7 barré)            │
│ ╰──────────────────╯ │      └──────────────────────┘      └──────────────────────┘
└──────────────────────┘
```
- Le bouton BUZZ occupe la moitié basse de l'écran, à portée du pouce. Il est grisé jusqu'au TOP, puis devient doré avec le mot « BUZZ ! ». Un faux départ affiche « Trop tôt ! » et bloque le bouton 1 s.
- Une unité bloquée voit « ⛔ Bloqués par les Verts » à la place du bouton.

### 5.23 Le Fauteuil : face-à-face « La Corde »

```
┌────────────────────────────────────┐
│ 👑 CHAMPION ◆ Verts (3 défenses)    │
│ ⚔ CHALLENGER ♥ Roses               │
│ ◆ ■■■■■□□□□□○□□□□□■■■■■ ♥          │
│              ▲ +1 pour ♥            │
│ Tour du challenger · Q3/5          │
│ Quelle aide ?                      │
│ [ Deux choix ...... tire 1 case ]  │
│ [ Quatre choix .... tire 2 cases ] │
│ [ Sans indice ..... tire 3 cases ] │
│ ⚠ Sans indice raté : 1 case cédée  │
└────────────────────────────────────┘
```
La corde se déplace avec un petit à-coup (ou directement avec « Réduire les animations »). La position est aussi écrite en toutes lettres (« +1 pour les Roses ») pour rester compréhensible sans couleur. À ±5 : « LES ROSES PRENNENT LE FAUTEUIL ! »

## 6. Saisie limitée entre deux questions

| Mode | Pressions entre deux questions | Saisie au clavier |
|---|---|---|
| Apéro | 2 (« Au suivant », « Prêts ») + la réponse | aucune |
| Prise de risque | 2 + aide + réponse (+ 1 validation orale) | aucune |
| Tous en scène, manche 1 (4 binômes) | Afficher, Lancer, 4 cases, Valider, Révéler, Suivante = **9** | aucune |
| Le Grand Pari, avec jokers | + 1 à 2 par joker joué (« Non » pré-rempli) | aucune |
| Tous en scène (pupitres) | 1 pression pour le joker (ou aucune) + 1 pour la réponse, sur son propre pupitre | aucune |
| Tous en scène, manche 3 | + appel aux mises + 1 par mise non nulle + Verrouiller | aucune |
| Vote d'une manche (téléphone partagé) | 1 à 8 pressions [+] + Valider | aucune |
| Loges | 1 pression par unité | aucune |
| Sprint (Grand Pari), par affirmation | Lancer + 1 par unité + Valider | aucune |

Le clavier ne sert qu'aux prénoms, aux noms d'équipes et à l'éditeur de questions.

---

## 7. Alternatives et accessibilité

| Besoin | Solution |
|---|---|
| Ne pas pouvoir ou vouloir faire de gestes | **Cartes numérotées** à imprimer ou à dessiner (1, 2, 3, 4, Passe, puis 0, 1, 2 pour les mises), modèle fourni dans l'application. |
| Garder sa réponse secrète, ou ne pas voir les doigts | **Mode Urne** : le téléphone circule, chaque unité touche sa réponse derrière un écran masqué (« Réponse enregistrée ✓ — passez aux Roses »), puis révélation commune. Plus lent (≈ +20 s par question) mais sans geste. |
| Jouer sans son | Signal en flash plein écran avec texte, chrono visuel, résultats en mot + icône, « Top ! » dit par le lecteur. |
| Malvoyance | Zoom navigateur jusqu'à 200 % sans perte, rôles et libellés ARIA, annonce des changements via `aria-live="polite"` (« Réponse 3, le foie. Bleus juste, plus 2 »). |
| Clavier ou contacteur | Tous les contrôles sont focusables, ordre logique, focus visible (anneau doré de 3 px). Le maintien a une alternative en double confirmation. |
| Épilepsie, sensibilité au mouvement | « Réduire les animations » et aucun flash au-delà de 3 par seconde. |
| Pièce lumineuse | Option « Thème clair » (v1.0.0, mêmes exigences de contraste). |

---

## 8. Adaptation aux autres écrans

- **Tablette en portrait** : même structure, cibles de 56 px, police de question 30 px.
- **Paysage et ordinateur (≥ 900 px)** : deux colonnes (question à gauche, grille ou scores à droite). En Tous en scène, le texte grossit pour une lecture à 2 m, ce qui permet de **poser une tablette au centre de la table**.
- Aucun défilement horizontal entre 320 px et 1920 px.
