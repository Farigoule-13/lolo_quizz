# Quiz Party — Cahier des charges consolidé

**Version du document** : 2.5 · 15 décembre 2026 (v0.6.0)
**Base** : CCH « Quiz entre amis » v1.1 du 13/12/2026 + instructions du projet + demandes du 14/12/2026 (matin, après-midi, fin d'après-midi)
**Statut** : D1–D7 validées ; nouvelles règles des §2 bis et §2 ter intégrées. Les propositions marquées [RECO] dans `REGLES_DU_JEU.md` attendent votre accord (§6). Aucun développement avant validation.

## Légende

Chaque exigence porte une étiquette :

| Étiquette | Signification |
|---|---|
| **[DEMANDE]** | Exigence formulée par vous (CCH, instructions du projet ou message du 14/12). |
| **[RECO]** | Choix que je recommande pour combler un vide ou corriger une incohérence. Appliqué sauf objection. |
| **[À ARBITRER]** | Décision qui modifie une règle essentielle, une fonctionnalité ou un coût. Votre accord est nécessaire. |

Documents liés : `REGLES_DU_JEU.md` (règles et partie commentée), `DESIGN_SYSTEM.md` (identité, parcours, croquis), `ARCHITECTURE.md` (technique, jeu connecté, tests), `STRUCTURE_QUESTIONS.md` (banque), `ROADMAP.md` (versions).

---

## 1. Vision

**[DEMANDE]** Quiz Party est un jeu de culture générale pour les soirées entre amis, avec l'ambiance d'un plateau télé : prise de risque, suspense, retournements de situation. On ouvre un lien, on choisit « Chacun pour soi » ou « En équipes », et la première question démarre en moins d'une minute. Il n'y a ni compte, ni installation, ni animateur permanent.

**[DEMANDE]** Cas de référence : huit amis forment quatre binômes autour d'une table, avec un seul iPhone ou Android. Ils peuvent ensuite rejouer chacun pour soi sans ressaisir les prénoms.

**[DEMANDE]** Le mode phare est « Tous en scène » : même question pour tous, révélation collective, jokers, paris et classement qui peut basculer en fin de partie.

**[RECO]** Promesse produit en une phrase : *« Le plateau, c'est chez vous. »* (voir `DESIGN_SYSTEM.md`).

---

## 2. Incohérences relevées et corrections proposées

Sources : **CCH** = cahier des charges v1.1, **INS** = instructions du projet, **MSG** = votre message du 14/12.

| # | Constat | Sources | Correction proposée | Nature |
|---|---|---|---|---|
| I-01 | Trois noms coexistent : « Quiz entre amis » (CCH), « Quiz Party » (INS, archive `quiz-party-vX.Y.Z.zip`) et le dépôt d'exemple `quiz-soiree`. Le projet s'appelle « Quizz_entre_collègues », alors que le jeu vise « exclusivement » les soirées entre amis. | CCH p.1 et p.7, INS §1 et §8 | Nom unique **Quiz Party**, dépôt `quiz-party`, URL `https://<compte>.github.io/quiz-party/`. Le nom du projet Claude reste sans effet sur le produit. | [RECO] |
| I-02 | En équipes, « seuls les noms des équipes sont nécessaires ». Pourtant, on doit pouvoir rejouer chacun pour soi sans ressaisir les prénoms. Sans liste de personnes, le passage en individuel est impossible. | CCH p.1, MSG | La soirée repose toujours sur une **liste de personnes** dont le nombre est obligatoire et les prénoms facultatifs (« Joueur 1… » par défaut). Les équipes sont construites à partir de cette liste. On peut renommer à tout moment, même en cours de partie. | [RECO] |
| I-03 | 6 équipes de 6 = 36 personnes, mais « Chacun pour soi » est limité à 12. La revanche en individuel peut donc être impossible. | CCH p.1, INS §3 | Au-delà de 12 personnes, « Chacun pour soi » est grisé avec la mention « 12 joueurs maximum : jouez en équipes ». | [RECO] |
| I-04 | « Une erreur ou une passe vaut zéro, hors mise de finale. » Le joker Écho rapporte pourtant 1 point sur une erreur. | INS §4, CCH p.3 | Formulation corrigée : « Une erreur ou une passe vaut zéro, sauf mise perdue (manche 3) et consolation Écho (manche 2). » | [RECO] |
| I-05 | Écho : un seul joker par manche, mais il faut « faire tourner l'ordre des annonces », ce qui suppose un tour d'annonces à chaque question. Le moment de l'annonce (avant ou après la lecture) n'est pas fixé. Une passe avec Écho n'est pas tranchée. | CCH p.3 | Tour d'annonces « Échos ? » **après la lecture et avant le chrono**, à chaque question de la manche 2. L'ordre tourne d'une unité à chaque question. Les unités qui ont déjà joué leur Écho sont sautées. **Une passe avec Écho rapporte 0** : l'Écho console une erreur, pas une abstention. | ✅ Validé (D1) — étendu à tous les jokers (§2 bis) |
| I-06 | Les « mises de finale » (INS) désignent en réalité les mises de la **manche 3**, posées à chacune de ses quatre questions. Le mot « finale » sert aussi au Fauteuil. | INS §4, CCH p.2-3 | Nom officiel : **manche 3 « Le grand pari »**. « Finale » reste réservé au Fauteuil. | [RECO] |
| I-07 | Départage de Tous en scène : « si un seul binôme trouve, il gagne ». La règle ne dit rien pour trois ex æquo ou plus, ni sur la personne qui lit. | CCH p.3 | Généralisation : à chaque question de départage, si au moins une unité trouve, seules celles qui ont trouvé restent en lice. Si toutes trouvent ou toutes échouent, toutes restent. On s'arrête dès qu'il n'en reste qu'une. Après trois questions, la victoire est partagée. **Le lecteur est choisi hors des unités à égalité** quand c'est possible. | [RECO] |
| I-08 | Le CCH ne permet de rectifier la grille qu'**avant** la confirmation. Les INS demandent de pouvoir rectifier le dernier arbitrage avant la question suivante. Une erreur de saisie repérée à la révélation (« j'avais montré 3, pas 2 ! ») ne peut donc pas être corrigée. | CCH p.4, INS §4 | Bouton **« Corriger une saisie »** sur l'écran de correction, disponible jusqu'à la question suivante. Il demande une confirmation et affiche le changement à toute la table (« Jaunes : 2 → 3 »). Les scores sont recalculés sans doublon. | ✅ Validé (D2) |
| I-09 | « Effacer la soirée supprime aussi les paquets privés. » Cela contredit l'intérêt d'un éditeur pour des anecdotes réutilisées d'une soirée à l'autre. | CCH p.6, INS §6 | Deux actions distinctes : **« Effacer la soirée »** (scores, historique, prénoms) et **« Tout effacer »** (y compris les paquets privés), chacune avec confirmation. | ✅ Validé (D3) |
| I-10 | Fauteuil : « sinon partager la victoire » est incompatible avec un titre détenu par une seule unité. En finale, l'« adversaire » qui valide une réponse orale est l'autre finaliste, donc juge et partie. | CCH p.2 | Après trois séries de départage, **le tenant garde le fauteuil**. Les réponses orales de la finale sont validées par un non-finaliste. À trancher avant la v0.5.0. | ✅ Validé (D5) |
| I-11 | Relais : mettre en pause quand la page devient invisible permet de quitter l'application pour chercher la réponse, ce qui n'est pas équitable. | CCH p.6 | À la reprise, la question affichée au moment de la pause compte comme **passée** et la suivante apparaît. Le temps reste figé pendant la pause. À trancher avant la v0.4.0. | ✅ Validé (D6) |
| I-12 | « Hors mode chronométré, aucun délai par défaut » (écran Question), alors que Tous en scène prévoit 15 s de réflexion. | CCH p.3 et p.5 | Le parcours « Question » du CCH ne concerne que les modes à tour de rôle. Tous en scène garde 15 s par défaut, avec une option « temps libre ». | [RECO] |
| I-13 | Stock : avec 100 questions et 8 amis, une partie d'Apéro de 5 tours en individuel (40 questions) suivie d'une partie de Prise de risque (40) épuise presque la banque en une soirée. De plus, la règle « même niveau pour tous à chaque tour » exige un stock suffisant par niveau. | CCH p.2 et p.6, INS §6 | *Remplacé par I-31* : banque importée de sources existantes, bien plus large. Historique des questions vues **entre** les soirées, et tirage qui privilégie les questions jamais vues. | [RECO] |
| I-14 | « À huit personnes en individuel, proposer le format court de 24 questions » : cette règle est trop spécifique. | CCH p.2 | *Remplacé par I-24* : partie standard de 30 questions, formats courts en option. | [RECO] |
| I-15 | Prise de risque « Sans indice » : en individuel, le CCH ne dit pas **quel** adversaire valide. | CCH p.2, INS §4 | C'est le **joueur suivant** (ou le porte-parole de l'équipe suivante) qui valide, puisqu'il reçoit le téléphone de toute façon. | [RECO] |
| I-16 | Les équipes s'appellent par des couleurs (Verts, Roses…), alors que le vert signale aussi une bonne réponse. Les couleurs seules ne suffisent pas (INS §5). | CCH p.1 et p.3, INS §5 | Chaque équipe = couleur + **emblème** + nom. Chaque résultat = mot + icône (« ✓ Juste », « ✗ Raté », « ↷ Passe »). Le vert d'équipe se distingue du vert de résultat. | [RECO] |
| I-17 | « Écart maximal d'une personne » d'un côté, « permettre les échanges » de l'autre : un déplacement libre peut déséquilibrer les équipes. | CCH p.1 | Un échange un contre un garde l'équilibre. Un déplacement simple reste permis avec l'avertissement « Équipes déséquilibrées ». Une équipe vide est refusée. | [RECO] |
| I-18 | « Préserver les sauvegardes lors des mises à jour » : sur iPhone, Safari peut effacer les données d'un site peu visité (règle des 7 jours de WebKit). De plus, l'app ajoutée à l'écran d'accueil a un stockage **séparé** de Safari. | INS §7 | Demande de stockage persistant (`navigator.storage.persist`), **export/import d'une sauvegarde** (soirée et paquets privés) et message explicite dans les réglages. La sauvegarde est garantie au mieux, pas absolument. | [RECO] |
| I-19 | « En V1, ouvrir le même lien sur deux appareils crée deux parties indépendantes » : on ne sait pas si « V1 » désigne la v1.0.0 ou la première version. | CCH p.7 | Lecture retenue : c'est vrai **pour toutes les versions hors extension connectée**. | [RECO] |
| I-20 | Le dépôt est public (GitHub Free) : les questions et leurs solutions sont lisibles par les joueurs. Publier depuis un dépôt privé demande un forfait GitHub payant. | CCH p.7 | On accepte (fair-play entre amis). Pas d'obfuscation, qui gênerait l'édition. Les anecdotes privées restent sur le téléphone. | [RECO] |
| I-21 | Le buzzer de l'extension connectée récompense la vitesse, alors que Tous en scène se joue « sans bonus de vitesse ». | CCH p.4, INS §4 | Le buzzer est une **variante facultative** de la manche 1, signalée comme telle, désactivée par défaut et réservée au mode connecté. | [RECO] |
| I-22 | Son « coupé par défaut » d'un côté, ambiance plateau et signal sonore de l'autre. | CCH p.4-5, INS §1 | Son coupé par défaut, comme le demande le CCH (iOS exige de toute façon un geste avant de jouer un son). Un interrupteur bien visible « Ambiance sonore » figure sur l'accueil et le choix est mémorisé. | [RECO] |
| I-23 | Le signal visuel et sonore « facultatif » ne peut pas reposer sur la vibration : Safari iOS ne prend pas en charge l'API de vibration. | CCH p.4 | Le signal est d'abord **visuel** (flash plein écran + « MONTREZ ! »). La vibration n'est qu'un bonus sur Android. | [RECO] |

