// Quiz Party — service connecté de « Tous en scène » (Cloudflare Workers + Durable Objects, offre gratuite).
// Un Durable Object « Salon » par code à 4 lettres. Le serveur fait foi : il horodate les réponses et les buzz
// à la réception, applique les règles (scene-engine.js) et n’envoie à chaque pupitre que ce qu’il doit voir.
//
// Routes :
//   POST /api/salons                 { units, settings, hostToken } → { code }
//   GET  /api/salons/:code           → { exists, units, seats, phase }  (écran « Rejoindre »)
//   GET  /api/salons/:code/ws?token= → WebSocket du pupitre
//   GET  /api/health                 → { ok, version }
// Aucune donnée personnelle : noms d’équipes saisis par les joueurs, jetons aléatoires, tout s’efface 6 h après
// la dernière activité.

import { DurableObject } from 'cloudflare:workers';
import { createSalon as createScene, handle as handleScene, viewFor as viewScene, nextDeadline as deadlineScene } from '../../js/live/scene-engine.js';
import { createBanc, handleBanc, viewForBanc, nextDeadlineBanc } from '../../js/live/banc-engine.js';

// Deux sortes de salons : « Tous en scène » (par défaut) et le banc de validation du mode développeur (settings.kind = 'banc').
const isBanc = (s) => s?.kind === 'banc';
const handle = (s, msg, ctx) => (isBanc(s) ? handleBanc : handleScene)(s, msg, ctx);
const nextDeadline = (s) => (isBanc(s) ? nextDeadlineBanc(s) : deadlineScene(s));

const SERVICE_VERSION = '0.4.0';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sans I ni O
const IDLE_MS = 6 * 3600 * 1000;
const MAX_MSG = 64 * 1024;
const MAX_UNITS = 12;

const cors = (origin) => ({
  'Access-Control-Allow-Origin': origin ?? '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
  'Vary': 'Origin',
});
function allowedOrigin(req, env) {
  const origin = req.headers.get('Origin');
  const list = (env.ALLOWED_ORIGINS ?? '*').split(',').map(s => s.trim()).filter(Boolean);
  if (list.includes('*')) return origin ?? '*';
  return origin && list.includes(origin) ? origin : null;
}
const json = (data, status, origin) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(origin) } });
function randomCode() { const b = new Uint8Array(4); crypto.getRandomValues(b); return [...b].map(x => CODE_ALPHABET[x % CODE_ALPHABET.length]).join(''); }

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = allowedOrigin(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (url.pathname === '/api/health') return json({ ok: true, version: SERVICE_VERSION }, 200, origin);
    if (url.pathname === '/api/salons' && req.method === 'POST') {
      if (origin === null) return json({ error: 'origine non autorisée' }, 403, null);
      let body; try { body = await req.json(); } catch { return json({ error: 'JSON invalide' }, 400, origin); }
      if (!Array.isArray(body?.units) || body.units.length < (body.settings?.kind === 'banc' ? 1 : 2) || body.units.length > MAX_UNITS || typeof body.hostToken !== 'string' || body.hostToken.length < 16) return json({ error: 'paramètres invalides' }, 400, origin);
      for (let i = 0; i < 8; i++) {
        const code = randomCode();
        const stub = env.SALONS.get(env.SALONS.idFromName(code));
        const r = await stub.init({ code, units: body.units, settings: body.settings ?? {}, hostToken: body.hostToken });
        if (r.ok) return json({ code }, 201, origin);
      }
      return json({ error: 'aucun code libre, réessayez' }, 503, origin);
    }
    const m = url.pathname.match(/^\/api\/salons\/([A-Z]{4})(\/ws)?$/);
    if (m) {
      const stub = env.SALONS.get(env.SALONS.idFromName(m[1]));
      if (m[2]) {
        if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'WebSocket attendu' }, 426, origin);
        return stub.fetch(req);
      }
      return json(await stub.summary(), 200, origin);
    }
    return json({ error: 'introuvable' }, 404, origin);
  },
};

