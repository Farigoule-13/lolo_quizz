# Service connecté de Quiz Party — « Tous en scène » et banc de validation

Petit service **Cloudflare Workers + Durable Objects** qui relie les smartphones d'une partie de *Tous en scène* et, depuis la version 0.4.0, ceux du **banc de validation** du mode développeur (salon « banc »).
Il fait foi pour l'ordre d'arrivée des réponses et des buzz, les chronos, les jokers et le score.
Les autres modes du jeu n'en ont pas besoin et restent 100 % hors ligne.

- **Coût** : offre gratuite de Cloudflare Workers (D7), Durable Objects adossés à SQLite inclus. Vérifiez les conditions en vigueur lors de la création du compte.
- **Données** : noms d'unités saisis par l'hôte, jetons aléatoires des pupitres, réponses de la partie. Aucun compte,
  aucune adresse, aucun cookie. Le salon et ses données sont **effacés automatiquement 6 h après la dernière action**.
- **Code** : `src/worker.js` (routes, salon, WebSocket) et le moteur partagé avec le jeu `../js/live/scene-engine.js`
  (le même fichier est testé dans `../tests/unit/scene.test.js`).

## Version 0.4.0 : salon « banc »

Le banc de validation crée un salon avec `settings.kind = "banc"` (une unité suffit). Chaque téléphone affiche la question, envoie sa réponse, puis voit la correction et le verdict choisi sur le PC. Le moteur est `../js/live/banc-engine.js`, testé par `test/banc.test.mjs`.

**Si vous aviez déployé une version précédente**, redéployez une fois pour activer le banc :

```bash
cd service-live
npm install
npx wrangler deploy
```

L'adresse ne change pas. `GET /api/health` doit répondre `"version": "0.4.0"`.

## Déployer (une seule fois, 10 minutes)

Il vous faut un ordinateur avec **Node.js 18 ou plus** et un compte Cloudflare gratuit (https://dash.cloudflare.com/sign-up).

```bash
cd service-live
npm install                 # installe l'outil wrangler (une fois)
npx wrangler login          # ouvre le navigateur pour autoriser votre compte Cloudflare
npx wrangler deploy         # publie le service
```

La dernière commande affiche l'adresse du service, par exemple `https://quiz-party-live.<votre-compte>.workers.dev`.

Ensuite, au choix :

1. **Pour tout le monde (recommandé)** : collez cette adresse dans `js/config.js`, ligne `LIVE.url`, puis republiez le jeu
   sur GitHub Pages. Tous les téléphones l'utiliseront.
2. **Sans republier** : dans le jeu, *Réglages → Tous en scène*, collez l'adresse et touchez « Enregistrer et tester ».
   Seul l'hôte en a besoin : le QR code du salon transmet l'adresse aux autres téléphones.

### Restreindre l'accès (facultatif)

Dans `wrangler.toml`, remplacez `ALLOWED_ORIGINS = "*"` par l'adresse de votre jeu, par exemple
`ALLOWED_ORIGINS = "https://votre-compte.github.io"`, puis relancez `npx wrangler deploy`. Seule cette page pourra
alors créer des salons. (Laissez `*` si vous utilisez aussi le fichier de test autonome.)

### Adresse personnalisée

Une adresse en `*.workers.dev` fonctionne telle quelle. Pour un autre nom de domaine, ajoutez-le aussi à la directive
`connect-src` de `index.html` (en `https://` et `wss://`).

## Essayer en local (sans compte)

```bash
cd service-live
npm install
npx wrangler dev --port 8787           # service local sur http://localhost:8787
node test/ws.test.mjs                  # test d'intégration : salon, sièges, jokers, coupure de l'hôte, alarme
node test/banc.test.mjs                # test d'intégration du salon « banc »
```

Puis ouvrez le jeu servi en local avec `?service=http://localhost:8787` à la fin de l'adresse, par exemple
`http://localhost:8000/?service=http://localhost:8787`. Pour plusieurs téléphones du même Wi-Fi, lancez
`npx wrangler dev --ip 0.0.0.0 --port 8787` et utilisez l'adresse IP de l'ordinateur.

## Limites de l'offre gratuite (à titre indicatif, à vérifier sur la page tarifs de Cloudflare)

Une partie de 30 questions à 6 pupitres représente quelques centaines de messages : très en dessous des quotas
quotidiens de l'offre gratuite. Si un quota était atteint, la création de salon échouerait et le jeu proposerait de
jouer au Grand Pari, qui fonctionne sans réseau.

## Routes

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/api/health` | état et version du service |
| POST | `/api/salons` | crée un salon `{ units, settings, hostToken }` → `{ code }` ; `settings.kind = "banc"` pour le banc de validation |
| GET | `/api/salons/ABCD` | résumé public : unités, sièges pris, étape |
| GET (WebSocket) | `/api/salons/ABCD/ws?token=…` | pupitre : messages `join`, `start`, `vote`, `joker`, `answer`, `buzz`, `pick`, `next`, `resume`… ; reçoit sa `view` |

Chaque pupitre ne reçoit que ce qu'il doit voir : jamais la solution avant la correction, jamais les jokers ni les
réponses des autres avant la révélation.
