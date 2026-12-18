// Petites aides DOM. Aucune donnée n'est jamais injectée en HTML : tout passe par textContent.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/** Bouton qui ne réagit qu'une fois (anti double appui), sauf si `repeat` est vrai. */
export function btn(label, onClick, { cls = 'btn', repeat = false, ...rest } = {}) {
  let used = false;
  return h('button', {
    type: 'button', class: cls, ...rest,
    onclick: (e) => {
      if (used && !repeat) return;
      if (!repeat) used = true;
      onClick?.(e);
    },
  }, label);
}

export function unitBadge(unit, extra) {
  return h('span', { class: 'unit' },
    h('span', { class: 'emblem', style: { color: unit.color }, 'aria-hidden': 'true' }, unit.emblem ?? '●'),
    h('span', {}, unit.name), extra ?? null);
}

let liveEl;
export function announce(text) {
  liveEl ??= document.getElementById('live');
  if (!liveEl) return;
  liveEl.textContent = '';
  setTimeout(() => { liveEl.textContent = text; }, 30);
}

let toastTimer;
export function toast(text, ms = 2600) {
  document.querySelector('.toast')?.remove();
  const t = h('div', { class: 'toast', role: 'status' }, text);
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), ms);
}

/** Boîte de dialogue modale simple. Renvoie une promesse avec la valeur du bouton choisi. */
export function dialog(title, body, buttons) {
  return new Promise((resolve) => {
    const close = (v) => { overlay.remove(); prev?.focus?.(); resolve(v); };
    const prev = document.activeElement;
    const overlay = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'dialog' },
        h('h2', {}, title),
        typeof body === 'string' ? h('p', {}, body) : body,
        h('div', { class: 'stack' }, buttons.map(b => btn(b.label, () => close(b.value), { cls: 'btn btn-block ' + (b.cls ?? '') }))),
      ));
    overlay.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(null); });
    document.body.append(overlay);
    overlay.querySelector('button')?.focus();
  });
}