export class Salon extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.state = undefined;
    // Les pings du client reçoivent une réponse sans réveiller l’objet (hibernation).
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"type":"ping"}', '{"type":"pong"}'));
  }
  async load() { if (this.state === undefined) this.state = (await this.ctx.storage.get('s')) ?? null; return this.state; }
  async save() {
    await this.ctx.storage.put('s', this.state);
    const dl = nextDeadline(this.state);
    const idle = this.state.lastActivity + IDLE_MS;
    await this.ctx.storage.setAlarm(dl != null ? Math.min(dl, idle) : idle);
  }

  async init({ code, units, settings, hostToken }) {
    const cur = await this.load();
    if (cur && Date.now() - cur.lastActivity < IDLE_MS) return { ok: false };
    const seed = crypto.randomUUID();
    const clean = units.map((u, i) => ({ id: String(u.id ?? `u${i}`).slice(0, 32), name: String(u.name ?? `Équipe ${i + 1}`).slice(0, 24), emblem: String(u.emblem ?? '●').slice(0, 4), color: /^#[0-9a-fA-F]{6}$/.test(u.color) ? u.color : '#FFC93C', members: Array.isArray(u.members) ? u.members.slice(0, 6).map(x => String(x).slice(0, 20)) : [] }));
    this.state = settings?.kind === 'banc'
      ? createBanc({ code, units: clean, hostToken, now: Date.now() })
      : createScene({ code, seed, units: clean, settings, hostToken, now: Date.now() });
    await this.save();
    return { ok: true };
  }

  async summary() {
    const s = await this.load();
    if (!s) return { exists: false };
    return { exists: true, kind: s.kind ?? 'scene', phase: s.phase, units: s.units.map(u => ({ name: u.name, emblem: u.emblem, color: u.color })), seats: s.seats.map(x => ({ taken: !!x.token, connected: x.connected })) };
  }

  async fetch(req) {
    const s = await this.load();
    if (!s) return new Response('salon inconnu', { status: 404 });
    const token = new URL(req.url).searchParams.get('token') ?? '';
    if (token.length < 16 || token.length > 64) return new Response('jeton invalide', { status: 400 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [token]);
    pair[1].serializeAttachment({ token });
    // Un pupitre déjà assis qui revient : il est reconnecté.
    const seat = s.seats.findIndex(x => x.token === token);
    if (seat >= 0) this.apply({ type: 'connected', value: true }, token);
    await this.save();
    this.sendView(pair[1], token);
    this.broadcast();
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  apply(msg, token) {
    const r = handle(this.state, msg, { now: Date.now(), token });
    this.state = r.state; // l’état peut changer même en cas d’erreur (faux départ)
    return r;
  }

  async webSocketMessage(ws, raw) {
    await this.load();
    const { token } = ws.deserializeAttachment() ?? {};
    if (typeof raw !== 'string' || raw.length > MAX_MSG) return;
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg.type !== 'string' || msg.type === 'tick' || msg.type === 'connected') return;
    const r = this.apply(msg, token);
    if (r.error) ws.send(JSON.stringify({ type: 'error', error: r.error, ref: msg.ref ?? null }));
    else if (msg.ref) ws.send(JSON.stringify({ type: 'ack', ref: msg.ref }));
    await this.save();
    this.broadcast();
  }

  async webSocketClose(ws) { await this.onGone(ws); }
  async webSocketError(ws) { await this.onGone(ws); }
  async onGone(ws) {
    await this.load();
    const { token } = ws.deserializeAttachment() ?? {};
    if (!this.state || !token) return;
    const still = this.ctx.getWebSockets(token).some(w => w !== ws && w.readyState === 1);
    if (!still && this.state.seats.some(x => x.token === token)) {
      this.apply({ type: 'connected', value: false }, token);
      await this.save();
      this.broadcast();
    }
  }

  async alarm() {
    await this.load();
    if (!this.state) return;
    if (Date.now() - this.state.lastActivity >= IDLE_MS) {
      for (const ws of this.ctx.getWebSockets()) try { ws.close(4000, 'salon expiré'); } catch {}
      await this.ctx.storage.deleteAll(); this.state = null; return;
    }
    const last = this.state.lastActivity;
    this.state = handle(this.state, { type: 'tick' }, { now: Date.now() }).state;
    this.state.lastActivity = last; // l’horloge seule ne prolonge pas la vie du salon
    await this.save();
    this.broadcast();
  }

  sendView(ws, token) {
    const seat = this.state.seats.findIndex(x => x.token === token);
    const view = isBanc(this.state) ? viewForBanc(this.state, seat, Date.now(), token) : viewScene(this.state, seat, Date.now());
    try { ws.send(JSON.stringify({ type: 'view', view })); } catch {}
  }
  broadcast() { for (const ws of this.ctx.getWebSockets()) { const { token } = ws.deserializeAttachment() ?? {}; this.sendView(ws, token); } }
}
