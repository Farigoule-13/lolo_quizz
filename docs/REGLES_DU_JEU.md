# Quiz Party — Règles du jeu

**Version du document** : 2.5 · 15 décembre 2026 (v0.6.0) — D14 confirmée (Duel) ; D18 validée (Fauteuil classique, §9) ; D19 : Sprint de 15 affirmations au plus dans Le Grand Pari (§6.4)

*Version précédente : 2.4-conception du 14 décembre (D15 : 2 jokers de chaque type ; D16 : Tous en scène uniquement sur smartphones ; D17 : type de réponse attendue).*
**Changements depuis la v2.1** :

- **Tous en scène** suit désormais votre formule : manche classique, manche de rapidité, manche au buzzer, avec vos jokers (Réduction, Double, Blocage, Vol). Il se joue **uniquement sur smartphones**, un par unité, sans écran partagé (D16).
- Mes propositions (mises, Écho, Bouclier, Sprint Vrai/Faux avec mes bonus) forment un **nouveau mode : Le Grand Pari**.
- **Le Fauteuil** devient le mode champion contre challenger, avec une finale adaptée : « La Corde ».

Les points marqués **[RECO]** sont mes propositions, à valider (`CAHIER_DES_CHARGES.md` §6).

---

## 1. Vocabulaire

| Terme | Définition |
|---|---|
| **Unité** | Un joueur (chacun pour soi) ou une équipe. |
| **Porte-parole** | Membre de l'équipe qui répond ou buzze. Il change à chaque question si les prénoms sont connus. |
| **Partie** | De « C'est parti » au podium : **30 questions** en **3 manches**. |
| **Manche** | Bloc d'environ 10 questions dont le thème est voté. |
| **Lecteur** | Sur le téléphone partagé, la personne qui tient le téléphone, lit et saisit. Elle joue comme les autres et change à chaque question. |
| **Pupitre** | Smartphone d'une unité qui a rejoint la partie par QR code (Tous en scène, vote). |
| **Hôte** | Le pupitre qui crée la partie de Tous en scène (règle les unités, lance la partie). Il joue comme les autres. |

## 2. Règles communes à tous les modes

### 2.1 Partie de 30 questions

- Une partie compte **30 questions** en **3 manches**. Pour les modes à questions communes (Tous en scène, Le Grand Pari), ce sont 3 manches de 10.
- Pour les modes à tour de rôle, le nombre de tours est arrondi au total le plus proche de 30 (à distance égale, on prend le plus petit), pour que chaque unité ait autant de questions : 28 pour 4 unités, 32 pour 8, 24 pour 12.
- Les formats courts restent en option, par exemple la « Partie express » de 12 questions.

### 2.2 Difficulté choisie au lancement

