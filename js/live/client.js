// Connexion d'un pupitre au service « Tous en scène » : création de salon, WebSocket, reconnexion,
// synchronisation de l'horloge. Aucune dépendance. L'adresse du service vient de config.js ou des réglages.

export function randomToken() {
  const b = new Uint8Array(18); crypto.getRandomValues(b);
  return [...b].map(x => x.toString(16).padStart(2, '0')).join('');
}

export function normalizeBase(url) {
  const u = String(url ?? '').trim().replace(/\/+$/, '');
  if (!u) return '';
  if (!/^https?:\/\//.test(u)) return 'https://' + u;
  return u;
}

export async function health(base, { timeoutMs = 5000 } = {}) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  try { const r = await fetch(`${base}/api/health`, { signal: ctl.signal }); return r.ok ? await r.json() : null; }
  catch { return null; } finally { clearTimeout(t); }
}

export async function createSalon(base, { units, settings, hostToken }) {
  const r = await fetch(`${base}/api/salons`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ units, settings, hostToken }) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? `erreur ${r.status}`);
  return data.code;
}

export async function salonSummary(base, code) {
  const r = await fetch(`${base}/api/salons/${encodeURIComponent(code)}`);
  if (!r.ok) throw new Error(`erreur ${r.status}`);
  return r.json();
}

/**
 * Connexion persistante. Callbacks : onView(view), onError(message), onStatus('connecting'|'open'|'closed'|'gone').
 * Renvoie { send(msg), close(), now() } ; now() donne l'heure du serveur estimée.
 */
export function connect({ base, code, token, onView, onError, onStatus }) {
  let ws = null, closed = false, attempt = 0, pingTimer = null, retryTimer = null;
  let offset = 0; // heure serveur − heure locale
  const queue = [];
  const wsUrl = `${base.replace(/^http/, 'ws')}/api/salons/${encodeURIComponent(code)}/ws?token=${encodeURIComponent(token)}`;

  function open() {
    if (closed) return;
    onStatus?.('connecting');
    try { ws = new WebSocket(wsUrl); } catch { return retry(); }
    ws.onopen = () => {
      attempt = 0; onStatus?.('open');
      while (queue.length) ws.send(queue.shift());
      clearInterval(pingTimer);
      pingTimer = setInterval(() => { try { ws.send('{"type":"ping"}'); } catch {} }, 20000);
    };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === 'view') { offset = m.view.serverNow - Date.now(); onView?.(m.view); }
      else if (m.type === 'error') onError?.(m.error);
    };
    ws.onclose = (e) => {
      clearInterval(pingTimer);
      if (closed) return;
      if (e.code === 4000) { onStatus?.('gone'); return; }
      onStatus?.('closed'); retry();
    };
    ws.onerror = () => { try { ws.close(); } catch {} };
  }
  function retry() {
    if (closed) return;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(open, Math.min(8000, 500 * 2 ** attempt++));
  }
  // Le téléphone revient au premier plan : on vérifie tout de suite la connexion.
  const onVisible = () => { if (document.visibilityState === 'visible' && (!ws || ws.readyState > 1)) { attempt = 0; clearTimeout(retryTimer); open(); } };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('online', onVisible);
  open();
  return {
    send(msg) {
      const raw = JSON.stringify(msg);
      if (ws?.readyState === 1) ws.send(raw); else queue.push(raw);
    },
    close() {
      closed = true; clearInterval(pingTimer); clearTimeout(retryTimer);
      document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('online', onVisible);
      try { ws?.close(1000); } catch {}
    },
    now: () => Date.now() + offset,
  };
}