---

## 2 bis. Nouvelles demandes du 14/12 (après-midi) et incohérences qu'elles créent

**Vos demandes** :

- **[DEMANDE]** Une partie compte **30 questions**, en 3 manches.
- **[DEMANDE]** Les joueurs **votent** pour le thème de chaque manche. Le thème qui a le plus de voix est joué, et une égalité est tranchée par tirage au sort. Le vote peut se faire **via les smartphones**.
- **[DEMANDE]** Thèmes du type Séries TV, Films, Culture générale, **Quiz général** (toutes les questions de la base).
- **[DEMANDE]** La **difficulté** se choisit au lancement : un niveau fixe, ou aucune difficulté particulière (questions au hasard).
- **[DEMANDE]** À la **12ᵉ question**, on regagne des jokers au hasard en touchant une case.
- **[DEMANDE]** À la **22ᵉ question**, une série de 15 questions Vrai/Faux au plus. Le premier à faire 5 bonnes réponses d'affilée gagne 3 jokers, le deuxième 2, le troisième 1.
- **[DEMANDE]** Les questions viennent de **bases existantes** (OpenQuizzDB, Qulture, OpenTriviaQA-FR…), pour limiter les erreurs.

| # | Constat | Sources | Correction proposée | Nature |
|---|---|---|---|---|
| I-24 | 30 questions par partie, alors que le CCH prévoit Apéro en 3/5/8 tours, Prise de risque en 3/5 tours et Tous en scène en 12 questions. Dans les modes à tour de rôle, 30 n'est pas toujours divisible par le nombre d'unités (4 binômes → 7,5 tours). | MSG 14/12, CCH p.2-3, INS §4 | Tous en scène : **3 manches de 10**. Modes à tour de rôle : nombre de tours arrondi au total **le plus proche de 30** (28 pour 4 unités, 32 pour 8), pour que chaque unité ait autant de questions. Formats courts gardés en option. | [RECO] |
| I-25 | Le vote d'un thème par manche remplace la règle du CCH « varier les thèmes à chaque tour » et le choix des thèmes au lancement. | CCH p.6 et p.5 | Le vote remplace la variation. 4 thèmes sont proposés par vote : **Quiz général**, toujours présent, et 3 tirés au sort parmi ceux qui ont assez de stock. Un thème déjà joué dans la partie n'est plus proposé. « Personnaliser » permet d'exclure des thèmes du vote. | [RECO] |
| I-26 | Vote **via les smartphones** : en v0.2.0, un seul téléphone circule, et le multi-appareils est une extension distincte qui demande un service (Cloudflare, D7). | MSG 14/12, INS §3, CCH p.7 | v0.2.0 : vote d'une voix par personne, à main levée (le lecteur saisit le nombre de mains par thème) ou en Urne. Le **vote sur chaque smartphone** devient la **première brique du jeu connecté**, avancée en v0.3.0. | ✅ Tranché (D10, voir §2 ter) |
| I-27 | Le choix de difficulté au lancement contredit la progression de niveaux prévue pour Tous en scène (manche 1 au niveau 1, etc.) et l'« équilibrage des difficultés » automatique. | MSG 14/12, INS §6 | 4 choix : **Facile / Moyen / Difficile / Mélangé** (par défaut). Avec Mélangé, le niveau est tiré au sort à chaque question (à chaque tour dans les modes à tour de rôle, pour l'équité). La progression automatique est supprimée. | [RECO] |
| I-28 | « Regagner » des jokers suppose qu'on en possède plusieurs et de plusieurs sortes, alors que le CCH ne prévoit qu'un Écho en manche 2. | MSG 14/12, CCH p.3 | Une **main de jokers** par unité : Écho, Double, Bouclier, Vol. Au départ, 1 Écho et 1 Double. Au plus un joker par question, annoncé selon la règle D1. | ✅ Tranché (D8, voir §2 ter) |
| I-29 | Le Sprint de la 22ᵉ question demande des questions **Vrai/Faux**, que le format du CCH (4 choix obligatoires) ne prévoit pas. « Le premier à faire 5 d'affilée » n'est pas défini en cas d'arrivée simultanée. Le Sprint compte-t-il dans les 30 questions ? | MSG 14/12, CCH p.6 | Nouveau type `vf` dans le format JSON. Réponses simultanées (pouce levé = Vrai, pouce baissé = Faux). Les ex æquo partagent la place et le gain. Le Sprint **ne compte pas** dans les 30 questions et ne donne **aucun point**. | ✅ Tranché (D11, voir §2 ter) |
| I-30 | Jokers, Loges et Sprint reposent sur des réponses simultanées. Dans les modes à tour de rôle, Écho et Vol n'ont pas de sens (les autres n'ont pas la même question). | MSG 14/12 | *Mis à jour par §2 ter* : jokers et Loges dans Tous en scène, jokers et Sprint dans Le Grand Pari. Apéro et Prise de risque gagnent les 30 questions, le vote et la difficulté. | ✅ Tranché (D9) |
| I-31 | Questions **existantes** demandées, alors que les INS (§1, §6) et le CCH (p.6) demandent des questions **originales**. Licences : OpenQuizzDB affiche CC BY-SA 4.0 (attribution + partage à l'identique), Qulture CC BY 4.0 (64 questions seulement), OpenTriviaQA CC BY-SA 4.0. QuizzAPI n'affiche pas de licence et demande un appel réseau en jeu. Quiz API (quizapi.io) exige une clé et contient surtout des questions techniques en anglais. PIAF n'a pas de leurres. | MSG 14/12, INS §1 §6 | **Décision prise (votre réponse A)**. Les questions sont importées **une fois, hors ligne**, depuis OpenQuizzDB, Qulture et OpenTriviaQA-FR, dans des paquets séparés qui portent la licence et les crédits d'origine. Écran « Crédits » dans l'application. Pas d'appel d'API en jeu. QuizzAPI, quizapi.io et PIAF sont écartés (QuizzAPI pourra être réévalué si une licence est publiée). Les paquets restent sous **CC BY-SA 4.0**, le code de l'application sous une licence distincte. | ✅ Validé (votre choix) + [RECO] |
| I-32 | « Questions existantes = moins d'erreurs » : ces bases restent communautaires et contiennent des erreurs, des questions datées (« actuel », records) et des doublons. | INS §6 | Chaîne de contrôle à l'import : validation automatique, filtres de mots datés, détection des doublons, relecture des questions signalées et d'un échantillon, bouton « Contester cette question » en correction, qui écarte la question sur ce téléphone. | [RECO] |
| I-33 | Stock : 3 manches de 10 sur un seul thème, à une difficulté fixe, demandent au moins 10 questions jamais vues **par thème et par niveau**, plus le départage. 240 questions ne suffisent plus. | INS §6 | Objectifs revus (`STRUCTURE_QUESTIONS.md` §3) : **≥ 480 QCM** en v0.1.0, **≥ 800 QCM + 200 Vrai/Faux** en v0.2.0, **≥ 1 500 QCM** en v1.0.0. | [RECO] |
| I-34 | Score de Tous en scène : avec 10 questions par manche, la manche 3 peut rapporter jusqu'à 50 points (60 avec les jokers), contre 10 et 20 pour les manches 1 et 2. | — | Cohérent avec votre souhait d'un classement « qui peut basculer en finale ». On garde des mises de 0 à 2 et on observera l'équilibre en soirée test. | [RECO] |

---

## 2 ter. Demandes de fin d'après-midi : vitesse, jokers, nouveaux modes

**Vos demandes et décisions** :

- **[DEMANDE]** Tous en scène : Q1–Q10 classiques sans rapidité ; Q11–Q20 avec rapidité (bonus aux 1ᵉʳ, 2ᵉ et 3ᵉ) ; Q21–Q30 : le plus rapide répond, s'il a juste il gagne les points, sinon la main passe.
- **[DEMANDE]** Jokers de Tous en scène : **Réduction** (2 propositions au lieu de 4), **Double**, **Blocage** (empêche une unité de jouer), **Vol** (prend les points gagnés par une unité sur la question).
- **[DEMANDE]** Vitesse jouée sur les **smartphones**. ~~Repli sur le téléphone partagé~~ : abandonné à 15 h (D16), Tous en scène se joue uniquement sur smartphones, sans écran partagé.
- **[DEMANDE]** Mes propositions (Écho, Bouclier, mises, Sprint Vrai/Faux) vont dans un **mode séparé**, avec mes propres bonus pour le Sprint : c'est **Le Grand Pari**.
- **[DEMANDE]** Un mode inspiré de « Tout le monde veut prendre sa place », avec une dernière manche **challenger contre champion** : c'est **Le Fauteuil**, déjà prévu au CCH (mode 04), dont la finale est adaptée.
- **[DEMANDE]** Pas de besoin de licence ressenti, puisque le jeu est non commercial (voir I-40).

| # | Constat | Sources | Correction proposée | Nature |
|---|---|---|---|---|
| I-35 | La rapidité contredit « Sans bonus de vitesse » (INS §4) et la v0.2.0 « sur un téléphone partagé ». | INS §3–4, MSG | Rapidité **réservée à Tous en scène**, joué **uniquement sur smartphones** (D16). Les autres modes restent sans vitesse et jouables sur un téléphone. | ✅ Votre choix + [RECO] |
| I-36 | Le jeu connecté était une « extension distincte ». Il devient nécessaire à la version complète de Tous en scène et au vote sur smartphones. | INS §4, CCH p.7 | Module connecté **intégré en v0.3.0**. Il est **obligatoire pour Tous en scène** (D16) et facultatif ailleurs (vote). Cloudflare, offre gratuite (D7). Le Worker vit dans le dépôt séparé `quiz-party-live`. | ✅ Votre choix |
| I-37 | La Réduction ne peut pas rester secrète sur un téléphone partagé : toute la table verrait les 2 propositions restantes. *(Réglé à 15 h : la Réduction s'applique avant la question, sur le seul pupitre de l'unité ; sans écran partagé, le problème disparaît.)* | MSG | Sur smartphones, elle reste privée. En version table, elle n'est utilisable qu'en manche 3, quand l'unité a la main. Après une Réduction, une erreur ne fait pas passer la main, puisque la réponse restante serait évidente. | [RECO] |
| I-38 | Annoncer les jokers « après la lecture » (D1) donnerait du temps de réflexion et fausserait la rapidité. | D1, MSG | Tous en scène : jokers annoncés **en secret avant l'affichage de la question**. D1 reste la règle du Grand Pari. | [RECO] |
| I-39 | « La main passe » sans limite rendrait la dernière proposition gratuite. | MSG, CCH p.4 | La main ne passe **qu'une fois** (règle du buzzer du CCH), et la proposition fausse est barrée. | [RECO] |
| I-40 | « Pas besoin de licence, usage non commercial » : les licences CC BY et CC BY-SA s'appliquent **quel que soit l'usage**, commercial ou non. Elles imposent de citer la source et, pour BY-SA, de garder la même licence pour les questions reprises, dès qu'on les publie (ici, dans un dépôt GitHub public). Seules les licences « NC » parlent d'usage commercial. | INS §7, MSG | **Pour les questions** : un écran « Crédits » et une mention CC BY-SA 4.0 sur les fichiers de questions, ce qui suffit et ne coûte rien. **Pour le code** : aucune licence n'est obligatoire, on peut s'en passer. Je ne suis pas juriste : c'est une lecture des conditions affichées par les sources. | [À ARBITRER] D12 révisée |
| I-41 | Le CCH prévoyait 5 modes en v1.0.0. Il y en a désormais 6 (Apéro, Prise de risque, Tous en scène, Le Grand Pari, Contre-la-montre, Le Fauteuil). | INS §4 | v1.0.0 avec 6 modes. Planning dans `ROADMAP.md`. | [RECO] |
| I-42 | Le nom « Tout le monde veut prendre sa place » est celui d'une émission existante. Les instructions demandent une identité originale. | INS §1 | Mode nommé **Le Fauteuil**, mécanique inspirée sans reprise du nom, des logos ni des jingles. Finale originale « La Corde ». | [RECO] |
| I-43 | « Pas d'écran partagé » pour Tous en scène : les INS demandaient un « écran partagé facultatif » et la v0.2.0 « Tous en scène sur téléphone partagé ». Le mode ne peut plus se jouer hors ligne. | INS §4, §7, MSG 15 h | Votre décision prime : Tous en scène = un smartphone par unité, réseau obligatoire, **pas d'écran TV ni de version table**. Sur un seul téléphone, on joue au **Grand Pari**. La v0.2.0 livre donc Le Grand Pari, et Tous en scène arrive en v0.3.0. | ✅ Votre décision (D16) |
| I-44 | « 2 jokers de chaque » = 8 jokers au départ, plus les Loges, pour 30 questions à un joker au plus par question : les jokers deviennent très fréquents. | MSG 15 h | Appliqué tel quel. On observera en soirée test. Le nombre de départ est un réglage (`jokers.start`) qu'on pourra baisser sans toucher au moteur. | ✅ Votre décision (D15) + [RECO] |

---

## 3. Exigences consolidées

### 3.1 Soirée, participants et équipes

- **[DEMANDE]** Deux configurations par mode compatible : *Chacun pour soi* (2 à 12 joueurs) et *En équipes* (2 à 6 équipes de 1 à 6 personnes, score commun, porte-parole).
- **[DEMANDE]** Noms par défaut acceptés. Doublons signalés sans tenir compte de la casse ni des espaces superflus. Correction des noms possible sans perdre les équipes.
- **[DEMANDE]** Équipes manuelles ou tirées au sort (« Mélanger »), avec un écart maximal d'une personne et des échanges possibles avant le départ. Une équipe vide est refusée.
- **[DEMANDE]** Si les prénoms sont renseignés, le porte-parole change à chaque tour.
- **[RECO]** Notion de **soirée** : elle commence à « Nouvelle soirée » et dure jusqu'à la suivante. Elle contient les personnes, les compositions jouées, les victoires par composition et les questions vues.
- **[RECO]** Une **composition** est définie par la configuration et l'ensemble des unités, avec leurs membres. Changer un seul membre crée une nouvelle composition.
- **[RECO]** Équipes par défaut : Bleus, Oranges, Verts, Roses, Jaunes, Violets, chacune avec un emblème (voir `DESIGN_SYSTEM.md`). Elles sont renommables.

### 3.2 Démarrage en moins d'une minute

- **[DEMANDE]** Moins d'une minute entre l'ouverture du lien et la première question, sans compte ni installation.
- **[RECO]** Parcours cible pour 4 binômes, prénoms compris : environ 45 s (détail dans `DESIGN_SYSTEM.md` §5.1). Sans prénoms : environ 15 s.
- **[DEMANDE]** Raccourci **« Apéro express »** : 3 tours, tous les thèmes. **[RECO]** Il reprend la dernière liste de personnes, sinon 2 équipes par défaut.
- **[RECO]** La dernière configuration est mémorisée et proposée d'emblée.

### 3.3 Déroulement

- **[DEMANDE]** Aucun animateur permanent. Dans les modes à tour de rôle, le téléphone passe à l'unité qui a la main. Dans Tous en scène, le **lecteur** change à chaque question et joue comme les autres.
- **[DEMANDE]** Hors questions communes, la question est masquée pendant le passage du téléphone (écran « Aux Verts ! » puis bouton « Prêts »).
- **[DEMANDE]** Affichage permanent du joueur ou porte-parole, du tour, des points et du temps disponible.
- **[DEMANDE]** Chaque mode est expliqué en quelques lignes avant de jouer. **[RECO]** L'explication tient en 3 lignes et peut être sautée après la première partie du mode dans la soirée.
- **[DEMANDE]** Une pression ne valide qu'une fois : aucune double validation.
- **[DEMANDE]** Le dernier arbitrage oral peut être rectifié avant la question suivante.
- **[DEMANDE]** Podium avec toutes les égalités, puis « Revanche », « Changer de mode » et « Refaire les équipes », sans ressaisie. Les victoires de la soirée sont comptées par composition, sans additionner les points de modes différents.

### 3.4 Modes (règles complètes dans `REGLES_DU_JEU.md`)

| Mode | Version | Configurations | Statut |
|---|---|---|---|
| Apéro | v0.1.0 | individuel, équipes | [DEMANDE] |
| Prise de risque | v0.1.0 | individuel, équipes | [DEMANDE] |
| Tous en scène (un smartphone par unité, rapidité, buzzer, sans écran partagé) | v0.3.0 | individuel, équipes | [DEMANDE] |
| Le Grand Pari (mises, Écho, Bouclier, Sprint) | v0.2.0 | individuel, équipes | [DEMANDE] mode séparé |
| Contre-la-montre (relais) | v0.4.0 [RECO] — au plus tard v1.0.0 [DEMANDE] | individuel, équipes | [DEMANDE] |
| Le Fauteuil (champion contre challenger, finale « La Corde ») | v0.5.0 [RECO] — au plus tard v1.0.0 [DEMANDE] | individuel, équipes | [DEMANDE] |
| Blind test, duels | après v1.0.0 | à étudier | [DEMANDE] « envisager » |
| ~~Écran TV~~ | retiré (D16) | — | votre décision du 14/12 à 15 h |

- **[DEMANDE]** Partie standard de **30 questions** en 3 manches, avec **vote du thème** avant chaque manche et **difficulté** choisie au lancement (§2 bis).
- **[DEMANDE]** Tous en scène : **Loges** avant la question 12. Le Grand Pari : **Sprint Vrai/Faux** avant la question 22 (§2 ter).
- **[DEMANDE]** Durées, tours, thèmes et barèmes configurables selon le mode. **[RECO]** Les réglages avancés sont repliés sous « Personnaliser » : les valeurs par défaut doivent suffire.
- **[DEMANDE]** Chances équitables, égalités traitées. Bonus de vitesse uniquement dans Tous en scène (manches 2 et 3), arbitré par l'ordre de réception du service connecté.

### 3.5 Interface mobile

- **[DEMANDE]** Priorité à Safari iPhone et Chrome Android, puis tablettes et ordinateurs. Mode portrait, actions au pouce, peu de saisie au clavier.
- **[DEMANDE]** Lisible dès 320 px de large sans défilement horizontal, zoom autorisé, zones de sécurité (encoches) respectées, cibles tactiles d'au moins 48 × 48 px CSS, texte de question d'au moins 20 px, contraste d'au moins 4,5:1.
- **[DEMANDE]** Couleurs toujours accompagnées de mots ou d'icônes. Jeu compréhensible sans son et lisible en faible lumière. Son coupable et animations réductibles.
- **[DEMANDE]** Libellés accessibles et navigation au clavier.
- **[DEMANDE]** Identité graphique, textes et sons originaux. **[RECO]** Direction « Plateau de nuit » (`DESIGN_SYSTEM.md`), à valider (D4).
- **[RECO]** Alternatives aux gestes : cartes numérotées imprimables et **mode « Urne »**, où le téléphone circule et chacun touche sa réponse en secret.

### 3.6 Banque de questions (détail dans `STRUCTURE_QUESTIONS.md`)

- **[DEMANDE]** Données séparées du moteur, en fichiers JSON documentés. Chaque entrée comporte : identifiant unique, thème, niveau (1 à 3), énoncé, quatre choix distincts, solution (index 0 à 3) et explication. Sous-thèmes et variantes acceptées à l'oral.
- **[DEMANDE]** ~~Au moins 100 questions en v0.1.0 et 240 en v1.0.0, en six thèmes~~ → **questions existantes importées** (I-31), objectifs revus (I-33), thèmes votables : Films, Séries TV, Musique, Sport, Histoire et géographie, Sciences et nature, Culture générale, Insolite, plus Quiz général. La structure doit tenir plusieurs milliers de questions sans toucher au moteur.
- **[DEMANDE]** Questions Vrai/Faux pour le Sprint (type `vf`).
- **[RECO]** Licence et crédits d'origine conservés pour chaque paquet importé, et écran « Crédits » dans l'application.
- **[DEMANDE]** Validation avant import, sans jamais écraser la banque active. Détection des doublons, équilibrage des difficultés, pas de répétition pendant la soirée, vérification du stock avant la partie, avec proposition de réduire les tours ou d'élargir les thèmes.
- **[DEMANDE]** Éditeur, import et export JSON ou CSV. Les anecdotes privées restent sur le téléphone, hors du dépôt public.
- **[DEMANDE]** Les textes importés sont affichés comme du texte brut.
- **[RECO]** En CSV, la première colonne de choix contient **toujours la bonne réponse** (le moteur mélange ensuite), ce qui évite les erreurs d'index.

### 3.7 Sauvegarde, reprise, hors ligne

- **[DEMANDE]** Sauvegarde locale après chaque action : tirage, réponses, scores, équipes, temps restant, étape. Pause quand la page devient invisible, puis attente de « Reprendre ». Écart de temps limité à 1 s après un rechargement.
- **[DEMANDE]** Un rechargement ne crédite jamais deux fois une réponse.
- **[DEMANDE]** Si le stockage est indisponible, l'application prévient que la partie est temporaire. Effacement volontaire des données. Sauvegardes préservées lors des mises à jour.
- **[DEMANDE]** PWA installable, utilisable hors ligne après un premier chargement réussi.
- **[RECO]** Une mise à jour de l'application ne s'applique jamais en cours de partie : elle attend l'écran d'accueil.

### 3.8 Technique et publication (détail dans `ARCHITECTURE.md`)

- **[DEMANDE]** HTML5, CSS et JavaScript modulaire, sans compilation, sans serveur applicatif, sans clé API ni dépendance payante. `index.html` à la racine, chemins relatifs, publication sur GitHub Pages par simple dépôt.
- **[DEMANDE]** Séparation des responsabilités : moteur, modes, participants, scores, questions, sauvegarde, interface, effets. Réglages et numéro de version centralisés, version affichée dans l'application.
- **[DEMANDE]** Chaque livraison est une archive `quiz-party-vX.Y.Z.zip` complète, avec README, CHANGELOG et ROADMAP.
- **[RECO]** Fichier `.nojekyll` à la racine, polices auto-hébergées (aucun appel à un CDN, pour le hors-ligne et la confidentialité), sons synthétisés en direct (aucun fichier audio).

### 3.9 Contrôle qualité

- **[DEMANDE]** Tests du chargement, de la console, des boutons, des parcours, des scores, des tours, des égalités, des chronos, des imports, de la reprise et de la revanche. Les dix combinaisons mode × configuration, les petits écrans et le déploiement sous le nom du dépôt doivent être vérifiés.
- **[DEMANDE]** Chaque compte rendu distingue les simulations des essais sur appareils physiques.
- **[DEMANDE]** Tests propres à Tous en scène : 8 joueurs, puis 4 binômes, **30 questions**, Écho croisé sans cascade, mise limitée au solde, cas chiffré du CCH, reprise en pleine saisie, revanche avec jokers réinitialisés.
- **[RECO]** Tests ajoutés : vote avec égalité (tirage reproductible après rechargement), Loges (contenu identique après rechargement), Sprint (série remise à zéro par une erreur ou une passe, ex æquo, arrêt après trois classés ou 15 affirmations), un joker au plus par question, Bouclier sans effet hors manche 3, Vol jamais sous 0.

---

## 4. Hors périmètre du jeu local

- **[DEMANDE]** ~~Le jeu connecté est une extension distincte~~ → module connecté intégré en v0.3.0 pour Tous en scène et le vote (I-36), **sans écran TV ni écran partagé** (D16). Il exige un service de synchronisation en plus de GitHub Pages. L'étude comparative se trouve dans `ARCHITECTURE.md` §8 ; aucun service ne sera introduit sans votre accord.
- Aucune donnée ne quitte le téléphone dans le jeu local. Pas de statistiques d'audience, pas de traceur.

---

## 5. Critères d'acceptation résumés

| Version | Critère principal |
|---|---|
| v0.1.0 | Huit amis en 4 binômes jouent une partie d'Apéro de 28 questions avec 3 votes de thème et une difficulté choisie, puis rejouent en individuel sans ressaisie, sur un iPhone et un Android réels. |
| v0.2.0 | La partie commentée du Grand Pari (`REGLES_DU_JEU.md` §6.6), rejouée en test automatisé, donne exactement 8/7/7/5 → 21/23/20/17 → 38/36/35/33 → 35/40/40/33, puis la victoire des Verts au départage. Une reprise en pleine saisie ne crédite rien deux fois. |
| v0.3.0 | Tous en scène sur 4 smartphones, sans écran partagé : l'exemple Q14 et Q25 (`REGLES_DU_JEU.md` §5.10) est reproduit, double buzz simultané et déconnexion sont testés, ainsi que la pause et la reprise après une coupure du service. |
| v1.0.0 | Les six modes fonctionnent dans les deux configurations (12 combinaisons) avec au moins 1 500 QCM contrôlés. La recette est faite sur appareils réels. |

---

## 6. Décisions

### Validées le 14/12

| # | Décision |
|---|---|
| D1 | Jokers annoncés après la lecture et avant le chrono, ordre tournant ; une passe avec Écho vaut 0. Règle étendue à tous les jokers. |
| D2 | Correction d'une saisie possible jusqu'à la question suivante, affichée à toute la table. |
| D3 | « Effacer la soirée » garde les paquets privés ; « Tout effacer » les supprime. |
| D5 | Fauteuil : le tenant garde le fauteuil après trois départages ; un non-finaliste valide l'oral. |
| D6 | Relais : une question interrompue par une pause compte comme passée. |
| D7 | Jeu connecté sur Cloudflare (Workers + Durable Objects), offre gratuite. |
| — | 30 questions par partie, vote des thèmes, choix de la difficulté, Loges (Q12), Sprint Vrai/Faux (Q22), questions issues de bases existantes. |

### Tranchées en fin d'après-midi

| # | Décision |
|---|---|
| D8 | Deux familles de jokers : **Réduction, Double, Blocage, Vol** pour Tous en scène ; **Écho, Double, Bouclier, Vol** pour Le Grand Pari. |
| D9 | Jokers, Loges et rapidité dans Tous en scène ; mises, Écho et Sprint dans Le Grand Pari. |
| D10 | Vote et rapidité sur les smartphones. Module connecté en v0.3.0. |
| D11 | Sprint déplacé dans Le Grand Pari, avec mes propres bonus (paliers 3 et 5, Mise royale). |

### Tranchées à 13 h 30

| # | Décision |
|---|---|
| D12 | Écran « Crédits » + mention CC BY-SA 4.0 sur les fichiers de questions reprises ; aucune licence pour le code. |
| D13 | Bonus de rapidité +3 / +2 / +1 ; égalité à moins de 100 ms ; la main ne passe qu'une fois ; jokers choisis en secret avant la question. |
| D13 bis | **Écran « Joker ? » de 10 s** avant chaque question de Tous en scène, avec un **indice** (thème, sous-thème, niveau, type de réponse attendue). **Réduction** = réduire les propositions à 2 **au préalable**, rien d'autre (la règle « la main ne passe pas » est supprimée). **2 jokers au départ.** |
| D14 | Le Fauteuil, finale « La Corde » et champion conservé pendant la soirée : **validé provisoirement**, vous détaillerez les règles plus tard. |

### Tranchées à 15 h

| # | Décision |
|---|---|
| D15 | Tous en scène : **2 jokers de chaque type** au départ (2 Réduction, 2 Double, 2 Blocage, 2 Vol). |
| D16 | **Pas d'écran partagé** pour Tous en scène : un smartphone par unité, pas de version table, pas d'écran TV. La Réduction reste privée sur le pupitre. |
| D17 | Champ `typeReponse` sur chaque question, déduit à l'import puis vérifié, pour l'indice de l'écran « Joker ? ». |

### Tranchées le 15 décembre

| # | Décision |
|---|---|
| D14 (remplace la version provisoire) | **Le Duel** : face-à-face à 2 (joueurs ou équipes), sans champion ni élimination. Duo 1 pt, Carré 3 pts, Cash 5 pts. Manche 1 Quiz général, manche 2 sur un thème précis tiré au sort, finale en 3 parties de 6 questions ; le vainqueur des manches 1 et 2 (sinon chifoumi) choisit les thèmes : 2 fois sur 3 celui de l'adversaire, parmi 4, les non-choisis étant retirés. Égalité en finale : mort subite en Cash. Historique des thèmes joués. Règles : REGLES §8. |
| D14 (confirmée) | Trois interprétations du Duel confirmées : **seule la finale décide** de la victoire ; **une manche gagnée + une égalité** suffisent pour choisir les thèmes ; **6 questions par joueur** à chaque manche et à chaque partie de finale (3 en express). |
| D18 (validée) | **Le Fauteuil classique** pour 3 unités et plus (REGLES §9), avec trois précisions : égalité entre les deux finalistes aux qualifications → chifoumi ; barrage en Cash, puis tirage au sort après 10 séries ; 2 questions par manche de qualification au-delà de 8 prétendants. Livré en v0.6.0. |
| D19 | **Sprint Vrai/Faux** : reste dans **Le Grand Pari** (D11 du jeu) et passe à **15 affirmations au plus**. La base de questions doit s'aligner (sa D11 plaçait 15 V/F « dans Tous en scène »). |

### Numérotation des décisions

Le jeu et la base de questions ont chacun leur propre suite de décisions : leurs D11 et D12 ne désignent pas les mêmes choses. Décision de l'utilisateur (15/12) : préfixe **J-** pour les décisions du jeu et **B-** pour celles de la base (J-D19, B-D11…). Ainsi B-D11 (révisée) place le Sprint dans Le Grand Pari, à 15 affirmations au plus, comme J-D19 ; B-D12 confirme la licence CC BY-SA 4.0 du lot original de la base.

### En attente

- **D4 — Identité « Plateau de nuit ».** Considérée validée, sauf avis contraire.