**Facile** (niveau 1), **Moyen** (2), **Difficile** (3) ou **Mélangé** (par défaut : niveau tiré au hasard à chaque question, et le même pour toutes les unités d'un tour dans les modes à tour de rôle).

### 2.3 Vote du thème de chaque manche

1. Quatre thèmes sont proposés : **Quiz général**, toujours présent, et 3 thèmes tirés au sort parmi ceux qui ont assez de stock à la difficulté choisie. Un thème déjà joué dans la partie n'est plus proposé.
2. **Une voix par personne** : sur les **smartphones** (QR code) quand la partie est connectée, sinon à main levée sur le téléphone partagé (le lecteur saisit le nombre de mains par thème) ou en Urne.
3. Le thème qui a le plus de voix est joué. **En cas d'égalité, un tirage au sort** (roue) désigne le thème parmi les ex æquo. Le résultat est fixé par la graine de la partie, donc identique après un rechargement.

### 2.4 Autres règles communes

1. L'ordre initial est tiré au sort, puis la première place tourne à chaque tour.
2. Une erreur ou une passe vaut 0, sauf mise perdue et effets de jokers.
3. Une pression ne valide qu'une fois.
4. Une question n'est jamais répétée dans une partie. Le tirage évite celles déjà vues dans la soirée.
5. **Départage ordinaire** (modes à tour de rôle) : une question distincte par ex æquo. Après trois séries, la victoire est partagée.
6. Le dernier arbitrage oral peut être rectifié tant que la question suivante n'est pas affichée.

### 2.4 bis Réglages par mode (v0.8.0)

Les règles ci-dessous sont les réglages par défaut (★ dans « Personnaliser »). Avant de jouer, on peut les adapter ; les choix sont mémorisés pour le mode et repris à la revanche.

| Mode | Longueur | Autres réglages |
|---|---|---|
| Apéro | 12, 20, **30** ou 40 questions (arrondi au nombre d'unités) | chrono par question |
| Prise de risque | 12, 20, **30** ou 40 questions | barème deux choix · quatre choix · sans indice : **1 · 2 · 4**, 1 · 3 · 5 ou 1 · 2 · 3 |
| Le Grand Pari | 4, 7 ou **10** questions par manche (Sprint après la 1ʳᵉ question de la manche 3) | points des manches **1 · 2 · 3**, 1 · 1 · 1 ou 1 · 2 · 4 ; réflexion 15 s ou temps libre |
| Contre-la-montre | 1, 2 ou **3** manches | séries de 30, **45** ou 60 s |
| Le Duel, Le Fauteuil | 3, 4 ou **6** questions par manche (qualifications du Fauteuil jamais plus longues que la finale) | barème Duo · Carré · Cash : **1 · 3 · 5** ou 1 · 2 · 4 |

**Thèmes autorisés** (tous les modes sauf Tous en scène) : un thème exclu n'est ni proposé au vote ni tiré dans le Quiz général, les thèmes précis du Duel et du Fauteuil, les départages ou le Sprint. Au moins un thème reste autorisé.

### 2.5 Les six modes

| Mode | Jouable sur | Vitesse | Jokers | Version |
|---|---|---|---|---|
| Apéro | téléphone partagé | non | non | v0.1.0 |
| Prise de risque | téléphone partagé | non | non | v0.1.0 |
| **Tous en scène** | **un smartphone par unité**, sans écran partagé | **oui** (manches 2 et 3) | Réduction, Double, Blocage, Vol + Loges | v0.3.0 |
| **Le Grand Pari** | téléphone partagé | non | Écho, Double, Bouclier, Vol + Sprint | v0.2.0 |
| Contre-la-montre | téléphone partagé | chrono | non | v0.4.0 |
| Le Duel | téléphone partagé, 2 unités | non | non | v0.5.0 |
| **Le Fauteuil** | téléphone partagé, 3 unités ou plus | non | non | v0.6.0 |

---

## 3. Apéro — le choix par défaut

> « Chacun son tour, une question à quatre choix. Une bonne réponse = 1 point. »

30 questions en 3 manches votées, 1 point par bonne réponse, pas de chrono par défaut. En équipe, concertation, puis le porte-parole touche la réponse.

## 4. Prise de risque — le pari du groupe

> « Lisez la question, puis choisissez votre aide : deux choix = 1 pt, quatre choix = 2 pts, sans indice = 4 pts. »

L'unité lit l'énoncé sans les propositions, puis choisit **Deux choix** (1 pt), **Quatre choix** (2 pts) ou **Sans indice** (4 pts, réponse orale validée par le joueur suivant). Le choix est définitif. 30 questions en 3 manches votées.

---

## 5. Tous en scène — votre formule

> « Une question pour toute la table, sur vos smartphones. Manche 1 : on réfléchit. Manche 2 : on se dépêche. Manche 3 : on buzze ! »

### 5.1 Matériel

- **Un smartphone par unité** (celui du porte-parole en équipes, celui de chaque joueur en individuel), qui rejoint la partie par **QR code** ou code de 4 lettres. **Pas d'écran partagé** (D16) : chaque pupitre affiche lui-même la question, les propositions, le chrono, l'indice, les jokers et le classement.
- Le premier pupitre **crée la partie** et devient l'**hôte**. Il règle les unités, lance la partie et joue comme les autres. Il n'y a pas d'animateur.
- Le service connecté (Cloudflare, gratuit, D7) arbitre l'ordre d'arrivée des réponses et des buzz.
- **Réseau obligatoire** pour ce mode. Sans réseau, on joue au **Grand Pari**, qui se joue sur un seul téléphone (§6).
- **[RECO] Coupure en cours de partie** : si **un** pupitre perd le réseau, la partie continue, l'unité ne répond pas aux questions manquées (0) et retrouve son siège à la reconnexion. Si le **service** ou **l'hôte** décroche, la partie se met en pause pour tous et reprend là où elle s'était arrêtée.

### 5.2 Déroulé

```
Vote ─► MANCHE 1 · Q1–Q10  · classique, sans rapidité · 1 pt
Vote ─► MANCHE 2 · Q11 ─► LES LOGES ─► Q12–Q20 · rapidité · 2 pts + bonus 1er/2e/3e
Vote ─► MANCHE 3 · Q21–Q30 · buzzer : le plus rapide répond, sinon la main passe · 3 pts
      ─► (Départage au buzzer) ─► Podium
```

### 5.3 Manche 1 — Q1 à Q10 : classique

- La question et les 4 propositions s'affichent sur chaque pupitre. Chaque unité répond sur son pupitre dans les **15 s**. La réponse est définitive dès qu'elle est envoyée.
- Les réponses restent secrètes jusqu'à la clôture. L'ordre d'arrivée ne compte pas.
- Bonne réponse : **1 point**.

### 5.4 Manche 2 — Q11 à Q20 : rapidité

- Même déroulé, mais l'**ordre d'arrivée des bonnes réponses** rapporte un bonus.

| Rang parmi les bonnes réponses | Points |
|---|---|
| 1ʳᵉ arrivée | 2 + **3** = 5 |
| 2ᵉ | 2 + **2** = 4 |
| 3ᵉ | 2 + **1** = 3 |
| suivantes | 2 |
| erreur, passe, pas de réponse | 0 |

- **[RECO]** L'ordre est celui de la **réception par le service**, pas l'horloge du téléphone. Deux réponses reçues à moins de **100 ms** d'écart partagent le même rang et le même bonus.
- Une réponse fausse, même très rapide, ne prend jamais de rang.

### 5.5 Manche 3 — Q21 à Q30 : buzzer

1. La question et les 4 propositions s'affichent, puis « **TOP !** » ouvre le buzzer après 1 s de lecture. Un buzz anticipé est ignoré et bloque le pupitre 1 s (faux départ).
2. **Le premier buzz** donne la main : **5 s** pour répondre sur le pupitre.
3. **Juste** : **3 points**, et la question est close.
4. **Faux ou temps écoulé** : la proposition choisie est barrée et **la main passe** au deuxième qui a buzzé (ou, si personne d'autre n'a buzzé, le buzzer se rouvre aux autres pendant 5 s). Juste : 3 points.
5. **[RECO]** La main ne passe qu'**une fois**, comme le prévoit le CCH. Après une deuxième erreur, la solution s'affiche et personne ne marque.
6. Deux buzz reçus à moins de 100 ms d'écart sont jugés **simultanés**. La question est alors posée à tous, sans buzzer, pour **1 point** à chaque bonne réponse.

### 5.6 Jokers de Tous en scène

**Main de départ (D15)** : **2 jokers de chaque type** par unité, soit 2 Réduction, 2 Double, 2 Blocage et 2 Vol (8 jokers). On en regagne aux **Loges**. La limite d'**un joker par question** reste la règle.

#### L'écran « Joker ? » — 10 s avant chaque question

Avant l'affichage de chaque question, chaque pupitre montre pendant **10 s** un **indice sur la question à venir**, pour juger s'il vaut la peine de jouer un joker :

```
Q14 · Manche 2 · ⚡ Rapidité
Thème : Monde · Sous-thème : Capitales · Niveau ●●
On attend : UN LIEU
```

- **Indice** : thème, sous-thème, niveau et **type de réponse attendue** (une date, un nombre, un lieu, une personne, un titre d'œuvre, un mot ou une expression, autre). Ni l'énoncé ni les propositions ne sont visibles.
- Chacun choisit **en secret** sur son pupitre : un joker (et sa cible pour Blocage ou Vol), ou « Pas de joker ».
- L'écran se ferme au bout de 10 s, ou dès que toutes les unités ont choisi. Sans choix, c'est « Pas de joker ».
- La question s'affiche ensuite **avec les effets déjà appliqués** : 2 propositions pour qui a joué Réduction, « ⛔ Bloqués » pour la cible d'un Blocage.
- Les jokers joués sont révélés à tous à la correction.

| Joker | Effet |
|---|---|
| **Réduction** | Choisie **avant** la question : dès son affichage, votre pupitre n'affiche que **2 propositions** (la bonne et un leurre tiré au sort). C'est tout : la Réduction réduit les choix au préalable, rien d'autre. Elle reste invisible pour les autres unités, et en manche 3, si vous buzzez et vous trompez, la main passe normalement. Le suivant ne voit que votre proposition barrée, ce qui ne lui donne aucun avantage. |
| **Double** | Tous les points que vous gagnez sur la question sont **doublés**, bonus de rapidité compris. |
| **Blocage** | Vous désignez une unité : elle **ne peut ni répondre ni buzzer** sur cette question. Une même unité n'est bloquée qu'une fois par question. Le premier Blocage annoncé compte, et les suivants sont rendus à leur propriétaire. |
| **Vol** | Vous désignez une unité : **les points qu'elle gagne sur cette question sont pour vous**, et elle marque 0. Si elle ne gagne rien, le Vol ne rapporte rien. |

- Au plus **un joker par unité et par question**. Le joker est consommé, sauf un Blocage rendu ou un joker d'une unité bloquée, qui revient dans sa main.
- Interactions : un Vol sur une unité qui a joué Double prend les points doublés. Une unité bloquée ne peut pas voler.

### 5.7 Indice du type de réponse (D17)

Chaque question porte un **type de réponse attendue** (date, nombre, lieu, personne, titre, mot, autre), affiché dans l'indice de l'écran « Joker ? ». Il est déduit automatiquement à l'import, puis vérifié.

### 5.8 Les Loges — avant la question 12

Une rangée de loges fermées (nombre d'unités + 3). L'unité **dernière au classement choisit en premier** sur son pupitre, puis on remonte. Tous les pupitres montrent les loges et leur ouverture en direct. Chaque loge cache **1 joker** tiré au hasard parmi Réduction, Double, Blocage et Vol. Une loge « Rappel » en cache **2**. Le contenu est fixé par la graine de la partie, donc identique après un rechargement.

### 5.9 Départage

Égalité pour la 1ʳᵉ place : questions **au buzzer** entre les seules unités concernées, sans joker. La première bonne réponse gagne. Après trois questions sans vainqueur, la victoire est partagée.

### 5.10 Exemple — question 14 (manche 2) et question 25 (manche 3), 4 binômes sur smartphones

**Q14, thème Monde.** L'écran « Joker ? » annonce « Capitales · niveau ●● · On attend : un lieu ». Les Roses jouent **Vol** sur les Bleus, les Jaunes jouent **Double**, et les Verts jouent **Réduction** : leur pupitre n'affichera que Sydney et Canberra. La question s'affiche : « Quelle est la capitale de l'Australie ? » (Sydney · **Canberra** · Melbourne · Perth). Ordre de réception :

| Ordre | Unité | Réponse | Points |
|---|---|---|---|
| 1 | ★ Bleus (0,9 s) | Canberra ✓ | 2 + 3 = 5 → **volés par les Roses** : Bleus 0, Roses +5 |
| 2 | ● Jaunes (2,1 s) | Canberra ✓ | (2 + 2) × 2 = **8** (Double) |
| 3 | ◆ Verts (2,15 s, Réduction : Sydney ou Canberra) | Sydney ✗ | 0 |
| 4 | ♥ Roses (6,0 s) | Canberra ✓ | 2 + 1 = 3, + 5 volés = **8** |

**Q25, thème Sport.** Les Verts jouent **Blocage** sur les Roses. « Combien de joueurs une équipe de volley-ball aligne-t-elle sur le terrain ? » (5 · **6** · 7 · 9). Au TOP, les Jaunes buzzent en premier et répondent 7 ✗ : la proposition 7 est barrée et la main passe aux Bleus, deuxièmes à avoir buzzé, qui répondent 6 ✓ et marquent **3 points**. Les Roses, bloqués, voyaient « ⛔ Bloqués par les Verts ».

---

## 6. Le Grand Pari — mon mode, sur un seul téléphone

> « Une question pour toute la table. Au signal, montrez votre réponse avec vos doigts. Trois manches : 1, 2 puis 3 points, des jokers, un Sprint Vrai/Faux et des paris. Ici, la vitesse ne compte pas : seul le flair compte. »

### 6.1 Déroulé

```
Vote ─► MANCHE 1 · Q1–Q10 · 1 pt
Vote ─► MANCHE 2 · Q11–Q20 · 2 pts
Vote ─► MANCHE 3 · Q21 ─► SPRINT VRAI/FAUX ─► Q22–Q30 · 3 pts + mise
      ─► (Départage) ─► Podium
```

- Un seul téléphone. Le **lecteur** tourne à chaque question, lit à voix haute, déclenche 15 s de réflexion, puis saisit les choix montrés. Il joue comme les autres.
- **Gestes** : 1 à 4 doigts, poing fermé pour passer. Alternatives : cartes numérotées, mode Urne.
- La solution reste cachée jusqu'à la validation de la grille. Une saisie peut être corrigée jusqu'à la question suivante, et la correction s'affiche pour toute la table (D2).

### 6.2 Barème et mises

| Manche | Bonne réponse | Erreur ou passe |
|---|---|---|
| 1 (Q1–Q10) | 1 pt | 0 |
| 2 (Q11–Q20) | 2 pts | 0 |
| 3 (Q21–Q30) | 3 pts + mise | − mise |

En manche 3, avant chaque question, chacun mise **0, 1 ou 2** (3 avec la **Mise royale**, §6.4), sans dépasser son score. Rien n'est débité avant la correction.

### 6.3 Jokers du Grand Pari

Chaque unité commence avec **1 Écho et 1 Double**. Les jokers s'annoncent **après la lecture et avant le chrono**, dans un ordre qui tourne à chaque question (D1). Au plus un par unité et par question.

| Joker | Effet | Quand |
|---|---|---|
| **Écho** | Vous désignez une unité. Si vous vous trompez et qu'elle a juste : **+1** (une mise reste perdue). Une passe avec Écho vaut 0. Pas de chaîne. | toute manche |
| **Double** | Juste : points de base **doublés** (pas la mise). | toute manche |
| **Bouclier** | Faux ou passe : la **mise n'est pas débitée**. | manche 3 |
| **Vol** | Vous désignez une unité. Si vous avez juste **et** qu'elle se trompe ou passe, vous lui prenez **1 point** (rien si elle n'en a aucun). | toute manche |

### 6.4 Le Sprint Vrai/Faux — avant la question 22, avec mes bonus

> « 15 affirmations au plus. Enchaînez les bonnes réponses ! »

1. Le lecteur lit une affirmation. Après 8 s de réflexion, tout le monde montre en même temps : **pouce levé = Vrai**, **pouce baissé = Faux**, poing = passe.
2. Chaque unité a une **série en cours**, remise à 0 par une erreur ou une passe.
3. **Paliers** (chacun une seule fois par unité) :

| Palier | Bonus |
|---|---|
| **3 d'affilée** | 1 joker **tiré au hasard** (Écho, Double, Bouclier ou Vol) |
| **5 d'affilée** | 1 joker **au choix** + **Mise royale** : mises jusqu'à **3** pendant toute la manche 3 |

4. Une unité qui atteint 5 a fini son Sprint. Le Sprint s'arrête quand toutes les unités ont atteint 5, ou après **15 affirmations** (D19 du 15/12 ; 10 auparavant).
5. Le Sprint ne rapporte **aucun point** et ne compte pas dans les 30 questions. Pas de joker pendant le Sprint.

### 6.5 Départage

Questions **communes** aux seuls ex æquo pour la 1ʳᵉ place, sans mise ni joker, lues par une personne d'une autre unité. Seules les unités qui ont trouvé restent en lice. Après trois questions, la victoire est partagée.

### 6.6 Partie commentée — huit amis, quatre binômes

**Binômes** : ★ Bleus (Léa, Malik) · ◆ Verts (Inès, Tom) · ♥ Roses (Chloé, Yanis) · ● Jaunes (Sarah, Hugo). Difficulté Mélangé.
**Lecteur** : Léa, Inès, Chloé, Sarah, Malik, Tom, Yanis, Hugo, puis on recommence. **Porte-parole** : premier membre aux questions impaires, second aux questions paires.

**Vote de la manche 1** : Films 3 mains, Séries TV 3, Sport 1, Quiz général 1. Égalité, et la roue désigne **Séries TV**.

**Manche 1 · Séries TV**

| Binôme | Justes | Jokers | Points |
|---|---|---|---|
| ★ Bleus | 7 | Double à Q4, juste : +1 | **8** |
| ◆ Verts | 6 | Écho sur les Roses à Q7 : Verts faux, Roses justes, +1 | **7** |
| ♥ Roses | 7 | — | **7** |
| ● Jaunes | 5 | Double à Q9, faux : perdu | **5** |

**Manche 2 · Histoire et géographie** (4 voix, contre Musique 2, Sciences 1, Quiz général 1)

| Binôme | Justes | Jokers | Manche | Cumul |
|---|---|---|---|---|
| ★ Bleus | 6 | Écho sur les Jaunes à Q15 : Bleus faux, Jaunes justes, +1 | 12 + 1 | **21** |
| ◆ Verts | 7 | Double à Q18, juste : +2 | 14 + 2 | **23** |
| ♥ Roses | 6 | Écho sur les Verts à Q16 : +1 | 12 + 1 | **20** |
| ● Jaunes | 6 | Écho sur les Bleus à Q19 : les deux faux, 0 | 12 | **17** |

Mains : Bleus {} · Verts {} · Roses {Double} · Jaunes {}.

**Manche 3 · Sport** (3 voix, à égalité avec Insolite ; la roue désigne Sport). Q21 jouée, puis **Sprint**, lu par Inès :

| # | Affirmation (solution) | ★ | ◆ | ♥ | ● | Séries ★ ◆ ♥ ● |
|---|---|---|---|---|---|---|
| 1 | Un marathon mesure 42,195 km. (V) | ✓ | ✓ | ✓ | ✓ | 1 1 1 1 |
| 2 | Le Rhône prend sa source en Suisse. (V) | ✗ | ✓ | ✓ | ✓ | 0 2 2 2 |
| 3 | L'Australie a une frontière terrestre. (F) | ✓ | ✗ | ✓ | ✓ | 1 0 **3** **3** |
| 4 | Le Soleil est une étoile. (V) | ✓ | ✓ | ✓ | ✗ | 2 1 4 0 |
| 5 | Une araignée a six pattes. (F) | ✓ | ✓ | ✓ | ✓ | **3** 2 **5** 1 |
| 6 | La Joconde est exposée au Louvre. (V) | ✓ | ↷ | — | ✓ | 4 0 — 2 |
| 7 | Le rugby à XV se joue à 13 par équipe. (F) | ✓ | ✓ | — | ✓ | **5** 1 — 3 |
| 8 | L'eau bout à 100 °C au niveau de la mer. (V) | — | ✓ | — | ✓ | — 2 — 4 |
| 9 | Paris est traversée par la Loire. (F) | — | ✓ | — | ✓ | — **3** — **5** |
| 10 | Au basket, chaque équipe a cinq joueurs sur le terrain. (V) | — | ✓ | — | — | — 4 — — |

Bonus :
- **Roses** : palier 3 (Bouclier tiré), palier 5 (Double choisi + Mise royale).
- **Bleus** : palier 3 (Vol tiré), palier 5 (Bouclier choisi + Mise royale).
- **Jaunes** : palier 3 (Bouclier tiré), palier 5 (Double choisi + Mise royale).
- **Verts** : palier 3 (Double tiré).

Mains : Bleus {Vol, Bouclier} · Verts {Double} · Roses {Double, Bouclier, Double} · Jaunes {Bouclier, Double}.

**Questions 21 à 29**

| Binôme | Justes | Base | Jokers | Mises gagnées | Mises perdues (après Bouclier) | Cumul |
|---|---|---|---|---|---|---|
| ★ Bleus | 5 | 15 | Vol sur les Verts : +1 | +4 | −3 (2 sauvés) | **38** |
| ◆ Verts | 4 | 12 | Double +3 · Vol subi −1 | +1 | −2 | **36** |
| ♥ Roses | 4 | 12 | 2 Doubles +6 | +2 | −5 (2 sauvés) | **35** |
| ● Jaunes | 5 | 15 | Double +3 | +1 | −3 (1 sauvé) | **33** |

Plus personne n'a de joker.

**Question 30** — lectrice : Sarah. « En volley-ball, comment appelle-t-on le joueur spécialiste de la défense, qui porte un maillot d'une couleur différente ? » (Le passeur · Le pointu · **Le libéro** · Le réceptionneur-attaquant)

| Binôme | Mise | Réponse | Variation | Total |
|---|---|---|---|---|
| ★ Bleus | **3** (Mise royale) | Le pointu ✗ | −3 | **35** |
| ◆ Verts | 1 | Le libéro ✓ | +3 +1 | **40** |
| ♥ Roses | 2 | Le libéro ✓ | +3 +2 | **40** |
| ● Jaunes | 0 | passe | 0 | **33** |

**Départage Verts – Roses** : D1 (lu par Malik), « Premier pas sur la Lune ? » (**1969**) : les deux justes. D2 (lu par Hugo), « Plus long fleuve entièrement français ? » (**La Loire**) : Verts ✓, Roses ✗ (Rhône).

**Podium** : 1. ◆ Verts, 40 (au départage) · 2. ♥ Roses, 40 · 3. ★ Bleus, 35 · 4. ● Jaunes, 33.

**La personne qui tient le téléphone** : les propositions ne sont pas des boutons, la solution n'apparaît qu'après un appui maintenu sur « Révéler », la lectrice montre ses doigts au même signal que les autres, et la table voit ce qu'elle saisit.

---

## 7. Contre-la-montre — le relais (v0.4.0)

> « 45 secondes, dix questions, pas une de plus. Top chrono ! »

Téléphone partagé, chacun pour soi (2 à 12) ou en équipes (2 à 6). Pas de réseau nécessaire.

### 7.1 Déroulé

- **3 manches** (1 en partie express). Avant chaque manche, on **vote le thème** comme dans les autres modes.
- À chaque manche, chaque unité joue **une série** : **45 s** et **10 questions au plus**. L'ordre de passage est tiré au sort, puis décale d'un cran à chaque manche : personne ne joue toujours en dernier.
- Pendant la série, une réponse touchée fait apparaître **aussitôt** la question suivante. « Passer » ne coûte que du temps. **Aucune correction pendant la série** : tout est corrigé à la fin, question par question.
- **1 point par bonne réponse.** Une erreur, une passe ou une question sans réponse au gong valent 0.
- **Équité** : toutes les unités d'une manche ont le même thème et la **même suite de niveaux** (question 1 de même niveau pour tous, etc.), avec des questions différentes.
- **En équipes, c'est un relais** : le téléphone passe de main en main, un coéquipier par question ; l'écran affiche « À toi, … ». Personne ne vérifie : c'est une indication pour l'ambiance.

### 7.2 Pause (D6)

Une pause (bouton ⏸, appel, écran verrouillé, autre application) **fige le chrono**. La question affichée à ce moment compte comme **passée** : à la reprise, une nouvelle question apparaît. Ainsi, quitter le jeu pour chercher la réponse ne sert à rien. Après un rechargement brutal, la série reprend en pause avec le temps sauvegardé (écart d'une seconde au plus).

### 7.3 Départage

Égalité pour la 1ʳᵉ place : **mini-relais** de **20 s et 5 questions au plus** (Quiz général) pour chaque unité à égalité, chacune son tour. Le meilleur score gagne ; les ex æquo recommencent. Après trois mini-relais sans vainqueur, la victoire est partagée. Le départage ne change pas les scores de la partie.

### 7.4 Questions consommées

Seules les questions **affichées** sont comptées comme vues ce soir. Celles qu'une unité n'a pas eu le temps d'atteindre restent disponibles.

## 8. Le Duel (v0.5.0, D14 du 15 décembre)

> « Deux joueurs, trois manches, et un seul qui choisit les thèmes de la finale. »

Un face-à-face à **deux** (deux joueurs ou deux équipes), sur un seul téléphone. Pas de champion, pas d'élimination : les deux jouent toute la partie. Le mode reprend les choix Duo / Carré / Cash du jeu télévisé.

### 8.1 Chaque question

Le joueur lit la question, puis fait un choix **définitif** :

| Choix | Ce qu'il voit | Bonne réponse |
|---|---|---|
| **Duo** | 2 propositions | 1 point |
| **Carré** | 4 propositions | 3 points |
| **Cash** | aucune : réponse libre à voix haute | 5 points, validés par l'adversaire après la solution |

Une erreur ou une passe vaut 0. L'arbitrage d'un Cash peut être rectifié jusqu'à la question suivante. Les deux joueurs répondent **en alternance**, chacun à ses propres questions.

### 8.2 Déroulé

```
Manche 1 · Quiz général · 6 questions chacun
Manche 2 · thème précis tiré au sort, le même pour les deux · 6 questions chacun (même niveau question par question)
        ─► le vainqueur des manches 1 et 2 devient le « maître des thèmes » (égalité : chifoumi)
Finale · partie 1 · 6 questions chacun ─► partie 2 ─► partie 3 ─► (mort subite en Cash) ─► podium
```

- **Thème précis** : un sous-thème de la banque (« Nobel de chimie », « Chefs-lieux de département »…), plus ciblé que « Histoire ».
- **Maître des thèmes** : celui qui a gagné le plus de manches parmi les manches 1 et 2. Une victoire et une égalité suffisent. Avec une victoire chacun, ou deux égalités, on joue un **chifoumi** pour de vrai, puis on touche le gagnant à l'écran.
- En partie express, chaque manche et chaque partie comptent 3 questions au lieu de 6.

### 8.3 Choix des thèmes de la finale

À chaque partie, le jeu propose **4 thèmes**. Les deux thèmes non choisis sont **retirés** des choix suivants.

| Partie | 1ᵉʳ choix | 2ᵉ choix |
|---|---|---|
| 1 | le maître choisit le thème de l'**adversaire** parmi 4 | le maître choisit **son** thème parmi les 3 restants |
| 2 | idem | idem |
| 3 | le maître choisit **son** thème parmi 4 | l'adversaire choisit **son** thème parmi les 3 restants |

Le maître des thèmes impose donc deux fois sur trois le thème de son adversaire.

### 8.4 Victoire

- **Seul le total de la finale** (3 parties) désigne le vainqueur ; les manches 1 et 2 donnent seulement l'avantage du choix des thèmes (confirmé le 15/12).
- En cas d'égalité, on joue une **mort subite en Cash** : une question de Quiz général chacun, en réponse libre. Si un seul joueur trouve, il gagne ; sinon on recommence. Au bout de 10 séries sans vainqueur, la victoire est partagée.

### 8.5 Historique des thèmes

Chaque duel terminé est mémorisé sur le téléphone : date, joueurs, thèmes et scores de chaque manche et de chaque partie, vainqueur. L'écran **Historique des duels**, accessible depuis l'accueil et le podium, les liste avec le nombre de fois où chaque thème a été joué. Les thèmes **les moins joués sont proposés en premier**. L'historique fait partie de la sauvegarde manuelle. Il s'efface avec « Tout effacer » ou avec son propre bouton.

### 8.6 Banque de questions

Le Duel a besoin de **beaucoup de thèmes précis** : jusqu'à 13 par partie (1 en manche 2 et 12 proposés en finale), avec au moins 6 questions chacun (12 pour la manche 2). S'il en manque, le jeu complète avec les grands thèmes (« Histoire et géographie »…), puis avec le Quiz général. Il signale quand il propose moins de 4 thèmes.

## 9. Le Fauteuil classique (v0.6.0, D18 du 15 décembre)

> « Qui s'assiéra dans le Fauteuil ? »

Pour **3 joueurs ou équipes et plus**, sur un seul téléphone. À 2, on joue au Duel (§8). Chaque question se joue comme au Duel : Duo 1 pt, Carré 3 pts, Cash 5 pts (§8.1).

### 9.1 Déroulé

```
Qualifications · manche 1 · Quiz général
Qualifications · manche 2 · thème précis tiré au sort, le même pour tous (même niveau question par question)
        ─► (barrage en Cash) ─► 2 finalistes, ou 1 challenger face au champion
Finale du Duel · 3 parties ─► podium : le vainqueur s'assoit dans le Fauteuil
```

1. **Première partie (pas encore de champion)** : tout le monde joue les qualifications. Les **deux meilleurs totaux** (manches 1 + 2) vont en finale. Le premier devient maître des thèmes ; s'ils sont à égalité, **chifoumi**, comme au Duel.
2. **Finale** : celle du Duel (3 parties, choix des thèmes du §8.3, seul le total de la finale compte). Le vainqueur **s'assoit dans le Fauteuil** et devient champion.
3. **Parties suivantes** (bouton « Partie suivante (défense du Fauteuil) » ou nouvelle partie avec les mêmes joueurs ou équipes) : le champion ne joue pas les qualifications. Il **lit les questions, passe le téléphone et valide les Cash**. Le meilleur prétendant devient **challenger** et affronte le champion en finale. Le **champion est maître des thèmes**. En cas d'égalité en finale, **le champion garde le Fauteuil** (pas de mort subite).
4. Sans champion, une égalité en finale se règle par la mort subite en Cash du Duel.
5. L'écran affiche le **règne** du champion (défenses réussies d'affilée). Changer de joueurs ou d'équipes **libère le Fauteuil** ; le bouton « Libérer le Fauteuil » de l'écran des modes le libère aussi.

### 9.2 Nombre de questions

Par prétendant et par manche de qualification ; la finale compte toujours 6 questions par partie (3 en express).

| Prétendants | Partie normale | Partie express |
|---|---|---|
| 2 à 4 | 6 | 3 |
| 5 à 8 | 3 | 2 |
| 9 à 11 | 2 | 2 |

*Ajustement par rapport à la proposition : 2 questions au-delà de 8 prétendants, pour que 12 joueurs ne dépassent pas une heure.*

### 9.3 Barrage

Une égalité pour une place en finale (ou pour la place de challenger) se règle par un **barrage en Cash** entre les seuls ex æquo : une question de Quiz général chacun, en réponse libre.

- Ceux qui trouvent passent, s'il reste assez de places.
- S'ils sont plus nombreux que les places, **eux seuls** rejouent.
- Si personne, ou tout le monde, trouve : on recommence.
- Après 10 séries sans résultat, ou faute de questions, **tirage au sort** (reproductible après un rechargement).

Le barrage ne rapporte aucun point.

### 9.4 Historique

La finale de chaque partie du Fauteuil s'ajoute à l'**Historique des duels** (marquée 👑) : ses thèmes comptent pour proposer en premier les thèmes les moins joués.
