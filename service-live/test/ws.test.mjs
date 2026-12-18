// Test d'intégration du service (wrangler dev doit tourner) : node test/ws.test.mjs [http://localhost:8787]
const BASE = process.argv[2] ?? 'http://localhost:8787';
const WS = BASE.replace(/^http/, 'ws');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log(`${c ? '  ✓' : '  ✗'} ${m}`); if (!c) fails++; };
function client(code, token) {
  const ws = new WebSocket(`${WS}/api/salons/${code}/ws?token=${token}`);
  const c = { ws, view: null, errors: [], waiters: [] };
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.type === 'view') { c.view = m.view; c.waiters = c.waiters.filter(w => !w(c.view)); } if (m.type === 'error') c.errors.push(m.error); };
  c.send = (m) => ws.send(JSON.stringify(m));
  c.until = (pred, ms = 15000) => new Promise((res, rej) => { if (c.view && pred(c.view)) return res(c.view); const t = setTimeout(() => rej(new Error('délai : ' + c.view?.phase)), ms); c.waiters.push((v) => { if (pred(v)) { clearTimeout(t); res(v); return true; } return false; }); });
  c.open = new Promise(r => ws.onopen = r);
  return c;
}
const tok = (i) => `jeton-de-test-${i}-${Math.random().toString(36).slice(2, 10)}`;
const Q = (i, sol) => ({ id: `w-${i}`, question: `Q${i}`, choix: ['A', 'B', 'C', 'D'], solution: sol, explication: '', theme: 't', niveau: 2, typeReponse: 'autre' });

const hostTok = tok(0), t1 = tok(1);
const r = await fetch(`${BASE}/api/salons`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://exemple.github.io' }, body: JSON.stringify({ units: [{ name: 'Rouges' }, { name: 'Verts' }], settings: { express: true }, hostToken: hostTok }) });
const { code } = await r.json();
ok(r.status === 201 && /^[A-Z]{4}$/.test(code), `salon créé ${code}`);
ok(r.headers.get('access-control-allow-origin') === 'https://exemple.github.io', 'CORS');
const sum = await (await fetch(`${BASE}/api/salons/${code}`)).json();
ok(sum.exists && sum.units.length === 2 && !sum.seats[0].taken, 'résumé du salon');
ok(!(await (await fetch(`${BASE}/api/salons/ZZZZ`)).json()).exists, 'salon inconnu');

const A = client(code, hostTok), B = client(code, t1);
await Promise.all([A.open, B.open]);
A.send({ type: 'join', unit: 0 }); B.send({ type: 'join', unit: 0 });
await sleep(300);
ok(B.errors.includes('siège déjà pris'), 'siège déjà pris refusé');
B.send({ type: 'join', unit: 1 });
await A.until(v => v.seats.every(s => s.taken));
A.send({ type: 'start' });
await B.until(v => v.phase === 'vote-proposals');
A.send({ type: 'proposals', round: 0, proposals: [{ id: 't', label: 'Thème' }] });
await B.until(v => v.phase === 'vote');
A.send({ type: 'vote', theme: 't' }); B.send({ type: 'vote', theme: 't' });
await A.until(v => v.phase === 'await-questions');
A.send({ type: 'questions', round: 0, list: [0, 1, 2, 3].map(i => Q(i, 1)) });
const vj = await B.until(v => v.phase === 'joker');
ok(vj.hint && !vj.question, 'écran Joker : indice sans question');
ok(vj.hand.double === 2, 'main de départ 2 de chaque');
B.send({ type: 'joker', joker: { type: 'double' } }); A.send({ type: 'joker', joker: null });
const vq = await B.until(v => v.phase === 'question');
ok(!JSON.stringify(vq).includes('"solution"'), 'aucune solution envoyée pendant la question');
B.send({ type: 'answer', choice: 1 }); B.send({ type: 'answer', choice: 2 }); await sleep(300);
A.send({ type: 'answer', choice: 0 });
const vr = await A.until(v => v.phase === 'reveal');
ok(vr.scores[1] === 2 && vr.scores[0] === 0, `Double appliqué (${vr.scores})`);
await sleep(200);
ok(B.errors.includes('réponse déjà envoyée'), 'double validation refusée ' + JSON.stringify(B.errors));

// Coupure du pupitre hôte → pause et nouvel hôte ; reconnexion avec le même jeton.
A.send({ type: 'next' });
await B.until(v => v.phase === 'joker');
A.ws.close();
const vp = await B.until(v => v.paused);
ok(vp.paused.reason === 'hote' && vp.host === 1 && !vp.seats[0].connected, 'pause et nouvel hôte');
const A2 = client(code, hostTok); await A2.open;
const va = await A2.until(v => v.seats[0].connected);
ok(va.mySeat === 0 && va.hand.double === 2, 'reconnexion : siège et main retrouvés');
B.send({ type: 'resume' });
await A2.until(v => !v.paused);
// Délai de la fenêtre joker par l'alarme du serveur (10 s).
const t0 = Date.now();
await A2.until(v => v.phase === 'question', 14000);
ok(Date.now() - t0 > 4000, `alarme serveur : fermeture des jokers après ${(Date.now() - t0) / 1000} s`);
A2.ws.close(); B.ws.close();
console.log(fails ? `\n${fails} échec(s)` : '\nTout est passé');
process.exit(fails ? 1 : 0);
