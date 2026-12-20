import { initDB, db, DEMO, errMsg } from './db.js?v=4';
import * as B from './bracket.js';
import { LI, liList, liHTML, liLoad, liPut, liData, liPrepare, liShift, liClean, liStage, liZoom } from './lecup-bilder.js?v=4';

// ================================================================ State
const S = { users: {}, tournaments: [], lecup: null, bets: [], reactions: null, comments: null, stories: null, me: null, ready: false, authReady: false, error: null };
let ST = {}; // berechnete Statistiken
const app = document.getElementById('app');
const modalEl = document.getElementById('modal');

// ================================================================ Helpers
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isAdmin = () => !!(S.me && (S.me.isAdmin || S.users[S.me.uid]?.admin));
// Rolle „Jean-Remy Cornemuse“: darf die Le-Cup-Seite bearbeiten (Feld lecup == true, setzt nur ein Admin)
const LC_ROLE = 'Jean-Remy Cornemuse';
const isReporter = id => !!S.users[id]?.lecup;
const canEditLeCup = () => isAdmin() || !!(S.me && isReporter(S.me.uid));
const isSuper = id => (S.users[id]?.username || '') === 'ean';
const userById = id => !id ? null : (S.users[id] || { id, name: 'Gelöschter Spieler', deleted: true });
const dname = u => u ? (u.name || u.username || 'Unbekannt') : '—';
const hue = id => { let h = 0; for (const c of String(id || 'x')) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const initials = n => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
const fmtDate = ts => ts ? new Date(ts).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
const fmtWhen = s => s ? new Date(s).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' Uhr' : '';
const fmtBirth = s => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${d}.${m}.${y}`; };
function age(s) {
  if (!s) return null; const b = new Date(s), n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
}
const isBirthday = s => { if (!s) return false; const n = new Date(); const [, m, d] = s.split('-').map(Number); return n.getMonth() + 1 === m && n.getDate() === d; };
const placeLabel = p => p === 1 ? 'Sieger' : p === 2 ? 'Finalist' : p ? `${p}.` : '—';
const medal = p => p === 1 ? '🏆' : p === 2 ? '🥈' : p === 3 ? '🥉' : '';
const isCup = t => t.format !== 'single';
const sortedT = () => S.tournaments.filter(isCup).sort((a, b) => b.createdAt - a.createdAt);

// Sieger in Reihenfolge: neuester zuerst
const winnersNewest = () => S.tournaments.filter(t => isCup(t) && t.status === 'finished' && t.winner)
  .sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0)).map(t => t.winner);
// Manuell vom Admin gesetzte Karte (users/{id}.card) hat Vorrang vor der Automatik
// Altdaten: früher bedeutete manuelles „icon“ = amtierender GOAT (ohne cardV-Kennung)
const userCard = u => u?.card === 'icon' && !u.cardV ? 'goat' : (u?.card || null);
const cardOverride = type => Object.values(S.users).find(u => !u.deleted && userCard(u) === type)?.id || null;
function championId() { return cardOverride('goat') || winnersNewest()[0] || null; }
const lastCup = () => S.tournaments.filter(t => isCup(t) && t.status === 'finished')
  .sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0))[0] || null;
const placedLast = p => { const t = lastCup(); return t ? Object.keys(t.placements || {}).filter(id => t.placements[id] === p) : []; };

// GOAT-Kennzeichen: das Goatcup-Logo (statt Krone) – an Profilbildern und auf der GOAT-Karte
// Profilbild: Plakette unten rechts (Mitternachtsblau, Logo in Gold) – Karte: Logo groß in Weiß
const CROWN = `<span class="goat-mark" title="Amtierender GOAT" aria-label="GOAT"><i></i></span>`;
const CARD_LOGO = `<img class="fut-logo" src="img/logo.svg" alt="GOAT">`;
const TROPHY = `<svg viewBox="0 0 24 24" class="trophy"><path d="M7 3h10v3h3v2a4 4 0 0 1-4 4h-.4A5 5 0 0 1 13 14.9V17h3v3H8v-3h3v-2.1A5 5 0 0 1 8.4 12H8a4 4 0 0 1-4-4V6h3zm0 5V8H6a2 2 0 0 0 1 1.7zm10 0v1.7A2 2 0 0 0 18 8z" fill="url(#gold)"/></svg>`;

function avatar(u, size = 'md') {
  const champ = u && !u.preview && u.id === championId();
  const inner = u?.photo ? `<img src="${esc(u.photo)}" alt="" loading="lazy">` : `<span>${esc(initials(dname(u)))}</span>`;
  return `<span class="av av-${size}${u ? '' : ' av-none'}" style="--h:${hue(u?.id)}">${u ? inner : ''}${champ ? CROWN : ''}</span>`;
}

function toast(msg, type = '') {
  const el = document.getElementById('toast');
  el.setAttribute('aria-live', type === 'err' ? 'assertive' : 'polite');
  el.textContent = msg; el.className = 'show ' + type;
  clearTimeout(toast.t); toast.t = setTimeout(() => el.className = '', 2800);
}

// Fokus merken und wiederfinden, auch wenn die Seite dazwischen neu gezeichnet wurde
const FOCUSABLE = 'a[href],button,summary,input,select,textarea,[tabindex]';
const focusKey = el => { if (!el || !app.contains(el)) return null; return { i: [...app.querySelectorAll(FOCUSABLE)].indexOf(el), tag: el.tagName, txt: el.textContent.trim() }; };
const focusBack = k => { const el = k && k.i >= 0 && app.querySelectorAll(FOCUSABLE)[k.i]; if (el && el.tagName === k.tag && el.textContent.trim() === k.txt) el.focus({ preventScroll: true }); };
let modalFrom = null;
const pageInert = on => document.querySelectorAll('#app,.topbar,.tabbar').forEach(e => { e.inert = on; });
function showModal(html, mount) {
  if (!modalEl.classList.contains('open')) { const el = document.activeElement; modalFrom = { el, key: focusKey(el) }; }
  modalEl.innerHTML = `<div class="modal-bg"></div><div class="modal-card" role="dialog" aria-modal="true" tabindex="-1"><button class="modal-x" aria-label="Schließen">✕</button>${html}</div>`;
  modalEl.classList.add('open');
  document.body.classList.add('noscroll');
  modalEl.querySelector('.modal-bg').onclick = closeModal;
  modalEl.querySelector('.modal-x').onclick = closeModal;
  const card = modalEl.querySelector('.modal-card'), head = card.querySelector('h2');
  if (head) { head.id ||= 'modal-title'; card.setAttribute('aria-labelledby', head.id); } else card.setAttribute('aria-label', 'Auswahl');
  pageInert(true);
  mount?.(modalEl);
  if (!card.contains(document.activeElement)) card.focus({ preventScroll: true });
}
function closeModal() {
  if (!modalEl.classList.contains('open')) return;
  // Inhalt kurz in eine Hülle ohne Funktion verschieben, damit das Fenster sichtbar zugeht; die Seite ist sofort wieder bedienbar
  const out = document.createElement('div'), top = modalEl.querySelector('.modal-card').scrollTop;
  out.className = 'modal-out'; out.inert = true; out.append(...modalEl.childNodes);
  document.body.appendChild(out); out.querySelector('.modal-card').scrollTop = top; setTimeout(() => out.remove(), 180);
  modalEl.classList.remove('open'); document.body.classList.remove('noscroll'); pageInert(false);
  const f = modalFrom; modalFrom = null;
  if (f?.el?.isConnected && f.el !== document.body) f.el.focus({ preventScroll: true }); else focusBack(f?.key);
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

async function run(fn, okMsg) {
  try { const r = await fn(); if (okMsg) toast(okMsg, 'ok'); return r ?? true; }
  catch (e) { console.error(e); toast(errMsg(e), 'err'); return false; }
}

// Bild-Zuschnitt: Ziehen, Zoomen (Regler, Mausrad, zwei Finger), Drehen → quadratisches JPEG
function openCropper(src) {
  return new Promise(resolve => {
    const el = document.createElement('div'); el.className = 'crop';
    el.innerHTML = `<div class="crop-box"><h3>✂️ Bild anpassen</h3>
      <div class="crop-view"><img alt="" draggable="false"><div class="crop-ring"></div></div>
      <p class="hint center">Ziehen zum Verschieben · Zoomen mit dem Regler, Mausrad oder zwei Fingern</p>
      <div class="crop-ctrl"><button type="button" class="icon-btn sm" id="cr-out" aria-label="Rauszoomen">−</button><input type="range" min="1" max="5" step="0.01" value="1" id="cr-z" aria-label="Zoom"><button type="button" class="icon-btn sm" id="cr-in" aria-label="Reinzoomen">+</button></div>
      <div class="btn-row center"><button type="button" class="btn ghost sm" id="cr-rot">⟳ Drehen</button><button type="button" class="btn ghost sm" id="cr-reset">↺ Zurücksetzen</button></div>
      <div class="btn-row"><button type="button" class="btn ghost" id="cr-no">Abbrechen</button><button type="button" class="btn" id="cr-ok">✓ Übernehmen</button></div></div>`;
    document.body.appendChild(el);
    const $ = q => el.querySelector(q), img = $('img'), view = $('.crop-view'), zr = $('#cr-z');
    let W = 1, H = 1, rot = 0, z = 1, x = 0, y = 0;
    const V = () => view.clientWidth;
    const dims = () => rot % 180 ? [H, W] : [W, H];
    const base = () => { const [w, h] = dims(); return V() / Math.min(w, h); };
    const draw = () => {
      const [w, h] = dims(), sc = base() * z, mx = Math.max(0, (w * sc - V()) / 2), my = Math.max(0, (h * sc - V()) / 2);
      x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y));
      img.style.width = W * sc + 'px'; img.style.height = H * sc + 'px';
      img.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${rot}deg)`;
      zr.value = z;
    };
    const zoomTo = nz => { const o = z; z = Math.max(1, Math.min(5, nz)); x *= z / o; y *= z / o; draw(); };
    const done = val => { window.removeEventListener('keydown', onKey, true); el.remove(); resolve(val); };
    const onKey = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); done(null); } };
    window.addEventListener('keydown', onKey, true);
    img.onload = () => { W = img.naturalWidth; H = img.naturalHeight; draw(); el.classList.add('ready'); };
    img.onerror = () => { toast('Bild konnte nicht gelesen werden.', 'err'); done(null); };
    img.src = src;
    // Verschieben & Pinch-Zoom
    const pts = new Map(); let pinch = null;
    view.onpointerdown = e => { view.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
    view.onpointermove = e => {
      const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size === 1) { x += e.clientX - p.x; y += e.clientY - p.y; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); draw(); return; }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) zoomTo(z * d / pinch); pinch = d;
    };
    view.onpointerup = view.onpointercancel = e => { pts.delete(e.pointerId); pinch = null; };
    view.onwheel = e => { e.preventDefault(); zoomTo(z * Math.exp(-e.deltaY * 0.0015)); };
    zr.oninput = () => zoomTo(+zr.value);
    $('#cr-in').onclick = () => zoomTo(z * 1.2);
    $('#cr-out').onclick = () => zoomTo(z / 1.2);
    $('#cr-rot').onclick = () => { rot = (rot + 90) % 360; draw(); };
    $('#cr-reset').onclick = () => { rot = 0; z = 1; x = 0; y = 0; draw(); };
    $('#cr-no').onclick = () => done(null);
    $('#cr-ok').onclick = () => {
      const OUT = 480, k = OUT / V(), c = document.createElement('canvas'); c.width = c.height = OUT;
      const ctx = c.getContext('2d'); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, OUT, OUT);
      ctx.translate(OUT / 2 + x * k, OUT / 2 + y * k); ctx.rotate(rot * Math.PI / 180);
      const sc = base() * z * k; ctx.scale(sc, sc); ctx.drawImage(img, -W / 2, -H / 2);
      try { done(c.toDataURL('image/jpeg', 0.85)); } catch { toast('Dieses Bild kann nicht bearbeitet werden – bitte neu hochladen.', 'err'); done(null); }
    };
  });
}

// ================================================================ Statistiken
function computeStats() {
  const st = {};
  const g = id => st[id] ??= { id, tournaments: 0, titles: 0, second: 0, third: 0, played: 0, won: 0, draw: 0, lost: 0, gf: 0, ga: 0, history: [], matches: [] };
  for (const t of [...S.tournaments].sort((a, b) => a.createdAt - b.createdAt)) {
    for (const p of isCup(t) ? t.players : []) {
      const s = g(p); s.tournaments++;
      const pl = t.status === 'finished' ? t.placements?.[p] : null;
      if (pl === 1) s.titles++; else if (pl === 2) s.second++; else if (pl === 3) s.third++;
      s.history.push({ t, place: pl });
    }
    for (const m of B.allMatches(t)) {
      if (!B.isPlayed(m)) continue;
      for (const [me, op, f, a] of [[m.p1, m.p2, m.s1, m.s2], [m.p2, m.p1, m.s2, m.s1]]) {
        const s = g(me); s.played++; s.gf += f; s.ga += a;
        if (!m.winner) s.draw++; else if (m.winner === me) s.won++; else s.lost++;
        s.matches.push({ t, m, op, win: m.winner === me });
      }
    }
  }
  return st;
}
const ADJ = [['titles', 'Titel (1. Plätze)'], ['second', '2. Plätze'], ['third', '3. Plätze'], ['tournaments', 'Turniere'], ['played', 'Spiele'],
  ['won', 'Siege'], ['draw', 'Unentschieden'], ['lost', 'Niederlagen'], ['gf', 'Tore geschossen'], ['ga', 'Tore kassiert']];
const rawStat = id => ST[id] || { tournaments: 0, titles: 0, second: 0, third: 0, played: 0, won: 0, draw: 0, lost: 0, gf: 0, ga: 0, history: [], matches: [] };
function statOf(id) {
  const b = rawStat(id), adj = S.users[id]?.adj;
  if (!adj) return b;
  const s = { ...b, adjusted: true };
  for (const [k] of ADJ) s[k] = Math.max(0, (b[k] || 0) + (+adj[k] || 0));
  return s;
}
const fmtName = t => t.format === 'manual' ? 'Nachgetragen' : t.format === 'single' ? 'Einzelspiel' : (B.FORMATS[t.format || 'ko'] || B.FORMATS.ko).name;

function allPlayedMatches() {
  const out = [];
  for (const t of S.tournaments) for (const m of B.allMatches(t)) if (B.isPlayed(m)) out.push({ t, m });
  return out.sort((a, b) => (b.m.playedAt || 0) - (a.m.playedAt || 0));
}

function ranking() {
  return Object.values(S.users).filter(u => !u.deleted).map(u => ({ u, s: statOf(u.id) }))
    .sort((a, b) => b.s.titles - a.s.titles || b.s.second - a.s.second || b.s.third - a.s.third || b.s.won - a.s.won || a.s.lost - b.s.lost || dname(a.u).localeCompare(dname(b.u)));
}

// ================================================================ Spielerkarten (Goatcup-Kartensystem)
// Rangfolge: höchste erfüllte Bedingung = Karte, alle weiteren = Abzeichen auf der Karte
const CARD_TYPES = {
  honor:    { name: 'Ausgetreten',      tag: 'AUSGETRETEN',   emoji: '🎖️', desc: 'Für besondere Spieler, die nicht mehr mitspielen können – vergibt nur der Admin', count: 'manuell', manual: true },
  goat:     { name: 'GOAT',            tag: '',               emoji: '👑', desc: 'Amtierender GOAT – Sieger des letzten Goatcups, bis jemand anderes gewinnt', count: '1×' },
  icon:     { name: 'Icon',            tag: 'ICON',           emoji: '🏛️', desc: 'Hat schon mal einen Goatcup gewonnen (wird wieder GOAT, wenn er erneut gewinnt)', count: 'beliebig' },
  hero:     { name: 'Hero',            tag: 'HERO',           emoji: '⚔️', desc: '2. Platz im letzten Goatcup', count: '1×' },
  inform:   { name: 'Inform',          tag: 'INFORM',         emoji: '⚡', desc: '3. Platz im letzten Goatcup', count: '1–2×' },
  boot:     { name: 'Goldener Schuh',  tag: 'GOLDENER SCHUH', emoji: '👟', desc: 'Meiste Tore insgesamt', count: 'max. 1×' },
  shame:    { name: 'Pechvogel',       tag: 'PECHVOGEL',      emoji: '🤡', desc: 'Meiste Niederlagen insgesamt', count: 'max. 1×' },
  bday:     { name: 'Geburtstag',      tag: 'GEBURTSTAG',     emoji: '🎂', desc: 'Hat heute Geburtstag – nur für einen Tag', count: 'beliebig' },
  fire:     { name: 'On Fire',         tag: 'ON FIRE',        emoji: '🔥', desc: '3 oder mehr Siege in Folge', count: 'beliebig' },
  gold:     { name: 'Gold',            tag: '',               emoji: '🥇', desc: 'Alle anderen Spieler', count: '' },
};
const CARD_ORDER = ['goat', 'icon', 'hero', 'inform', 'boot', 'shame', 'bday', 'fire'];
let CARDS = {};

function winStreak(id) {
  const ms = [...rawStat(id).matches].sort((a, b) => (b.m.playedAt || 0) - (a.m.playedAt || 0));
  let n = 0; for (const x of ms) { if (x.m.winner === id) n++; else break; }
  return n;
}
function computeCards() {
  const ids = Object.values(S.users).filter(u => !u.deleted).map(u => u.id);
  const st = Object.fromEntries(ids.map(id => [id, statOf(id)]));
  const leader = (key, tie) => {
    const max = Math.max(0, ...ids.map(id => st[id][key]));
    return max ? ids.filter(id => st[id][key] === max).sort(tie)[0] : null;
  };
  const scorer = cardOverride('boot') || leader('gf', (a, b) => st[a].played - st[b].played);   // gleich viele Tore → weniger Spiele gewinnt
  const shame = cardOverride('shame') || leader('lost', (a, b) => st[a].won - st[b].won);       // gleich viele Niederlagen → weniger Siege
  const goat = championId();
  const hero = cardOverride('hero') || placedLast(2)[0] || null;
  const inform = cardOverride('inform') ? [cardOverride('inform')] : placedLast(3);
  const out = {};
  for (const id of ids) {
    const streak = winStreak(id), u = S.users[id];
    const has = { goat: id === goat, icon: id !== goat && (st[id].titles > 0 || userCard(u) === 'icon'), hero: id === hero, inform: inform.includes(id),
      boot: id === scorer, shame: id === shame, bday: isBirthday(u.birthdate) || userCard(u) === 'bday', fire: streak >= 3 || userCard(u) === 'fire' };
    const all = CARD_ORDER.filter(k => has[k]);
    const type = userCard(u) && CARD_TYPES[userCard(u)] ? userCard(u) : (all[0] || 'gold');
    out[id] = { type, badges: all.filter(k => k !== type), streak, manual: !!userCard(u) };
  }
  return out;
}

// Elo (Zahl oben links): sammelt sich dauerhaft an und fällt nie.
// Ohne Goatcup-Sieg ist bei 99 Schluss – erst ein Cup-Sieg öffnet die Grenze nach oben.
const ELO = { base: 60, win: 2, draw: 0.5, tour: 1, third: 3, second: 5, title: 10, cap: 99 };
function eloOf(id) {
  const s = statOf(id);
  const raw = Math.floor(ELO.base + s.won * ELO.win + s.draw * ELO.draw + s.tournaments * ELO.tour + s.third * ELO.third + s.second * ELO.second + s.titles * ELO.title);
  const legend = s.titles > 0;
  return { raw, legend, elo: legend ? raw : Math.min(ELO.cap, raw), capped: !legend && raw > ELO.cap };
}
function cardInfo(id) {
  const s = statOf(id), c = CARDS[id] || { type: 'gold', badges: [], streak: 0 };
  const tier = c.type;
  const rate = s.played ? Math.min(1, s.won / s.played) : 0;
  const { elo: ovr, raw, legend, capped } = eloOf(id);
  const gpg = s.played ? s.gf / s.played : 0;
  const pos = !s.played ? 'NEU' : gpg >= 2.5 ? 'ST' : gpg >= 1.8 ? 'ZOM' : gpg >= 1.2 ? 'ZM' : gpg >= 0.7 ? 'ZDM' : 'IV';
  return { s, tier, ovr, raw, legend, capped, pos, rate: Math.round(rate * 100), badges: c.badges, streak: c.streak };
}
const LAUREL = `<svg class="laurel" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6c9"/><stop offset="1" stop-color="#c9a447"/></linearGradient></defs><path d="M39.6 88.6 L31.2 85.3 L23.8 80.2 L17.6 73.5 L13.2 65.6 L10.6 56.9 L10.1 47.9 L11.5 39.0 L15.0 30.6 L20.3 23.2 M60.4 88.6 L68.8 85.3 L76.2 80.2 L82.4 73.5 L86.8 65.6 L89.4 56.9 L89.9 47.9 L88.5 39.0 L85.0 30.6 L79.7 23.2" fill="none" stroke="#d9b45a" stroke-width=".8"/><g fill="url(#lg)"><ellipse cx="37.1" cy="85.6" rx="5.0" ry="1.9" transform="rotate(-130 37.1 85.6)"/><ellipse cx="35.9" cy="90.0" rx="5.0" ry="1.9" transform="rotate(-200 35.9 90.0)"/><ellipse cx="29.5" cy="81.9" rx="4.8" ry="1.8" transform="rotate(-117 29.5 81.9)"/><ellipse cx="27.4" cy="85.8" rx="4.8" ry="1.8" transform="rotate(-187 27.4 85.8)"/><ellipse cx="22.9" cy="76.6" rx="4.6" ry="1.8" transform="rotate(-104 22.9 76.6)"/><ellipse cx="20.1" cy="79.8" rx="4.6" ry="1.8" transform="rotate(-174 20.1 79.8)"/><ellipse cx="17.6" cy="69.9" rx="4.5" ry="1.7" transform="rotate(-91 17.6 69.9)"/><ellipse cx="14.3" cy="72.3" rx="4.5" ry="1.7" transform="rotate(-161 14.3 72.3)"/><ellipse cx="13.9" cy="62.3" rx="4.3" ry="1.6" transform="rotate(-78 13.9 62.3)"/><ellipse cx="10.3" cy="63.8" rx="4.3" ry="1.6" transform="rotate(-148 10.3 63.8)"/><ellipse cx="12.0" cy="54.0" rx="4.1" ry="1.6" transform="rotate(-65 12.0 54.0)"/><ellipse cx="8.3" cy="54.6" rx="4.1" ry="1.6" transform="rotate(-135 8.3 54.6)"/><ellipse cx="12.0" cy="45.4" rx="4.0" ry="1.5" transform="rotate(-52 12.0 45.4)"/><ellipse cx="8.4" cy="45.2" rx="4.0" ry="1.5" transform="rotate(-122 8.4 45.2)"/><ellipse cx="13.9" cy="37.1" rx="3.8" ry="1.4" transform="rotate(-39 13.9 37.1)"/><ellipse cx="10.6" cy="36.1" rx="3.8" ry="1.4" transform="rotate(-109 10.6 36.1)"/><ellipse cx="17.6" cy="29.3" rx="3.6" ry="1.4" transform="rotate(-26 17.6 29.3)"/><ellipse cx="14.7" cy="27.7" rx="3.6" ry="1.4" transform="rotate(-96 14.7 27.7)"/><ellipse cx="22.9" cy="22.6" rx="3.4" ry="1.3" transform="rotate(-13 22.9 22.6)"/><ellipse cx="20.6" cy="20.5" rx="3.4" ry="1.3" transform="rotate(-83 20.6 20.5)"/><ellipse cx="62.9" cy="85.6" rx="5.0" ry="1.9" transform="rotate(-50 62.9 85.6)"/><ellipse cx="64.1" cy="90.0" rx="5.0" ry="1.9" transform="rotate(20 64.1 90.0)"/><ellipse cx="70.5" cy="81.9" rx="4.8" ry="1.8" transform="rotate(-63 70.5 81.9)"/><ellipse cx="72.6" cy="85.8" rx="4.8" ry="1.8" transform="rotate(7 72.6 85.8)"/><ellipse cx="77.1" cy="76.6" rx="4.6" ry="1.8" transform="rotate(-76 77.1 76.6)"/><ellipse cx="79.9" cy="79.8" rx="4.6" ry="1.8" transform="rotate(-6 79.9 79.8)"/><ellipse cx="82.4" cy="69.9" rx="4.5" ry="1.7" transform="rotate(-89 82.4 69.9)"/><ellipse cx="85.7" cy="72.3" rx="4.5" ry="1.7" transform="rotate(-19 85.7 72.3)"/><ellipse cx="86.1" cy="62.3" rx="4.3" ry="1.6" transform="rotate(-102 86.1 62.3)"/><ellipse cx="89.7" cy="63.8" rx="4.3" ry="1.6" transform="rotate(-32 89.7 63.8)"/><ellipse cx="88.0" cy="54.0" rx="4.1" ry="1.6" transform="rotate(-115 88.0 54.0)"/><ellipse cx="91.7" cy="54.6" rx="4.1" ry="1.6" transform="rotate(-45 91.7 54.6)"/><ellipse cx="88.0" cy="45.4" rx="4.0" ry="1.5" transform="rotate(-128 88.0 45.4)"/><ellipse cx="91.6" cy="45.2" rx="4.0" ry="1.5" transform="rotate(-58 91.6 45.2)"/><ellipse cx="86.1" cy="37.1" rx="3.8" ry="1.4" transform="rotate(-141 86.1 37.1)"/><ellipse cx="89.4" cy="36.1" rx="3.8" ry="1.4" transform="rotate(-71 89.4 36.1)"/><ellipse cx="82.4" cy="29.3" rx="3.6" ry="1.4" transform="rotate(-154 82.4 29.3)"/><ellipse cx="85.3" cy="27.7" rx="3.6" ry="1.4" transform="rotate(-84 85.3 27.7)"/><ellipse cx="77.1" cy="22.6" rx="3.4" ry="1.3" transform="rotate(-167 77.1 22.6)"/><ellipse cx="79.4" cy="20.5" rx="3.4" ry="1.3" transform="rotate(-97 79.4 20.5)"/></g></svg>`;
const BOLTS = `<svg viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true"><path class="b1" d="M8 0 L18 22 L11 24 L24 52 L16 54 L30 86"/><path class="b2" d="M96 10 L84 30 L91 33 L78 58 L86 60 L70 92"/><path class="b3" d="M60 0 L54 14 L59 16 L50 34"/></svg>`;
// Karte „Ausgetreten“: tiefer Kratzer von links oben durch die Wertung bis zum rechten Rand (helle Kante + dunkle Rille + Lichtkante + Splitter);
// die drei Sterne leicht verdreht und schräg durchgekratzt.
const SCRATCH = `<svg viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">
  <path class="sg" d="M-3.60 9.57 L3.83 12.20 L10.77 16.80 L17.05 21.30 L23.52 24.83 L29.55 29.28 L37.01 33.05 L43.27 38.00 L50.05 42.85 L56.04 45.17 L62.77 50.08 L70.09 54.68 L76.55 57.96 L82.57 62.57 L90.25 66.04 L96.06 70.80 L102.99 75.39"/>
  <path class="sd" d="M-3.30 9.37 L4.13 12.00 L11.07 16.60 L17.35 21.10 L23.82 24.63 L29.85 29.08 L37.31 32.85 L43.57 37.80 L50.35 42.65 L56.34 44.97 L63.07 49.88 L70.39 54.48 L76.85 57.76 L82.87 62.37 L90.55 65.84 L96.36 70.60 L103.29 75.19"/>
  <path class="sl" d="M-3.80 10.77 L3.63 13.40 L10.57 18.00 L16.85 22.50 L23.32 26.03 L29.35 30.48 L36.81 34.25 L43.07 39.20 L49.85 44.05 L55.84 46.37 L62.57 51.28 L69.89 55.88 L76.35 59.16 L82.37 63.77 L90.05 67.24 L95.86 72.00 L102.79 76.59"/>
  <path class="sc" d="M29.5 29.3 l-0.6 2.1 M76.5 58.0 l2.1 1.7 M62.8 50.1 l2.0 1.1 M43.3 38.0 l-1.6 1.1 M76.5 58.0 l-1.7 1.1"/></svg>`;
const HONOR_STARS = `<span class="st"><i style="rotate:-9deg">★</i><i style="rotate:5deg;scale:1.12">★</i><i style="rotate:-3deg;scale:.92">★</i><svg viewBox="0 0 60 12" preserveAspectRatio="none" aria-hidden="true"><path class="sg" d="M1.22 9.54 L8.42 8.85 L15.72 7.42 L22.57 6.89 L29.66 6.54 L37.49 5.07 L44.77 3.90 L51.87 4.29 L59.04 3.22"/><path class="sd" d="M1.52 9.34 L8.72 8.65 L16.02 7.22 L22.87 6.69 L29.96 6.34 L37.79 4.87 L45.07 3.70 L52.17 4.09 L59.34 3.02"/><path class="sl" d="M1.02 10.74 L8.22 10.05 L15.52 8.62 L22.37 8.09 L29.46 7.74 L37.29 6.27 L44.57 5.10 L51.67 5.49 L58.84 4.42"/><path class="sc" d="M29.7 6.5 l1.8 -0.3 M51.9 4.3 l2.5 -0.4"/></svg></span>`;
const STARS = { honor: HONOR_STARS, goat: '★ AMTIERENDER GOAT ★', icon: '★★★', hero: '★★', inform: '★★', boot: '★★', shame: '☆', bday: '★', fire: '★★', gold: '★' };
const WATERMARK = { boot: '👟', shame: '🤡', bday: '🎉', fire: '🔥' };
function playerCard(u, { link = true, big = false, tier: forceTier = null } = {}) {
  const ci = cardInfo(u.id), { s, ovr, pos, rate, streak, capped } = ci, tier = forceTier || ci.tier, badges = forceTier ? [] : ci.badges;
  const T = CARD_TYPES[tier];
  const tagTxt = tier === 'fire' ? `ON FIRE · ${streak}` : T.tag;
  const nm = dname(u);
  const photo = u.photo ? `<img src="${esc(u.photo)}" alt="" loading="lazy">` : `<span class="fut-ini">${esc(initials(nm))}</span>`;
  const st = [[s.titles, 'GOAT'], [s.won, 'SIE'], [s.gf, 'TOR'], [s.tournaments, 'TUR'], [s.played, 'SPI'], [rate, 'QUO']];
  const stat = ([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`;
  const tag = link ? 'a' : 'div';
  return `<${tag} class="fut fut-${tier}${big ? ' fut-big' : ''}"${link ? ` href="#/spieler/${u.id}"` : ''} data-uid="${u.id}" title="${esc(nm)} – ${T.name}${badges.length ? ' + ' + badges.map(b => CARD_TYPES[b].name).join(', ') : ''}">
    <div class="fut-frame"><div class="fut-in">
      <div class="fut-bg"></div><div class="fut-rays"></div>${WATERMARK[tier] ? `<div class="fut-wm">${WATERMARK[tier]}</div>` : ''}${tier === 'fire' ? '<div class="fut-flames"></div>' : ''}${['gold', 'shame', 'honor'].includes(tier) ? '' : '<div class="fut-sparks"></div>'}${tier === 'inform' ? '<div class="fut-shards"></div>' : ''}${tier === 'goat' ? `<div class="fut-plasma"></div><div class="fut-beams"></div><div class="fut-bolts">${BOLTS}</div>` : ''}${tier === 'honor' ? `<div class="fut-rivets"></div><div class="fut-emblem"><img src="img/logo.svg" alt=""></div><div class="fut-scratch">${SCRATCH}</div>` : ''}
      ${tier === 'goat' ? `<div class="fut-crown">${CARD_LOGO}</div>` : tagTxt ? `<div class="fut-tag">${tagTxt}</div>` : ''}
      <div class="fut-photo">${photo}</div>
      <div class="fut-l"><b class="fut-ovr${ovr >= 100 ? ' x3' : ''}"${capped ? ' title="Maximum ohne Cup-Sieg erreicht"' : ''}>${ovr}${capped ? '<i class="fut-lock">🔒</i>' : ''}</b><span class="fut-pos">${pos}</span><i class="fut-sep"></i>
        <span class="fut-tr${s.titles ? '' : ' none'}" title="${s.titles} Turniersiege"><i class="fut-cup"></i><small>${s.titles}</small></span></div>
      <div class="fut-name">${esc(nm)}${isBirthday(u.birthdate) ? ' 🎂' : ''}</div>
      <div class="fut-stats"><div class="fut-col">${st.slice(0, 3).map(stat).join('')}</div><i></i><div class="fut-col">${st.slice(3).map(stat).join('')}</div></div>
      ${badges.length ? `<div class="fut-badges">${badges.map(b => `<span title="${CARD_TYPES[b].name}">${CARD_TYPES[b].emoji}</span>`).join('')}</div>` : ''}
      <div class="fut-stars">${STARS[tier]}</div>
      <div class="fut-holo"></div><div class="fut-shine"></div>
    </div></div></${tag}>`;
}
function cardLegendHTML() {
  return `<details class="card-legend"><summary>🃏 Kartentypen erklärt</summary>
    <p class="hint">Jeder hat genau eine Karte – die seltenste, die er gerade verdient. Weitere Titel erscheinen als kleine Abzeichen auf der Karte.</p>
    <div class="cl-list">${[...CARD_ORDER, 'gold', 'honor'].map((k, i) => { const T = CARD_TYPES[k]; return `<div class="cl-row">
      <span class="cl-sw fut-${k}"><i>${T.emoji}</i></span><div><b>${T.manual ? '' : i + 1 + '. '}${T.name}</b>${T.count ? `<small>${T.count}</small>` : ''}<span>${T.desc}</span></div></div>`; }).join('')}</div></details>
  <details class="card-legend"><summary>📈 So steigst du in der Elo auf</summary>
    <p class="hint">Die große Zahl oben links auf der Karte ist deine <b>Elo</b>. Sie <b>sammelt sich dauerhaft an</b> und fällt nie – jedes Spiel und jedes Turnier bringt dich weiter nach oben.</p>
    <div class="ovr-tbl">
      <div><span>Startwert</span><b>${ELO.base}</b></div>
      <div><span>✅ Sieg</span><b>+${ELO.win}</b></div>
      <div><span>🤝 Unentschieden</span><b>+0,5</b></div>
      <div><span>🎮 Turnier gespielt</span><b>+${ELO.tour}</b></div>
      <div><span>🥉 3. Platz</span><b>+${ELO.third}</b></div>
      <div><span>🥈 2. Platz</span><b>+${ELO.second}</b></div>
      <div><span>🏆 Goatcup-Sieg</span><b>+${ELO.title}</b></div>
    </div>
    <div class="elo-cap"><b>🔒 Die 99er-Grenze</b><span>Ohne Goatcup-Sieg ist bei <b>99</b> Schluss. Erst wer einmal einen Cup gewinnt, wird <b>Icon</b> und kann über 99 hinaus leveln – für immer. In der <b>Ruhmeshalle</b> stehen alle Sieger nebeneinander, sortiert nach Elo.</span></div>
    <p class="hint"><b>Beispiel:</b> 12 Siege, 2 Unentschieden, 3 Turniere, 1× Zweiter → 60 + 24 + 1 + 3 + 5 = <b>93</b>.</p>
    <h3 class="sub-h">Position</h3>
    <p class="hint">Die Position unter der Elo richtet sich nach deinen <b>Toren pro Spiel</b>:</p>
    <div class="ovr-tbl pos">
      <div><span><b>ST</b> Stürmer</span><b>ab 2,5</b></div>
      <div><span><b>ZOM</b> Zentr. off. Mittelfeld</span><b>ab 1,8</b></div>
      <div><span><b>ZM</b> Zentr. Mittelfeld</span><b>ab 1,2</b></div>
      <div><span><b>ZDM</b> Zentr. def. Mittelfeld</span><b>ab 0,7</b></div>
      <div><span><b>IV</b> Innenverteidiger</span><b>darunter</b></div>
      <div><span><b>NEU</b></span><b>noch kein Spiel</b></div>
    </div>
    <h3 class="sub-h">Werte auf der Karte</h3>
    <p class="hint"><b>GOAT</b> Turniersiege · <b>SIE</b> Siege · <b>TOR</b> geschossene Tore · <b>TUR</b> gespielte Turniere · <b>SPI</b> Spiele · <b>QUO</b> Siegquote in %</p>
  </details>`;
}

// Pack-Opening: neue Spezialkarte für den eingeloggten Spieler
function checkNewCard(id) {
  if (!S.me || S.me.uid !== id || !S.users[id]) return;
  const KEY = 'goatcup-seen-card', type = CARDS[id]?.type || 'gold';
  let seen = {}; try { seen = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  if (seen[id] === type) return;
  seen[id] = type; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch {}
  if (type === 'gold') return;
  const T = CARD_TYPES[type], el = document.createElement('div');
  el.className = 'pack';
  el.innerHTML = `<div class="pack-flash"></div><div class="pack-rays"></div>
    <div class="pack-card">${playerCard(S.users[id], { link: false, big: true })}</div>
    <div class="pack-txt"><small>Neue Karte</small><b>${T.emoji} ${T.name}</b><span>${T.desc}</span><em>Tippen zum Schließen</em></div>`;
  el.onclick = () => { el.classList.add('out'); setTimeout(() => el.remove(), 350); };
  document.body.appendChild(el);
}

// 3D-Neigung beim Hovern / Wischen
function tiltCard(e) {
  const c = e.target.closest?.('.fut'); if (!c) return;
  const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  c.style.setProperty('--rx', ((0.5 - y) * 18).toFixed(1) + 'deg');
  c.style.setProperty('--ry', ((x - 0.5) * 20).toFixed(1) + 'deg');
  c.style.setProperty('--mx', (x * 100).toFixed(0) + '%');
  c.style.setProperty('--my', (y * 100).toFixed(0) + '%');
  c.classList.add('tilt');
}
function untiltCard(e) {
  const c = e.target.closest?.('.fut'); if (!c || c.contains(e.relatedTarget)) return;
  c.classList.remove('tilt'); ['--rx', '--ry', '--mx', '--my'].forEach(p => c.style.removeProperty(p));
}
document.addEventListener('pointermove', tiltCard);
document.addEventListener('pointerdown', tiltCard);
document.addEventListener('pointerout', untiltCard);
document.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') untiltCard({ target: e.target, relatedTarget: null }); });

// ================================================================ Komponenten
function matchCard(t, m, lookup) {
  if (m.bye) {
    const u = lookup(m.winner);
    return `<div class="match bye"><div class="row win">${avatar(u, 'xs')}<span class="nm">${esc(dname(u))}</span><span class="sc">✓</span></div><div class="row free"><span class="nm">direkt weiter</span></div></div>`;
  }
  const row = (p, s, pen, extra = '') => {
    const u = p ? lookup(p) : null;
    const cls = m.winner ? (m.winner === p ? 'win' : 'lose') : '';
    return `<div class="row ${cls}">${extra}${p ? avatar(u, 'xs') : '<span class="av av-xs av-none"></span>'}<span class="nm">${p ? esc(dname(u)) : '<i>offen</i>'}</span><span class="sc">${s ?? ''}${pen != null ? `<small>(${pen})</small>` : ''}</span></div>`;
  };
  const live = !m.winner && B.isPlayable(m);
  const meta = m.when && !m.winner ? `<div class="mwhen">📅 ${esc(fmtWhen(m.when))}</div>` : '';
  const attrs = t.preview ? '' : `data-t="${t.id}" data-match="${m.id}"`;
  const clock = t.preview ? '' : timerChip(t, m);
  return `<button class="match${live ? ' live' : ''}" ${attrs}>${meta}${row(m.p1, m.s1, m.pen1)}${row(m.p2, m.s2, m.pen2, clock ? `<span class="mclock${B.isPlayed(m) ? ' sc-gap' : ''}">${clock}</span>` : '')}</button>`;
}

function bracketHTML(t, lookup = userById) {
  if (!t.rounds) {
    const p = B.plan(t.players.length, t.format, { groups: t.groups?.length, advance: t.advance, thirdPlace: t.wantThird });
    const lk = id => ({ id: id + 'x', name: id.slice(1), preview: true });
    const ids = t.format === 'groups'
      ? previewSeedsGroups(t.groups.length, t.advance)
      : Array.from({ length: p.Q }, (_, i) => i < p.W ? `§Sieger ${i + 1}` : `§Lucky Loser ${i - p.W + 1}`);
    const pt = B.createTournament({ name: 'x', players: ids, thirdPlace: t.wantThird }); pt.preview = true;
    return `<p class="hint">🔒 Der K.-o.-Baum füllt sich automatisch, sobald ${t.format === 'groups' ? 'alle Gruppenspiele' : 'alle Spiele der Runde 1'} gespielt sind.</p>` + bracketHTML(pt, lk);
  }
  let h = '<div class="bracket-scroll"><div class="bracket">';
  for (let r = 0; r < t.rounds; r++) {
    h += `<div class="round${r === t.rounds - 1 ? ' final' : ''}"><div class="round-title">${B.roundName(t, r)}</div><div class="round-matches">`;
    for (const m of t.matches.filter(x => x.round === r)) h += `<div class="m-wrap">${matchCard(t, m, lookup)}</div>`;
    h += '</div></div>';
  }
  const w = t.winner ? lookup(t.winner) : null;
  h += `<div class="round champ-col"><div class="round-title">Champion</div><div class="round-matches"><div class="m-wrap">
    ${w && !t.preview ? `<div class="champ-fut">${playerCard(w)}</div>` : `<div class="champ-card${w ? ' has' : ''}">${w ? avatar(w, 'lg') + `<b>${esc(dname(w))}</b>` : TROPHY + '<b>?</b>'}</div>`}</div></div></div>`;
  h += '</div></div>';
  const p3 = t.matches.find(m => m.round === 'p3');
  if (p3 && !p3.na) h += `<div class="p3"><div class="round-title">🥉 Spiel um Platz 3</div>${matchCard(t, p3, lookup)}</div>`;
  const pl = t.matches.find(m => m.round === 'pl');
  if (pl) h += `<div class="p3 plast"><div class="round-title">🤡 Spiel um den letzten Platz</div>${matchCard(t, pl, lookup)}</div>`;
  return h;
}

function previewSeedsGroups(G, A) {
  const lab = (r, g) => `§${r}. Gr. ${String.fromCharCode(65 + g)}`;
  if (A === 1) return Array.from({ length: G }, (_, g) => lab(1, g));
  if (G === 1) return Array.from({ length: A }, (_, r) => `§${r + 1}. Platz`);
  const Q = 2 * G, order = B.seedOrder(Q), s = new Array(Q);
  for (let g = 0; g < G; g++) s[g] = lab(1, g);
  for (let i = 0; i < Q / 2; i++) s[order[2 * i + 1] - 1] = lab(2, (order[2 * i] - 1) ^ 1);
  return s;
}

// ---------------------------------------------------------------- Stoppuhr pro Spiel (m.tStart = läuft seit, m.tAcc = bisher gestoppte ms)
const clockMs = m => (m.tAcc || 0) + (m.tStart ? Date.now() - m.tStart : 0);
const fmtDur = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), mm = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`; };
function timerChip(t, m) {
  if (!B.isPlayable(m)) return '';
  const ms = clockMs(m), run = !!m.tStart, played = B.isPlayed(m), act = isAdmin() && (!played || run);
  if (!run && !ms && !act) return '';
  const tick = run ? ` data-tick="${m.tStart}" data-acc="${m.tAcc || 0}"` : '';
  const lbl = run ? `<i class="mt-dot"></i><b>${fmtDur(ms)}</b><em>⏸</em>` : ms ? `⏱ <b>${fmtDur(ms)}</b>${act ? '<em>▶</em>' : ''}` : '⏱ <b>Start</b>';
  return `<span class="mtimer${run ? ' run' : ''}${act ? ' act' : ''}" data-timer="${m.id}" data-t="${t.id}"${tick} title="${act ? (run ? 'Stoppuhr anhalten' : 'Stoppuhr starten') : 'Spieldauer'}">${lbl}</span>`;
}
async function toggleTimer(tid, mid) {
  const t = S.tournaments.find(x => x.id === tid); if (!t || !isAdmin()) return;
  const tt = structuredClone(t), m = B.findMatch(tt, mid); if (!m) return;
  if (m.tStart) { m.tAcc = (m.tAcc || 0) + Date.now() - m.tStart; m.tStart = null; } else m.tStart = Date.now();
  const ok = await run(() => db.saveTournament(tt), m.tStart ? '⏱ Stoppuhr läuft' : `⏸ Gestoppt bei ${fmtDur(m.tAcc)}`);
  if (ok && !m.tStart && !B.isPlayed(m)) setTimeout(() => openMatch(tid, mid), 150);   // gestoppt → gleich Ergebnis eintragen
}
document.addEventListener('click', e => {
  const c = e.target.closest?.('[data-timer]'); if (!c) return;
  e.preventDefault(); e.stopPropagation();
  if (c.classList.contains('act')) toggleTimer(c.dataset.t, c.dataset.timer);
}, true);
setInterval(() => document.querySelectorAll('[data-tick]').forEach(el => { const b = el.querySelector('b'); if (b) b.textContent = fmtDur(+el.dataset.acc + Date.now() - +el.dataset.tick); }), 1000);

function matchRow({ t, m }, short = false, bet = false) {
  const a = userById(m.p1), b = userById(m.p2);
  const pens = m.pen1 != null ? `<small>n.E. ${m.pen1}:${m.pen2}</small>` : '';
  const when = m.playedAt ? fmtDate(m.playedAt) : (m.when ? fmtWhen(m.when) : '');
  const played = B.isPlayed(m);
  const odds = bet && !played && B.isPlayable(m) ? matchOdds(t, m) : null, mb = odds ? myBet(t, m.id) : null;
  const oc = (pick, lbl) => `<span class="mo${mb?.pick === pick ? ' on' : ''}">${lbl}<b>${fmtOdds(odds[pick])}</b></span>`;
  return `<button class="mrow${odds ? ' has-odds' : ''}" data-t="${t.id}" ${odds ? 'data-betm' : 'data-match'}="${m.id}">
    <div class="mrow-meta"><span>${short || t.format === 'single' ? '' : esc(t.name) + ' · '}${esc(B.matchLabel(t, m))}</span><span class="mrow-r">${esc(when)}${timerChip(t, m)}</span></div>
    <div class="mrow-main">
      <span class="side l${m.winner === m.p1 ? ' w' : ''}"><span class="nm">${esc(dname(a))}</span>${avatar(a, 'sm')}</span>
      <span class="score">${played ? `${m.s1}<i>:</i>${m.s2}` : '<em>vs</em>'}${pens}</span>
      <span class="side r${m.winner === m.p2 ? ' w' : ''}">${avatar(b, 'sm')}<span class="nm">${esc(dname(b))}</span></span>
    </div>${odds ? `<div class="mrow-odds">${oc(m.p1, '1')}${odds.draw ? oc('draw', 'X') : '<span class="mo-gap"></span>'}${oc(m.p2, '2')}</div>${mb ? `<div class="mrow-tip">🎲 Dein Tipp: ${mb.stake} ${COIN} auf ${mb.pick === 'draw' ? 'Remis' : esc(dname(S.users[mb.pick]))}</div>` : ''}` : ''}</button>`;
}

function tournamentCard(t) {
  const w = t.winner ? userById(t.winner) : null;
  const done = B.allMatches(t).filter(B.isPlayed).length;
  const total = B.stageMatches(t).length + (t.rounds ? t.matches.filter(m => !m.bye && !m.na).length : B.plan(t.players.length, t.format, { groups: t.groups?.length, advance: t.advance, thirdPlace: t.wantThird, double: t.double, lastPlace: t.wantLast }).ko);
  const pl = t.placements || {};
  const top = [1, 2, 3].flatMap(p => Object.keys(pl).filter(id => pl[id] === p).map(id => {
    const u = userById(id);
    return `<div class="t3 p${p}"><span class="t3-m">${p === 1 ? '🥇' : medal(p)}</span>${avatar(u, 'xs')}<span class="t3-n">${esc(dname(u))}</span></div>`;
  })).join('');
  return `<a class="tcard" href="#/turnier/${t.id}">
    <div class="tcard-top"><b>${esc(t.name)}</b><span class="pill ${t.status}">${t.status === 'finished' ? 'Beendet' : 'Läuft'}</span></div>
    <div class="tcard-meta">${fmtDate(t.createdAt)} · ${t.players.length} Spieler · ${fmtName(t)}</div>
    ${t.status === 'finished' ? (top ? `<div class="top3">${top}</div>` : w ? `<div class="tcard-win">${avatar(w, 'sm')}<span>🏆 ${esc(dname(w))}</span></div>` : '')
        : `<div class="progress"><div style="width:${total ? Math.round(done / total * 100) : 0}%"></div></div><div class="tcard-meta">${done}/${total} Spiele gespielt</div>`}
  </a>`;
}

const section = (title, body, extra = '') => `<section class="sec"><div class="sec-head"><h2>${title}</h2>${extra}</div>${body}</section>`;
const empty = (txt, btn = '') => `<div class="empty">${txt}${btn}</div>`;

// ---------------------------------------------------------------- Format-Planer (Rechner + Neues Turnier)
const koName = Q => B.ROUND_NAMES[Math.log2(Q) - 1] || `Runde der letzten ${Q}`;
const uniq = a => a.filter((v, i) => a.indexOf(v) === i);

function normFmt(n, st) {
  if (st.format === 'll' && !B.plan(n, 'll').ok) st.format = 'groups';
  if (st.format === 'league' && n < 3) st.format = 'ko';
  if (st.format === 'groups' && !B.groupOptions(n).length) st.format = 'ko';
  if (st.format === 'groups') {
    if (!B.groupOptions(n).includes(st.groups)) Object.assign(st, B.suggestGroups(n));
    const ao = B.advanceOptions(n, st.groups);
    if (!ao.includes(st.advance)) st.advance = ao.includes(2) ? 2 : ao[0];
  }
  return st;
}

function formatPicker(n, st, idp) {
  const btns = Object.entries(B.FORMATS).map(([k, f]) => {
    const dis = k === 'll' ? !B.plan(n, 'll').ok : k === 'groups' ? !B.groupOptions(n).length : k === 'league' ? n < 3 : n < 2;
    const why = k === 'll' ? 'Nur bei gerader Spielerzahl (ab 4)' : 'Ab 3 Spielern';
    return `<button class="fmt${st.format === k ? ' on' : ''}" data-${idp}fmt="${k}"${dis ? ' disabled' : ''}>
      <b>${f.icon} ${f.name}</b><small>${dis ? why : f.short}</small></button>`;
  }).join('');
  let extra = '';
  if (st.format === 'groups') {
    const gOpts = B.groupOptions(n), aOpts = B.advanceOptions(n, st.groups);
    extra = `<div class="fmt-opts">
      <label class="field"><span>Gruppen</span><select data-${idp}opt="groups">${gOpts.map(G =>
        `<option value="${G}"${G === st.groups ? ' selected' : ''}>${G === 1 ? '1 Gruppe (Liga)' : G + ' Gruppen'} à ${uniq(B.groupSizes(n, G)).join('/')}</option>`).join('')}</select></label>
      <label class="field"><span>Weiter pro Gruppe</span><select data-${idp}opt="advance">${aOpts.map(a =>
        `<option value="${a}"${a === st.advance ? ' selected' : ''}>Top ${a} → ${koName(st.groups * a)}</option>`).join('')}</select></label></div>`;
  }
  if (st.format === 'league') extra = `<div class="fmt-opts"><label class="field"><span>Spiele gegeneinander</span><select data-${idp}opt="double">
      <option value="0"${st.double ? '' : ' selected'}>1× (nur Hinspiel)</option><option value="1"${st.double ? ' selected' : ''}>2× (Hin- & Rückspiel)</option></select></label></div>`;
  return `<div class="fmts">${btns}</div>${extra}`;
}

function bindFmt(idp, st) {
  app.querySelectorAll(`[data-${idp}fmt]`).forEach(b => b.onclick = () => { st.format = b.dataset[idp + 'fmt']; render(); });
  app.querySelectorAll(`[data-${idp}opt]`).forEach(s => s.onchange = () => { st[s.dataset[idp + 'opt']] = +s.value; render(); });
}

function planHTML(n, st, third = true) {
  const p = B.plan(n, st.format, { groups: st.groups, advance: st.advance, thirdPlace: third, double: st.double, lastPlace: st.last });
  const box = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  let stats, txt;
  if (st.format === 'groups') {
    const sizes = uniq(p.sizes).join(' bzw. '), odd = p.sizes.some(s => s % 2);
    stats = box(st.groups, st.groups === 1 ? 'Liga' : 'Gruppen') + box(p.stage, 'Gruppenspiele') + box(p.ko, 'K.-o.-Spiele') + box(p.minGames + '+', 'Spiele/Spieler');
    txt = `${st.groups === 1 ? `Alle ${n} spielen in einer Liga` : `${st.groups} Gruppen mit je ${sizes} Spielern`} – <b>jeder gegen jeden</b>, jeder hat mindestens ${p.minGames} Spiele.
      Die <b>Top ${st.advance}</b> ${st.groups === 1 ? 'der Tabelle' : 'jeder Gruppe'} ziehen ins <b>${koName(p.Q)}</b> ein${st.groups > 1 && st.advance === 2 ? ' (Gruppensieger gegen Zweite einer anderen Gruppe)' : ''}.
      <b>Kein Freilos.</b>${odd ? ' Bei ungerader Gruppengröße setzt pro Spieltag einer aus – am Ende haben aber alle gleich viele Spiele.' : ''}
      Sieg = 3 Punkte, Remis = 1. Bei Punktgleichheit zählt Tordifferenz, dann Tore, dann der direkte Vergleich.`;
  } else if (st.format === 'league') {
    stats = box(n, 'Spieler') + box(p.stage, 'Spiele') + box(p.minGames, 'Spiele/Spieler') + box(st.double ? '2×' : '1×', 'gegeneinander');
    txt = `Alle ${n} spielen <b>jeder gegen jeden</b>${st.double ? ' mit <b>Hin- und Rückspiel</b>' : ''} in einer Tabelle. Wer am Ende <b>Tabellenerster</b> ist, wird Champion – kein K.-o., <b>kein Freilos</b>.
      ${n % 2 ? 'Bei ungerader Spielerzahl setzt pro Spieltag einer aus. ' : ''}Sieg = 3 Punkte, Remis = 1. Bei Punktgleichheit zählt Tordifferenz, dann Tore, dann der direkte Vergleich.`;
  } else if (st.format === 'll') {
    stats = box(p.W, 'Spiele Runde 1') + box(p.W, 'Sieger') + box(p.LL, 'Lucky Loser') + box(koName(p.Q).replace('finale', '-<br>finale'), 'danach');
    txt = `Alle ${n} Spieler spielen in <b>Runde 1</b> (${p.W} Spiele). ${p.LL
      ? `Die ${p.W} Sieger plus die <b>${p.LL} knappsten Verlierer</b> (geringste Tordifferenz, dann mehr geschossene Tore) ziehen ins <b>${koName(p.Q)}</b> ein.`
      : `Die ${p.W} Sieger bilden direkt das <b>${koName(p.Q)}</b>.`} <b>Kein Freilos.</b>`;
  } else {
    const first = koName(p.size / 2 >= 2 ? p.size / 2 : 2);
    stats = box(n, 'Spieler') + box(p.byes ? p.quali / 2 : n / 2, p.byes ? 'Quali-Spiele' : 'Spiele Runde 1') + box(p.byes, 'direkt weiter') + box(p.rounds, 'Runden');
    txt = p.byes === 0
      ? `Perfekt – bei ${n} Spielern geht der Baum genau auf, alle spielen schon in Runde 1.`
      : `Ein K.-o.-Baum geht nur mit 2, 4, 8, 16 … Spielern auf. Deshalb spielen <b>${p.quali} Spieler eine Quali-Runde</b> (${p.quali / 2} Spiele) um ${p.quali / 2} Plätze, die übrigen <b>${p.byes} sind direkt im ${first}</b>.
         Wer direkt weiter ist, entscheidet das Los oder die Setzliste. 💡 Wenn niemand ein Freilos bekommen soll: „Gruppen + K.-o.“ oder „Lucky Loser“ wählen.`;
  }
  const total = p.stage + p.ko;
  const lastTxt = p.last ? ` 🤡 Die beiden Schwächsten ${st.format === 'ko' ? 'der ersten Runde' : st.format === 'll' ? 'der Ausgeschiedenen' : 'Gruppenletzten'} spielen außerdem <b>um den letzten Platz</b>.` : '';
  return `<div class="explain"><div class="ex-stats">${stats}</div><p>${txt}${lastTxt} Insgesamt <b>${total} Spiele</b>.</p></div>`;
}

function previewHTML(n, st, ids, lookup, third = true) {
  const t = B.createTournament({ name: 'Vorschau', players: ids, thirdPlace: third, format: st.format, groups: st.groups, advance: st.advance, double: !!st.double });
  t.preview = true;
  if (t.format === 'league') return `<div class="ggrid">${t.groups.map(g => groupTableHTML(t, g, lookup)).join('')}</div>`;
  let h = '';
  if (t.format === 'groups') h += `<div class="ggrid">${t.groups.map(g => groupTableHTML(t, g, lookup)).join('')}</div>`;
  if (t.format === 'll') h += `<div class="r1-prev">${t.r1.map((m, i) => `<div class="r1p"><span>${i + 1}</span>${esc(dname(lookup(m.p1)))} <i>vs</i> ${esc(dname(lookup(m.p2)))}</div>`).join('')}</div>`;
  return h + bracketHTML(t, lookup);
}

// ---------------------------------------------------------------- Gruppen & Runde 1
function groupTableHTML(t, g, lookup = userById) {
  const tb = B.groupTable(g), done = g.matches.filter(B.isPlayed).length;
  return `<div class="gtable"><div class="gt-head"><b>${t.groups.length === 1 ? 'Tabelle' : 'Gruppe ' + g.name}</b><small>${done}/${g.matches.length} Spiele</small></div>
    <table><thead><tr><th></th><th class="l">Spieler</th><th>Sp</th><th>S</th><th>U</th><th>N</th><th>Tore</th><th>Pkt</th></tr></thead><tbody>
    ${tb.map((r, i) => {
      const u = lookup(r.id), name = `${avatar(u, 'xs')}<span>${esc(dname(u))}</span>`;
      return `<tr class="${i < (t.format === 'league' ? 1 : t.advance) ? 'q' : ''}"><td class="pos">${i + 1}</td><td class="l">${S.users[r.id] && !t.preview ? `<a class="gt-p" href="#/spieler/${r.id}">${name}</a>` : `<span class="gt-p">${name}</span>`}</td>
        <td>${r.sp}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf}:${r.ga}</td><td><b>${r.pts}</b></td></tr>`;
    }).join('')}</tbody></table></div>`;
}

function groupsHTML(t, withMatches = true) {
  return `<div class="ggrid">${t.groups.map(g => groupTableHTML(t, g)).join('')}</div>
    <p class="hint"><span class="qdot"></span> = ${t.format === 'league' ? 'Tabellenführer – am Ende Champion' : `zieht ins ${koName(t.groups.length * t.advance)} ein`}</p>` +
    (withMatches ? t.groups.map(g => {
      const open = g.matches.some(m => !B.isPlayed(m));
      return `<details class="gm"${open ? ' open' : ''}><summary>Spiele ${t.groups.length === 1 ? 'der Liga' : 'Gruppe ' + g.name} <small>${g.matches.filter(B.isPlayed).length}/${g.matches.length}</small></summary>
        <div class="list">${g.matches.map(m => matchRow({ t, m }, true)).join('')}</div></details>`;
    }).join('') : '');
}

function llHTML(t) {
  const { winners, losers } = B.llRanking(t), p = B.plan(t.players.length, 'll'), all = B.stageDone(t);
  let h = `<div class="list">${t.r1.map(m => matchRow({ t, m }, true)).join('')}</div>`;
  if (losers.length && p.LL) h += `<h3 class="sub-h">🍀 Lucky-Loser-Wertung <small>(${p.LL} ${p.LL === 1 ? 'Platz' : 'Plätze'})</small></h3>
    <div class="rank">${losers.map((x, i) => {
      const u = userById(x.id), inn = i < p.LL;
      return `<a class="rank-row" href="#/spieler/${x.id}"><span class="pos">${i + 1}</span>${avatar(u, 'sm')}<span class="nm">${esc(dname(u))}<small>verloren ${x.m.s1}:${x.m.s2}${x.m.pen1 != null ? ` (n.E. ${x.m.pen1}:${x.m.pen2})` : ''}</small></span>
        <span class="r-stats">${all ? (inn ? '<b class="ok">✓ weiter</b>' : 'raus') : (inn ? 'auf Kurs' : '')}</span></a>`;
    }).join('')}</div>${all ? '' : '<p class="hint">Vorläufig – entschieden wird, wenn alle Spiele der Runde 1 gespielt sind.</p>'}`;
  return h;
}

function podiumHTML(t) {
  const by = p => Object.keys(t.placements).filter(id => t.placements[id] === p);
  const col = (p, cls) => `<div class="pod ${cls}">${by(p).map(id => { const u = userById(id); return `<a href="#/spieler/${id}">${avatar(u, p === 1 ? 'lg' : 'md')}<b>${esc(dname(u))}</b></a>`; }).join('') || '<span class="muted">–</span>'}<div class="pod-bar">${medal(p)}<span>${p}.</span></div></div>`;
  return `<div class="podium">${col(2, 'p2')}${col(1, 'p1')}${col(3, 'p3')}</div>`;
}

// ================================================================ Seiten
function pageHome() {
  const ts = sortedT();
  const running = ts.find(t => t.status === 'running');
  const cur = running || ts[0];
  const champ = championId() ? userById(championId()) : null;
  let h = `<div class="home-top${champ ? ' two' : ''}"><section class="hero"><div class="hero-glow"></div>
    <div class="hero-in"><img class="hero-logo" src="img/logo.svg" alt="Goatcup-Logo"><div class="kicker">⚽ FC27-Turnier</div><h1>GOAT<span>CUP</span></h1><div class="hero-year">2026</div><p>Wer ist der Greatest of All Time?</p></div></section>`;
  if (champ) {
    h += `<section class="goat-spot"><div class="goat-label">Amtierender GOAT</div>${playerCard(champ, { big: true })}</section>`;
  }
  h += '</div>';
  const tick = lcTickerData();
  if (tick.length) h += lcTickerHTML();
  if (!running) { const ffh = ffHTML(null); if (ffh) h += `<section class="sec ff-home">${ffh}</section>`; }   // Final Four auch ohne Turnier
  if (!cur) {
    h += empty('<div class="big">🏟️</div>Noch kein Turnier gestartet.', isAdmin() ? '<a class="btn" href="#/neu">+ Turnier starten</a>' : '');
  } else {
    const next = running ? B.allMatches(running).filter(m => B.isPlayable(m) && !B.isPlayed(m)).slice(0, 6) : [];
    let body;
    if (cur.format === 'manual' || (cur.format === 'league' && cur.status === 'finished')) body = podiumHTML(cur);
    else if (cur.format === 'league') body = groupsHTML(cur, false);
    else if (cur.rounds) body = bracketHTML(cur);
    else if (cur.format === 'groups') body = groupsHTML(cur, false);
    else body = llHTML(cur);
    h += section(running ? `<span class="dot"></span>${esc(cur.name)}` : `Letztes Turnier: ${esc(cur.name)}`,
      (running ? ffHTML(running) : '') + body + (running ? betsHTML(running) + cupHTML(running) : ''), `<a class="link" href="#/turnier/${cur.id}">Details →</a>`);
    if (next.length) h += section('Nächste Spiele', `<div class="list">${next.map(m => matchRow({ t: running, m }, true, true)).join('')}</div>`);
  }
  const recent = allPlayedMatches().slice(0, 5);
  if (recent.length) h += section('Letzte Ergebnisse', `<div class="list">${recent.map(x => matchRow(x)).join('')}</div>`, '<a class="link" href="#/spiele">Alle →</a>');
  if (Object.keys(S.users).length) h += section('Hall of Fame / Shame', hallOfFameHTML());
  const rk = eloRanking().filter(x => x.s.tournaments > 0).slice(0, 5);
  if (rk.length) h += section('Ewige Tabelle', rankTable(rk), '<a class="link" href="#/spieler">Alle →</a>');
  if (isAdmin() && cur) h += `<a class="btn block big-btn new-btn" href="#/neu">＋ Neues Turnier</a>`;
  return { html: h, mount() {
    if (tick.length) startTicker(tick);
    ['fav-cfg', 'fav-cfg2'].forEach(id => document.getElementById(id)?.addEventListener('click', () => openFavEditor(running || null)));
    if (!running) return;
    app.querySelectorAll('[data-betm]').forEach(b => b.onclick = () => openBet(running, b.dataset.betm));
    app.querySelectorAll('[data-fav]').forEach(b => b.onclick = () => openWinBet(running, b.dataset.fav));
  } };
}

// ================================================================ Wetten & Favoriten (Spielgeld „Goat-Coins“, nur bei laufendem Turnier)
const BET_START = 100, COIN = '🪙';
const r2 = x => Math.round(x * 100) / 100;
const fmtOdds = x => (+x).toFixed(2).replace('.', ',');
// Stärke für die Quoten = Elo + Form im laufenden Turnier (Sieg +8, Remis +1, Niederlage −8, Tordifferenz ±1 je Tor, max. ±3 pro Spiel)
const FORM = { win: 8, draw: 1, loss: -8, goal: 1, goalCap: 3 };
function form(t, id) {
  let f = 0;
  if (t) for (const m of B.allMatches(t)) {
    if (!B.isPlayed(m) || (m.p1 !== id && m.p2 !== id)) continue;
    const me1 = m.p1 === id, gd = (me1 ? m.s1 - m.s2 : m.s2 - m.s1);
    f += !m.winner ? FORM.draw : m.winner === id ? FORM.win : FORM.loss;
    f += Math.max(-FORM.goalCap, Math.min(FORM.goalCap, gd * FORM.goal));
  }
  return f;
}
const formDots = (t, id) => B.allMatches(t).filter(m => B.isPlayed(m) && (m.p1 === id || m.p2 === id)).slice(-5)
  .map(m => `<i class="${!m.winner ? 'd' : m.winner === id ? 'w' : 'l'}"></i>`).join('');
const strength = (id, t) => eloOf(id).raw + form(t, id);
const toOdds = (p, max = 15) => Math.min(max, Math.max(1.05, r2(0.93 / Math.max(p, 0.001))));
const drawable = m => m.round === 'g' || m.round === 's';
// Quoten entstehen aus den Einsätzen der Spieler (Wett-Pott): Je mehr Coins auf einen Ausgang gesetzt werden,
// desto niedriger wird seine Quote. Damit das erste Spiel nicht leer startet, liegt ein kleiner Start-Pott
// (BET_SEED Coins) im Topf, verteilt nach der Elo-Einschätzung. Die Quote wird beim Setzen festgeschrieben.
const BET_SEED = 100;
function eloSplit(t, m) {
  let p1 = 1 / (1 + Math.pow(10, (strength(m.p2, t) - strength(m.p1, t)) / 60)), p2 = 1 - p1, pd = 0;
  if (drawable(m)) { pd = 0.24 * (1 - Math.abs(p1 - p2)); p1 *= 1 - pd; p2 *= 1 - pd; }
  return { [m.p1]: p1, [m.p2]: p2, ...(pd ? { draw: pd } : {}) };
}
function matchPool(t, m, excl) {
  const keys = [m.p1, m.p2, ...(drawable(m) ? ['draw'] : [])], st = Object.fromEntries(keys.map(k => [k, 0]));
  let n = 0;
  for (const b of S.bets) if (b.tid === t.id && b.mid === m.id && b.pick in st && b.uid !== excl) { st[b.pick] += b.stake; n++; }
  return { keys, st, n, total: keys.reduce((a, k) => a + st[k], 0) };
}
function matchOdds(t, m, excl = null) {
  const prior = eloSplit(t, m), pool = matchPool(t, m, excl), sum = pool.total + BET_SEED, o = { draw: null };
  for (const k of pool.keys) o[k] = toOdds((pool.st[k] + BET_SEED * prior[k]) / sum);
  return o;
}
const WIN = 'win'; // mid für Wetten auf den Turniersieger
const champOf = t => t.status === 'finished' ? Object.keys(t.placements || {}).find(k => t.placements[k] === 1) || null : null;
function betState(t, b) {
  if (b.mid === WIN) {
    if (t.status === 'finished') { const c = champOf(t); return !c ? 'void' : c === b.pick ? 'won' : 'lost'; }
    return eliminated(t).has(b.pick) ? 'lost' : 'open';
  }
  const m = B.findMatch(t, b.mid);
  if (!m || !B.isPlayable(m)) return 'void';
  if (!B.isPlayed(m)) return 'open';
  return (b.pick === 'draw' ? !m.winner : m.winner === b.pick) ? 'won' : 'lost';
}
const betWin = b => Math.round(b.stake * b.odds);
function wallet(t, uid) {
  let bal = BET_START, open = 0, n = 0;
  for (const b of S.bets) if (b.tid === t.id && b.uid === uid) {
    const st = betState(t, b); n++;
    if (st === 'open') { bal -= b.stake; open += b.stake; }
    else if (st === 'won') bal += betWin(b) - b.stake;
    else if (st === 'lost') bal -= b.stake;
  }
  return { bal, open, n, total: bal + open };
}
const myUid = () => (S.me?.uid && S.users[S.me.uid] ? S.me.uid : null);
const myBet = (t, mid) => S.bets.find(b => b.tid === t.id && b.mid === mid && b.uid === myUid());

// Favoriten: Turniersieg-Quote aller noch nicht ausgeschiedenen Spieler (Admin kann einzelne Quoten überschreiben)
function eliminated(t) {
  const out = new Set();
  for (const m of t.matches || []) if (m.round !== 'p3' && B.isPlayed(m) && m.winner) { const l = B.loser(m); if (l) out.add(l); }
  if (t.koPlayers) for (const p of t.players) if (!t.koPlayers.includes(p)) out.add(p);
  return out;
}
// Turniersieger-Pott: Start-Pott nach Elo + Einsätze aller offenen Tipps auf noch lebende Spieler
const WIN_SEED = 300;
function winPool(t, excl) {
  const out = eliminated(t), alive = (t.players || []).filter(p => !out.has(p) && S.users[p]), st = Object.fromEntries(alive.map(id => [id, 0]));
  let n = 0;
  for (const b of S.bets) if (b.tid === t.id && b.mid === WIN && b.pick in st && b.uid !== excl) { st[b.pick] += b.stake; n++; }
  return { alive, st, n, total: alive.reduce((a, k) => a + st[k], 0) };
}
function favorites(t, excl = null) {
  const pool = winPool(t, excl), alive = pool.alive;
  const w = Object.fromEntries(alive.map(id => [id, Math.pow(10, strength(id, t) / 80)]));
  const wsum = Object.values(w).reduce((a, b) => a + b, 0) || 1, sum = pool.total + WIN_SEED;
  return alive.map(id => ({ id, odds: toOdds((pool.st[id] + WIN_SEED * w[id] / wsum) / sum, 50), stake: pool.st[id] }))
    .sort((a, b) => a.odds - b.odds || dname(S.users[a.id]).localeCompare(dname(S.users[b.id])));
}
// Final Four: die 4 Spieler mit den meisten Votes (trägt der Admin im ⚙️-Menü ein).
// Die Votes liegen turnierunabhängig in S.ff (Sonder-Dokument „_ff“); ältere Turniere hatten sie noch in t.fav.
const ffSrc = t => S.ff || t?.fav || [...S.tournaments].filter(x => x.fav).sort((a, b) => b.createdAt - a.createdAt)[0]?.fav || {};
const ffVisible = t => ffSrc(t).show !== false;
const activeIds = () => Object.values(S.users).filter(u => !u.deleted).map(u => u.id);
function finalFour(t, votes = ffSrc(t).votes) {
  const v = votes || {};
  return (t ? t.players || [] : activeIds()).filter(id => S.users[id] && !S.users[id].deleted && +v[id] > 0)
    .sort((a, b) => v[b] - v[a] || strength(b) - strength(a)).slice(0, 4).map(id => ({ id, votes: +v[id] }));
}
function favCard(t, id, odds, extra = '', cls = '') {
  const c = cardInfo(id), mine = myBet(t, WIN)?.pick === id, out = odds == null;
  return `<button class="fav-it fut-${c.tier}${mine ? ' on' : ''}${out ? ' out' : ''}${cls}" ${out ? 'disabled' : `data-fav="${id}"`}>${mine ? '<span class="fav-tip">🎲</span>' : ''}${extra}
    <span class="rk-wrap"><span class="rk-elo${c.ovr >= 100 ? ' x3' : ''}"><b>${c.ovr}</b><i>ELO</i></span></span>
    <span class="fav-nm">${esc(dname(S.users[id]))}</span><span class="fav-q">${out ? 'raus' : fmtOdds(odds)}</span></button>`;
}
// „Wer holt den Cup?“ – alle noch lebenden Spieler als Mini-Karten zum Siegertipp
function cupHTML(t) {
  const all = favorites(t); if (!all.length) return '';
  const mb = myBet(t, WIN);
  return `<div class="fav cup"><div class="fav-h"><b>🏆 Wer holt den Cup?</b><small>antippen zum Wetten</small></div>
    <div class="fav-list">${all.map(x => favCard(t, x.id, x.odds)).join('')}</div>
    ${mb && S.users[mb.pick] ? `<div class="fav-mine">🎲 Dein Siegertipp: <b>${esc(dname(S.users[mb.pick]))}</b> · ${mb.stake} ${COIN} zu ${fmtOdds(mb.odds)}</div>` : ''}</div>`;
}
// „Final Four Prediction“ – die 4 mit den meisten Votes als echte Spielerkarten
function ffHTML(t) {   // t = laufendes Turnier (mit Wetten) oder null (nur Votes, außerhalb eines Turniers)
  const ff = finalFour(t), cfg = isAdmin() ? '<button class="fav-cfg" id="fav-cfg" aria-label="Final Four einstellen">⚙️</button>' : '';
  if (!ffVisible(t)) return isAdmin() ? '<div class="fav-off">⭐ Final Four Prediction ausgeblendet · <button class="link-btn2" id="fav-cfg2">einstellen</button></div>' : '';
  if (!ff.length) return isAdmin() ? '<div class="fav-off">⭐ Final Four Prediction: noch keine Votes · <button class="link-btn2" id="fav-cfg2">Votes eintragen</button></div>' : '';
  const odds = t ? Object.fromEntries(favorites(t).map(x => [x.id, x.odds])) : {}, mine = t ? myBet(t, WIN)?.pick : null;
  return `<div class="ffp${t ? '' : ' solo'}"><div class="fav-h"><b>⭐ Final Four Prediction</b><small>nach Votes</small>${cfg}</div>
    <div class="ffp-grid">${ff.map((x, i) => { const q = odds[x.id], out = t && q == null, tag = t && !out ? 'button' : 'div';
      return `<${tag} class="ffp-it${out ? ' out' : ''}${mine === x.id ? ' on' : ''}${t ? '' : ' static'}" ${t && !out ? `data-fav="${x.id}"` : ''}>
      <span class="ffp-rank">${i + 1}</span>${playerCard(S.users[x.id], { link: false })}
      <span class="ffp-foot"><span>🗳️ ${x.votes}</span>${t ? `<b>${out ? 'raus' : fmtOdds(q)}</b>` : ''}</span>${mine === x.id ? '<span class="ffp-tip">🎲 Dein Tipp</span>' : ''}</${tag}>`; }).join('')}</div></div>`;
}
// Dezenter Wettbüro-Hinweis: Guthaben, letzte Ergebnisse, beste Tipper – alles in einer schmalen Leiste
function betsHTML(t) {
  const me = myUid(), w = me ? wallet(t, me) : null;
  const mine = me ? S.bets.filter(b => b.tid === t.id && b.uid === me && ['won', 'lost'].includes(betState(t, b))) : [];
  const top = [...new Set(S.bets.filter(b => b.tid === t.id).map(b => b.uid))].filter(id => S.users[id])
    .map(id => ({ id, ...wallet(t, id) })).sort((a, b) => b.total - a.total)[0];
  const last = mine.slice(-2).reverse().map(b => { const st = betState(t, b); return `<span class="${st}">${st === 'won' ? `+${betWin(b) - b.stake}` : `−${b.stake}`}</span>`; }).join('');
  return `<div class="bets"><span class="bets-t">🎲 Wettbüro</span>
    ${w ? `<span class="wallet">${w.bal} ${COIN}${w.open ? `<small> +${w.open} offen</small>` : ''}</span>` : '<a class="bets-login" href="#/profil">anmelden &amp; mitwetten</a>'}
    ${last ? `<span class="bet-done">${last}</span>` : ''}
    ${top ? `<span class="bets-top">🥇 ${esc(dname(S.users[top.id]))} ${top.total}</span>` : ''}
    <span class="bets-how">Spiel oder Cup-Favorit antippen</span></div>`;
}
function openBet(t, mid, pick) {
  const m = B.findMatch(t, mid); if (!m) return;
  const me = myUid(), own = me && (m.p1 === me || m.p2 === me), done = !B.isPlayable(m) || B.isPlayed(m);
  const o = matchOdds(t, m), old = me ? myBet(t, mid) : null, avail = me ? wallet(t, me).bal + (old ? old.stake : 0) : 0;
  pick ||= old?.pick || null;
  const a = S.users[m.p1], b = S.users[m.p2];
  const opt = (p, label, u) => `<button type="button" class="wb-opt${u ? ' fut-' + cardInfo(u.id).tier : ''}" data-pick="${p}">
    ${u ? avatar(u, 'md') : '<span class="wb-x">X</span>'}<span>${label}</span>${u ? `<em class="wb-form">${formDots(t, u.id) || '–'}</em>` : '<em class="wb-form"></em>'}<b>${fmtOdds(o[p])}</b></button>`;
  let why = !me ? 'Zum Wetten bitte <a href="#/profil">anmelden</a>.' : own ? 'Auf eigene Spiele kannst du nicht wetten.' : done ? 'Auf dieses Spiel kann nicht mehr gewettet werden.' : avail < 1 ? 'Kein Guthaben mehr – warte auf die Ergebnisse deiner offenen Tipps.' : '';
  showModal(`<div class="m-head"><small>🎲 Wettbüro · ${esc(t.name)}</small><h2>${esc(B.matchLabel(t, m))}</h2></div>
    <div class="wb-opts">${opt(m.p1, esc(dname(a)), a)}${o.draw ? opt('draw', 'Remis') : ''}${opt(m.p2, esc(dname(b)), b)}</div>
    ${(() => { const pl = matchPool(t, m); return pl.n ? `<div class="wb-pool"><div class="wb-bar">${pl.keys.map(k => `<i style="flex:${pl.st[k] || 0.001}" class="${k === 'draw' ? 'd' : k === m.p1 ? 'a' : 'b'}"></i>`).join('')}</div>
      <small>Im Pott: <b>${pl.total} ${COIN}</b> aus ${pl.n} ${pl.n === 1 ? 'Tipp' : 'Tipps'} · ${pl.keys.map(k => `${k === 'draw' ? 'Remis' : esc(dname(S.users[k]))} ${pl.st[k]}`).join(' · ')}</small></div>`
      : '<div class="wb-pool"><small>Noch keine Tipps – die Quoten kommen aus Elo und Turnierform und bewegen sich mit jedem Einsatz.</small></div>'; })()}
    ${why ? `<p class="wb-why">${why}</p>` : `
    <div class="wb-slip"><div class="bet-m-pick" id="bt-pick"></div>
    <label class="field"><span>Einsatz <small>verfügbar: ${avail} ${COIN}</small></span><input type="number" id="bt-stake" min="1" max="${avail}" inputmode="numeric" value="${old ? Math.min(old.stake, avail) : Math.min(10, avail)}"></label>
    <div class="chips bet-quick">${[5, 10, 25, 50].filter(v => v < avail).map(v => `<button type="button" class="chip" data-v="${v}">${v}</button>`).join('')}<button type="button" class="chip" data-v="${avail}">Alles (${avail})</button></div>
    <p class="bet-win">Möglicher Gewinn: <b id="bt-win"></b></p>
    <div class="btn-row"><button class="btn" id="bt-ok">✓ Tipp setzen</button>${old ? '<button class="btn ghost danger" id="bt-del">Tipp zurückziehen</button>' : ''}</div></div>
    <p class="hint">Spielgeld ohne echten Wert. Die Quoten ergeben sich aus den Einsätzen aller Spieler – wo viel drauf liegt, sinkt die Quote. Du bekommst genau die angezeigte Quote – erst danach bewegt sie sich für die Nächsten. Ändern geht, bis das Ergebnis eingetragen ist.</p>`}
    <button class="link-btn2 wb-det" id="wb-det">Spieldetails${isAdmin() ? ' &amp; Ergebnis eintragen' : ''} →</button>`, root => {
    root.querySelector('#wb-det').onclick = () => { closeModal(); openMatch(t.id, mid); };
    const opts = root.querySelectorAll('.wb-opt');
    if (why) { opts.forEach(x => x.disabled = true); return; }
    const inp = root.querySelector('#bt-stake'), win = root.querySelector('#bt-win'), pk = root.querySelector('#bt-pick'), ok = root.querySelector('#bt-ok');
    const upd = () => {
      opts.forEach(x => x.classList.toggle('on', x.dataset.pick === pick));
      const v = Math.max(0, Math.min(avail, parseInt(inp.value, 10) || 0));
      const qq = pick ? o[pick] : 0;
      pk.innerHTML = pick ? `Dein Tipp: <b>${esc(pick === 'draw' ? 'Unentschieden' : dname(S.users[pick]))}</b> · Quote <b>${fmtOdds(qq)}</b>${old && old.pick !== pick ? '<small>(ersetzt deinen bisherigen Tipp)</small>' : ''}` : '<span class="muted">Wähle oben, auf wen du tippst.</span>';
      win.textContent = pick && v ? `${Math.round(v * qq)} ${COIN}` : '–'; ok.disabled = !pick;
    };
    opts.forEach(x => x.onclick = () => { pick = x.dataset.pick; upd(); });
    inp.oninput = upd; upd();
    root.querySelectorAll('.bet-quick .chip').forEach(c => c.onclick = () => { inp.value = c.dataset.v; upd(); });
    ok.onclick = async () => {
      const stake = parseInt(inp.value, 10);
      if (!pick) return;
      if (!(stake >= 1 && stake <= avail)) return toast(`Einsatz zwischen 1 und ${avail} ${COIN}.`, 'err');
      const name = pick === 'draw' ? 'Remis' : dname(S.users[pick]);
      const odds = o[pick];
      if (await run(() => db.saveBet({ tid: t.id, mid, uid: me, pick, stake, odds, at: Date.now() }), `Tipp gesetzt: ${stake} ${COIN} auf ${name} zu ${fmtOdds(odds)}`)) closeModal();
    };
    const del = root.querySelector('#bt-del');
    if (del) del.onclick = async () => { if (await run(() => db.deleteBet(t.id, mid, me), 'Tipp zurückgezogen')) closeModal(); };
  });
}
function openWinBet(t, pick) {
  const me = myUid(), old = me ? myBet(t, WIN) : null, avail = me ? wallet(t, me).bal + (old ? old.stake : 0) : 0;
  const favs = favorites(t), fx = favs.find(x => x.id === pick); if (!fx) return;
  const q = fx.odds, u = S.users[pick], pool = winPool(t);
  const why = !me ? 'Zum Wetten bitte <a href="#/profil">anmelden</a>.' : t.status !== 'running' ? 'Das Turnier ist vorbei.' : avail < 1 ? 'Kein Guthaben mehr – warte auf die Ergebnisse deiner offenen Tipps.' : '';
  showModal(`<div class="m-head"><small>🎲 Wettbüro · ${esc(t.name)}</small><h2>🏆 Turniersieger</h2></div>
    <div class="wb-win"><div class="wb-card">${playerCard(u)}</div><div class="wb-q"><small>Quote</small><b>${fmtOdds(q)}</b>${ffSrc(t).votes?.[pick] ? `<em>🗳️ ${ffSrc(t).votes[pick]} Votes</em>` : ''}</div></div>
    <div class="wb-pool"><small>${pool.n ? `Im Sieger-Pott: <b>${pool.total} ${COIN}</b> aus ${pool.n} ${pool.n === 1 ? 'Tipp' : 'Tipps'} · auf ${esc(dname(u))}: ${fx.stake} ${COIN}` : 'Noch keine Siegertipps – die Quoten starten nach Elo und bewegen sich mit jedem Einsatz.'}</small></div>
    ${why ? `<p class="wb-why">${why}</p>` : `
    ${old && old.pick !== pick ? `<p class="wb-why">Ersetzt deinen Siegertipp auf ${esc(dname(S.users[old.pick]))} (${old.stake} ${COIN}).</p>` : ''}
    <label class="field"><span>Einsatz <small>verfügbar: ${avail} ${COIN}</small></span><input type="number" id="bt-stake" min="1" max="${avail}" inputmode="numeric" value="${old ? Math.min(old.stake, avail) : Math.min(10, avail)}"></label>
    <div class="chips bet-quick">${[5, 10, 25, 50].filter(v => v < avail).map(v => `<button type="button" class="chip" data-v="${v}">${v}</button>`).join('')}<button type="button" class="chip" data-v="${avail}">Alles (${avail})</button></div>
    <p class="bet-win">Möglicher Gewinn: <b id="bt-win"></b></p>
    <div class="btn-row"><button class="btn" id="bt-ok">✓ Auf ${esc(dname(u))} setzen</button>${old ? '<button class="btn ghost danger" id="bt-del">Siegertipp zurückziehen</button>' : ''}</div>
    <p class="hint">Du bekommst genau die angezeigte Quote – erst danach bewegt sie sich für die Nächsten. Ein Siegertipp pro Turnier. Fliegt dein Spieler raus, ist der Einsatz weg; gewinnt er das Turnier, wird ausgezahlt. Die Quoten ergeben sich aus den Einsätzen aller Spieler.</p>`}
    <a class="link-btn2 wb-det" href="#/spieler/${pick}">Spielerprofil →</a>`, root => {
    if (why) return;
    const inp = root.querySelector('#bt-stake'), win = root.querySelector('#bt-win');
    const upd = () => { const v = Math.max(0, Math.min(avail, parseInt(inp.value, 10) || 0)), qq = q; win.textContent = v ? `${Math.round(v * qq)} ${COIN}` : '–'; };
    inp.oninput = upd; upd();
    root.querySelectorAll('.bet-quick .chip').forEach(c => c.onclick = () => { inp.value = c.dataset.v; upd(); });
    root.querySelector('#bt-ok').onclick = async () => {
      const stake = parseInt(inp.value, 10);
      if (!(stake >= 1 && stake <= avail)) return toast(`Einsatz zwischen 1 und ${avail} ${COIN}.`, 'err');
      const odds = q;
      if (await run(() => db.saveBet({ tid: t.id, mid: WIN, uid: me, pick, stake, odds, at: Date.now() }), `Siegertipp: ${stake} ${COIN} auf ${dname(u)} zu ${fmtOdds(odds)}`)) closeModal();
    };
    const del = root.querySelector('#bt-del');
    if (del) del.onclick = async () => { if (await run(() => db.deleteBet(t.id, WIN, me), 'Siegertipp zurückgezogen')) closeModal(); };
  });
}
function openFavEditor(t) {
  const v = ffSrc(t).votes || {}, ps = activeIds().sort((a, b) => (+v[b] || 0) - (+v[a] || 0) || dname(S.users[a]).localeCompare(dname(S.users[b])));
  showModal(`<h2>⭐ Final Four Prediction</h2>
    <label class="switch"><input type="checkbox" id="fv-show"${ffVisible(t) ? ' checked' : ''}><span></span>Final Four auf der Startseite zeigen</label>
    <p class="hint">Trag bei jedem Spieler ein, wie viele Votes er bekommen hat. Die 4 mit den meisten Votes bilden die Final Four (bei Gleichstand entscheidet die Elo). Die Votes gelten immer – mit und ohne Turnier. Läuft ein Turnier, kann man auf die Final Four wetten (nur wer mitspielt); die Quoten ergeben sich aus den Einsätzen.</p>
    <div class="fv-list">${ps.map(id => `<label class="fv-row">${avatar(S.users[id], 'sm')}<span>${esc(dname(S.users[id]))}</span>
      <span class="fv-step"><button type="button" class="chip" data-d="-1" data-for="${id}">−</button><input type="number" min="0" inputmode="numeric" data-fv="${id}" placeholder="0" value="${+v[id] || ''}"><button type="button" class="chip" data-d="1" data-for="${id}">+</button></span></label>`).join('')}</div>
    <div class="fv-prev" id="fv-prev"></div>
    <div class="btn-row"><button class="btn" id="fv-save">Speichern</button><button class="btn ghost" id="fv-reset">↺ Votes leeren</button></div>`, root => {
    const ins = [...root.querySelectorAll('[data-fv]')], prev = root.querySelector('#fv-prev');
    const read = () => Object.fromEntries(ins.map(i => [i.dataset.fv, Math.max(0, parseInt(i.value, 10) || 0)]).filter(([, n]) => n > 0));
    const upd = () => { const ff = finalFour(null, read()); prev.innerHTML = ff.length ? `Final Four: ${ff.map((x, i) => `<b>${i + 1}. ${esc(dname(S.users[x.id]))}</b> (${x.votes})`).join(' · ')}` : 'Noch keine Votes.'; };
    ins.forEach(i => i.oninput = upd);
    root.querySelectorAll('[data-d]').forEach(b => b.onclick = e => { e.preventDefault(); const i = root.querySelector(`[data-fv="${b.dataset.for}"]`); i.value = Math.max(0, (parseInt(i.value, 10) || 0) + +b.dataset.d) || ''; upd(); });
    root.querySelector('#fv-reset').onclick = () => { ins.forEach(i => i.value = ''); upd(); };
    upd();
    root.querySelector('#fv-save').onclick = async () => {
      if (await run(() => db.saveFF({ show: root.querySelector('#fv-show').checked, votes: read() }), 'Final Four gespeichert')) closeModal();
    };
  });
}

// ================================================================ Le Cup – Interviews (Fragen & Antworten)
// Alle Interviews liegen im Sonder-Dokument „_lecup“ im Feld interviews – dafür reichen die bestehenden Firestore-Regeln.
// Ältere Daten (genau ein Interview direkt im Dokument) gelten beim Lesen als erstes Interview und werden beim nächsten Speichern umgestellt.
const LC_OLD = ['title', 'intro', 'showHome', 'goatId', 'updatedAt', 'questions'];
const lcToday = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
function lcAll() {
  const L = S.lecup; if (!L) return [];
  const list = Array.isArray(L.interviews) ? L.interviews
    : (L.questions?.length || L.title) ? [{ id: 'lc1', createdAt: L.updatedAt || 0, date: L.updatedAt ? new Date(L.updatedAt).toISOString().slice(0, 10) : '',
      ...Object.fromEntries(LC_OLD.filter(k => L[k] !== undefined).map(k => [k, L[k]])) }] : [];
  return [...list].sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));
}
const lcById = id => lcAll().find(i => i.id === id) || null;
const lcQs = I => (I?.questions || []).filter(q => (q.q || '').trim());
const lcTitle = I => (I?.title || '').trim() || 'Le Cup';
const lcDate = I => I?.date ? fmtBirth(I.date) : I?.createdAt ? fmtDate(I.createdAt) : '';
// Bezug einer Frage auf eine Frage aus einem anderen Interview: ref = { iid, qid }
const lcFindQ = ref => { const I = ref?.iid && lcById(ref.iid), q = I && lcQs(I).find(x => x.id === ref.qid); return q ? { I, q, n: lcQs(I).indexOf(q) + 1 } : null; };
const lcPrev = (ref, uid) => { const a = (lcFindQ(ref)?.q.answers?.[uid] || '').trim(); return a ? `<span class="lc-prev"><em>Damals</em>${esc(a)}</span>` : ''; };

const lcUsers = () => Object.values(S.users).filter(u => !u.deleted).sort((a, b) => dname(a).localeCompare(dname(b)));
// Bilder: I.img (Einleitung), q.qimg (Frage), q.img[Spieler] (Antwort) – nur die Anordnung, die Bilddaten liegen einzeln in „lecupbilder“
const lcImgs = (q, uid) => liList(q.img?.[uid]);
const lcHas = (q, uid) => !!((q.answers?.[uid] || '').trim() || lcImgs(q, uid).length);
const lcImgItems = I => [...liList(I?.img), ...(I?.questions || []).flatMap(q => [...liList(q.qimg), ...Object.values(q.img || {}).flatMap(liList)])];
const lcAllImgIds = I => [...(I?.cover?.id ? [I.cover] : []), ...liList(I?.slides), ...lcImgItems(I)].map(i => i.id);
const lcAns = (q, u) => ({ u, a: (q.answers?.[u.id] || '').trim(), img: lcImgs(q, u.id) });
const lcAnswers = q => lcUsers().filter(u => lcHas(q, u.id)).map(u => lcAns(q, u));
const lcPlayers = I => new Set(lcQs(I).flatMap(q => lcAnswers(q).map(x => x.u.id))).size;
const lcStats = I => { const n = lcQs(I).length; return `${n} ${n === 1 ? 'Frage' : 'Fragen'} · ${lcPlayers(I)} Spieler`; };
// GOAT-Block: pro Interview fest gespeichert (goatId) – bleibt, auch wenn später jemand anderes GOAT wird
const lcGoatId = I => I?.goatId || championId();
const lcGoatAns = (I, q) => { const id = lcGoatId(I), u = S.users[id]; return u && !u.deleted && lcHas(q, id) ? lcAns(q, u) : null; };
const lcRest = (I, q) => lcAnswers(q).filter(x => x.u.id !== lcGoatId(I));
const lcGoatHTML = (g, prev = '') => `<a class="rank-row lc-row lc-goat${g.img.length ? ' has-img' : ''}" href="#/spieler/${g.u.id}"><span class="goat-ring">${avatar(g.u, 'sm')}</span><span class="lc-who">${esc(dname(g.u))}</span><span class="lc-txt">${liHTML(g.a, g.img)}${prev}</span>
  <span class="goat-band" aria-label="GOAT"><b>GOAT</b></span></a>`;

// --- Startseite: Frage bleibt stehen, Antworten wischen einzeln durch, dann nächste Frage (alle Interviews mit „Startseite“)
function lcTickerData() {
  return lcAll().filter(I => I.showHome !== false).flatMap(I => lcQs(I).map((q, i) => { const g = lcGoatAns(I, q);
    return { I, n: i + 1, q: q.q.trim(), list: [...(g ? [{ ...g, goat: true }] : []), ...lcRest(I, q)] }; })).filter(x => x.list.length);
}
function lcTickerHTML() {
  return `<section class="lc-tick"><a class="lc-tick-in" href="#/lecup" aria-label="Le Cup – Interview öffnen">
    <div class="lc-tick-h"><span class="lc-mic">🎙️</span><b>Le Cup</b><small class="lc-tick-t"></small><i class="lc-dots"></i></div>
    <div class="lc-q-wrap"><div class="lc-q"></div></div>
    <div class="lc-a-wrap"></div></a></section>`;
}
let lcTimer = null;
function startTicker(data) {
  clearTimeout(lcTimer);
  const root = app.querySelector('.lc-tick'); if (!root) return;
  const link = root.querySelector('.lc-tick-in'), title = root.querySelector('.lc-tick-t');
  const qBox = root.querySelector('.lc-q-wrap'), aBox = root.querySelector('.lc-a-wrap'), dots = root.querySelector('.lc-dots');
  let qi = 0, ai = -1;
  const alive = () => document.body.contains(root);
  const swap = (box, cls, html) => {
    const old = box.firstElementChild;
    if (old) { old.classList.add('out'); setTimeout(() => old.remove(), 450); }
    const el = document.createElement('div'); el.className = cls + ' in'; el.innerHTML = html; box.appendChild(el);
  };
  const showQ = () => {
    const cur = data[qi];
    swap(qBox, 'lc-q', `<span>F${cur.n}</span>${esc(cur.q)}`);
    link.href = `#/lecup/${cur.I.id}`; title.textContent = lcTitle(cur.I);
    dots.innerHTML = data.filter(x => x.I === cur.I).map(x => `<em class="${x === cur ? 'on' : ''}"></em>`).join('');
  };
  const step = () => {
    if (!alive()) return;
    ai++;
    if (ai >= data[qi].list.length) { qi = (qi + 1) % data.length; ai = 0; showQ(); }
    const { u, a, goat } = data[qi].list[ai];
    swap(aBox, goat ? 'lc-ans goat' : 'lc-ans', `${goat ? `<span class="goat-ring">${avatar(u, 'sm')}</span>` : avatar(u, 'sm')}<div><b>${esc(dname(u))}</b><p>${esc(a || '📷 Bild')}</p></div>`);
    lcTimer = setTimeout(step, Math.min(9000, Math.max(3200, 2200 + a.length * 45)));
  };
  showQ(); step();
}

// --- Seite „Le Cup“: Übersicht aller Interviews, einzelnes Interview, Editor für Admins / Jean-Remy Cornemuse
const LC = { edit: false, draft: null, open: new Set(), scrolled: null, set: false };
window.addEventListener('hashchange', () => { LC.scrolled = null; });
const lcNewQ = () => ({ id: B.newId(), q: '', answers: {} });
const lcRefTag = I => { const r = lcById(I.refId); return r ? `<span class="lc-tag">↩ Bezug auf „${esc(lcTitle(r))}“</span>` : ''; };
// Übersicht: Reaktionen klein auf der Unterkante, reagieren per langem Drücken
const rxWrap = (key, html) => `<div class="rx-wrap" data-rx="${esc(key)}">${html}${rxBar(key, 'sm', false)}</div>`;
const lcItemHTML = I => rxWrap(I.id, `<a class="lc-item" href="#/lecup/${I.id}"><span class="lc-item-d">${lcDate(I) || '–'}</span><span class="lc-item-m"><b>${esc(lcTitle(I))}</b>
  <small>${lcStats(I)}</small>${lcRefTag(I)}</span><span class="lc-item-go">›</span></a>`);

// --- Le Cup im Instagram-Stil: Profilkopf, Feed oder Raster, Bilder zum Wischen, Likes, Kommentare
// Likes sind Reaktionen mit ❤️ auf das Interview (Schlüssel = Interview-ID), Likes auf Kommentare haben den Schlüssel „c:<Kommentar>“.
const IG = { view: 'feed', more: new Set(), pop: null };
const igSvg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const IGI = {
  heart: igSvg('<path d="M12 20.4 4.3 12.9a4.9 4.9 0 0 1 0-6.9 4.8 4.8 0 0 1 6.9 0l.8.8.8-.8a4.8 4.8 0 0 1 6.9 0 4.9 4.9 0 0 1 0 6.9z"/>'),
  cmt: igSvg('<path d="M20.6 16.6A9 9 0 1 0 16.9 20.5L21.5 21.6z"/>'),
  share: igSvg('<path d="M21.5 2.5 10.3 13.7M21.5 2.5l-7 19-4.2-7.8-7.8-4.2z"/>'),
  smile: igSvg('<path d="M20.5 11a8.5 8.5 0 1 1-7.5-7.5M8.5 14.5s1.2 2 3.5 2 3.5-2 3.5-2M9 9.8v.1M15 9.8v.1M19 2.5v6M16 5.5h6"/>'),
  grid: igSvg('<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17"/>'),
  feed: igSvg('<rect x="4" y="3.5" width="16" height="12" rx="2"/><path d="M4 19.5h16"/>'),
  multi: igSvg('<rect x="7.5" y="7.5" width="13" height="13" rx="2"/><path d="M16.5 3.5h-11a2 2 0 0 0-2 2v11"/>'),
  edit: igSvg('<path d="M4 20h4L19.5 8.5a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
};
const IG_FLAG = '<svg class="lc-flag" viewBox="0 0 3 2" role="img" aria-label="Frankreich"><path fill="#002654" d="M0 0h1v2H0z"/><path fill="#fff" d="M1 0h1v2H1z"/><path fill="#ce1126" d="M2 0h1v2H2z"/></svg>';
const igComments = iid => (S.comments || []).filter(c => c.iid === iid && S.users[c.uid] && !S.users[c.uid].deleted && typeof c.t === 'string').sort((a, b) => (a.at || 0) - (b.at || 0));
const igAgo = at => {
  const s = (Date.now() - at) / 1000, d = Math.floor(s / 86400);
  return s < 60 ? 'gerade eben' : s < 3600 ? `vor ${Math.floor(s / 60)} Min.` : s < 86400 ? `vor ${Math.floor(s / 3600)} Std.` : d < 7 ? `vor ${d} ${d === 1 ? 'Tag' : 'Tagen'}` : fmtDate(at);
};
const igLong = I => { const d = I.date ? new Date(I.date + 'T12:00') : I.createdAt ? new Date(I.createdAt) : null; return d ? d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; };
const igText = t => esc(t).replace(/(^|\s)(@[^\s@]{1,30})/g, '$1<span class="ig-at">$2</span>');
// Post-Bilder: eigens gewählte (I.slides), sonst die Bilder aus dem Interview

// Folien eines Posts: längerer Text (z. B. Statements) wird zu Textfolien – weiß auf Schwarz, zum Wischen –, danach die Bilder
const IG_PAGE = 520;
function igTextSlides(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const out = [], quote = lines[0].length <= 180 && lines.length > 1 ? lines.shift() : null;
  let cur = [], size = 0;
  const flush = () => { if (cur.length) out.push({ kind: 'txt', paras: cur }); cur = []; size = 0; };
  for (const l of lines) {   // Satz für Satz auffüllen, ein Absatz darf auf der nächsten Folie weitergehen
    let p = '';
    for (const t of l.split(/(?<=[.!?…“"»])\s+/)) {
      if (size + p.length + t.length > IG_PAGE && (p || cur.length)) { if (p) cur.push(p); p = ''; flush(); }
      p = p ? p + ' ' + t : t;
    }
    cur.push(p); size += p.length + 45;
  }
  flush();
  return [{ kind: 'cover', quote }, ...out];
}
function igSlides(I) {
  const own = liList(I.slides), imgs = (own.length ? own : lcImgItems(I)).map(x => ({ kind: 'img', id: x.id, r: +x.r || 1 }));
  const cv = I.cover?.id ? [{ kind: 'img', id: I.cover.id, r: +I.cover.r || 1 }] : [];
  const intro = (I.intro || '').trim(), txt = intro.length > 280 || (!imgs.length && !cv.length && intro.length > 140) ? igTextSlides(intro) : [];
  // mit Titelbild: die Zitat-Folie bleibt, eine reine Titel-Folie entfällt
  return [...cv, ...txt.filter(x => !(cv.length && x.kind === 'cover' && !x.quote)), ...imgs].slice(0, 20);
}
const igIsText = I => igSlides(I).some(x => x.kind !== 'img');
function igSlideHTML(I, x, k, n, R) {
  if (x.kind === 'img') return `<div class="ig-slide"><img alt="Bild ${k + 1} von ${n}" draggable="false" data-lisrc="${esc(x.id)}"${Math.abs(x.r - R) > .25 ? ' class="fit"' : ''}></div>`;
  if (x.kind === 'cover') return `<div class="ig-slide ig-ts ig-tc"><div class="ig-ts-in"><span class="ig-ts-k">${esc(lcTitle(I))}</span>${x.quote ? `<b>${esc(x.quote)}</b>` : `<b class="t">${esc(lcTitle(I))}</b>`}<span class="ig-ts-f"><i>🎙️ Le Cup</i>${n > 1 ? '<i>Wischen →</i>' : ''}</span></div></div>`;
  return `<div class="ig-slide ig-ts"><div class="ig-ts-in"><div class="ig-ts-txt">${x.paras.map(p => `<p>${igText(p)}</p>`).join('')}</div><span class="ig-ts-f"><i>🎙️ Le Cup</i></span></div></div>`;
}
function igMedia(I) {
  const sl = igSlides(I), n = sl.length, rx = S.reactions ? ` data-rx="${I.id}"` : '';
  if (!n) return `<div class="ig-media ig-cover" data-dbl="${I.id}"${rx}><div class="ig-cover-in"><span aria-hidden="true">🎙️</span><b>${esc(lcTitle(I))}</b>${lcQs(I).length ? `<small>${lcStats(I)}</small>` : ''}</div></div>`;
  const R = sl.some(x => x.kind !== 'img') ? .8 : Math.max(.8, Math.min(1.91, sl[0].r));   // mit Textfolien immer Hochformat, sonst Format des ersten Bildes
  return `<div class="ig-media" data-dbl="${I.id}" data-car="${I.id}"${rx} style="aspect-ratio:${R};--r:${R}"><div class="ig-track">${sl.map((x, k) => igSlideHTML(I, x, k, n, R)).join('')}</div>
    ${n > 1 ? `<span class="ig-count">1/${n}</span><button type="button" class="ig-nav prev" aria-label="Vorherige Folie" hidden>‹</button><button type="button" class="ig-nav next" aria-label="Nächste Folie">›</button>` : ''}</div>`;
}
function igLikes(key) {
  const list = rxList(key); if (!list.length) return '';
  const me = myUid(), n = {}; for (const x of list) n[x.e] = (n[x.e] || 0) + 1;
  const top = Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 3), first = (list.find(x => x.u.id === me) || list[0]).u, rest = list.length - 1;
  return `<button type="button" class="ig-likes" data-rxwho="${esc(key)}"><span class="ig-le">${top.join('')}</span> <b>${first.id === me ? 'Du' : esc(dname(first))}</b>${rest ? ` und <b>${rest} ${rest === 1 ? 'weitere Person' : 'weitere'}</b>` : ''}</button>`;
}
function igForm(iid) {
  if (!S.comments || !myUid()) return '';
  return `<form class="ig-form" data-cform="${iid}">${avatar(S.users[myUid()], 'xs')}<input name="t" maxlength="500" autocomplete="off" enterkeyhint="send" placeholder="Kommentieren …" aria-label="Kommentar schreiben"><button class="ig-send" disabled>Posten</button></form>`;
}
function igPost(I, full = false) {
  const key = I.id, liked = rxMine(key) === '❤️', cm = igComments(I.id), ed = canEditLeCup(), ref = lcById(I.refId), n = igSlides(I).length, tx = igIsText(I);
  const intro = tx ? '' : (I.intro || '').trim(), open = full || IG.more.has(I.id) || intro.length <= 90;
  const reps = full ? Object.values(S.users).filter(u => !u.deleted && u.lecup) : [];
  return `<article class="ig-post${full ? ' full' : ''}" aria-label="${esc(lcTitle(I))}">
    <header class="ig-head">${igAv('sm')}<div class="ig-who"><b>lecup ${IG_FLAG}</b><small>by ${esc(LC_ROLE)}</small></div>${ed ? `<button type="button" class="ig-ico" data-ledit="${I.id}" aria-label="Interview bearbeiten">${IGI.edit}</button>` : ''}</header>
    ${igMedia(I)}
    ${S.reactions ? `<div class="ig-act">
      <button type="button" class="ig-like${liked ? ' on' : ''}${IG.pop === key ? ' pop' : ''}" data-like="${I.id}" aria-pressed="${liked}" aria-label="Gefällt mir">${IGI.heart}</button>
      ${S.comments ? `<a class="ig-b" href="#/lecup/${I.id}/kommentare" aria-label="Kommentare">${IGI.cmt}</a>` : ''}
      <button type="button" class="ig-b" data-share="${I.id}" aria-label="Teilen">${IGI.share}</button>
      ${n > 1 ? `<span class="ig-dots" aria-hidden="true">${Array.from({ length: n }, (_, k) => `<i${k ? '' : ' class="on"'}></i>`).join('')}</span>` : ''}
      <button type="button" class="ig-b ig-emo" data-rxadd="${I.id}" aria-label="Mit Emoji reagieren">${IGI.smile}</button></div>${igLikes(key)}` : ''}
    <div class="ig-cap${open ? ' open' : ''}"><b class="ig-u">lecup</b> ${full ? `<h1 class="ig-t">${esc(lcTitle(I))}</h1>${!tx && (intro || liList(I.img).length) ? `<div class="lc-rich ig-intro">${liHTML(I.intro, I.img)}</div>` : ''}`
      : `<a class="ig-t" href="#/lecup/${I.id}">${esc(lcTitle(I))}</a>${intro ? ` <span class="ig-intro">${igText(intro)}</span>` : ''}`}</div>
    ${open ? '' : `<button type="button" class="ig-morebtn" data-more="${I.id}">mehr</button>`}
    ${ref ? `<a class="ig-ref" href="#/lecup/${ref.id}">↩ Bezug auf „${esc(lcTitle(ref))}“</a>` : ''}
    ${!full && lcQs(I).length ? `<a class="ig-read" href="#/lecup/${I.id}">Interview lesen · ${lcStats(I)}</a>` : ''}
    ${full && lcQs(I).length ? `<p class="ig-meta">${lcStats(I)}${I.updatedAt ? ` · aktualisiert ${fmtDate(I.updatedAt)}` : ''}</p>` : ''}
    ${reps.length ? `<div class="lc-by">🎙️ ${reps.map(u => `<a href="#/spieler/${u.id}">${avatar(u, 'xs')}${esc(dname(u))}</a>`).join('')}<span>${LC_ROLE}</span></div>` : ''}
    <time class="ig-date"${I.date ? ` datetime="${esc(I.date)}"` : ''}>${igLong(I)}</time>
    ${!full && S.comments && (cm.length || myUid()) ? `<section class="ig-cmbox" aria-label="Kommentare">
      ${cm.length ? `<div class="ig-cmh">${IGI.cmt}<span>${cm.length} ${cm.length === 1 ? 'Kommentar' : 'Kommentare'}</span>${cm.length > 5 ? `<a href="#/lecup/${I.id}/kommentare">Alle ansehen</a>` : ''}</div>
      <div class="ig-cs">${(cm.length > 5 ? cm.slice(-3) : cm).map(c => `<p class="ig-c"><a href="#/spieler/${c.uid}"><b>${esc(dname(S.users[c.uid]))}</b></a> ${igText(c.t)} <small>${igAgo(c.at || 0)}</small></p>`).join('')}</div>` : ''}
      ${igForm(I.id)}</section>` : ''}
  </article>`;
}
function igCommentsHTML(I) {
  if (!S.comments) return '';
  const cm = igComments(I.id), me = myUid(), mod = canEditLeCup();
  return `<section class="ig-cmts" id="lcq-kommentare"><h2>Kommentare${cm.length ? ` <small>${cm.length}</small>` : ''}</h2>
    ${cm.length ? cm.map(c => {
      const u = S.users[c.uid], k = 'c:' + c.id, l = S.reactions ? rxList(k).length : 0, on = rxMine(k) === '❤️';
      return `<div class="ig-cm">${avatar(u, 'sm')}<div class="ig-cm-b"><p><a href="#/spieler/${u.id}"><b>${esc(dname(u))}</b></a> ${igText(c.t)}</p>
        <div class="ig-cm-m"><span>${igAgo(c.at || 0)}</span>${l ? `<span>${l} ${l === 1 ? 'Like' : 'Likes'}</span>` : ''}${me ? `<button type="button" data-reply="${esc(dname(u))}">Antworten</button>` : ''}${me && (c.uid === me || mod) ? `<button type="button" data-cdel="${esc(c.id)}">Löschen</button>` : ''}</div></div>
        ${S.reactions && me ? `<button type="button" class="ig-cl${on ? ' on' : ''}" data-clike="${esc(c.id)}" aria-pressed="${on}" aria-label="Kommentar von ${esc(dname(u))} gefällt mir">${IGI.heart}</button>` : ''}</div>`;
    }).join('') : '<p class="hint">Noch keine Kommentare – schreib den ersten!</p>'}
    ${me ? igForm(I.id) : '<a class="btn ghost block" href="#/profil">Zum Kommentieren anmelden</a>'}</section>`;
}
function igProfile(all, ed) {
  const ids = new Set(all.map(I => I.id));
  const nc = (S.comments || []).filter(c => ids.has(c.iid) && S.users[c.uid]).length;
  let nr = 0; for (const [uid, r] of Object.entries(S.reactions || {})) if (S.users[uid]) for (const [k, e] of Object.entries(r)) if (ids.has(k.split(':')[0]) && rxOk(e)) nr++;
  const stat = (n, a, b) => `<div><b>${n}</b><span>${n === 1 ? a : b}</span></div>`;
  return `<section class="ig-prof"><div class="ig-top">${ed ? `<div class="ig-pbw">${igAv()}<button type="button" class="ig-pb-plus" data-pbmenu aria-label="Profilbild ändern oder Story posten">＋</button></div>` : igAv()}<div class="ig-stats">${stat(all.length, 'Beitrag', 'Beiträge')}${S.comments ? stat(nc, 'Kommentar', 'Kommentare') : ''}${S.reactions ? stat(nr, 'Reaktion', 'Reaktionen') : ''}</div></div>
    <div class="ig-bio"><h1>Le Cup</h1><div class="lc-byline">by <b>${LC_ROLE}</b> ${IG_FLAG}</div><p>Interviews, Stimmen und Geschichten rund um den Goatcup 🎙️🏆</p></div>
    ${ed ? `<div class="ig-btns"><button class="btn sm" id="lc-new">＋ Neuer Beitrag</button></div>` : ''}
    ${all.length ? `<div class="ig-tabs" role="tablist" aria-label="Ansicht">${[['feed', 'Beiträge untereinander'], ['grid', 'Raster']].map(([v, l]) => `<button type="button" role="tab" data-igv="${v}" aria-selected="${IG.view === v}" aria-label="${l}">${IGI[v]}</button>`).join('')}</div>` : ''}</section>`;
}
function igGrid(all) {
  return `<div class="ig-grid">${all.map(I => {     const sl = igSlides(I), f = sl[0];
    return `<a class="ig-cell${f?.kind === 'cover' ? ' txt' : ''}" href="#/lecup/${I.id}" aria-label="${esc(lcTitle(I))}">${f?.kind === 'img' ? `<img alt="" draggable="false" data-lisrc="${esc(f.id)}">` : `<span class="ig-cell-t">${esc(f?.quote || lcTitle(I))}</span>`}${sl.length > 1 ? `<i class="ig-multi">${IGI.multi}</i>` : ''}</a>`; }).join('')}</div>`;
}

// Bilder erst laden, wenn sie in die Nähe kommen
const igIO = globalThis.IntersectionObserver && new IntersectionObserver(l => l.forEach(x => {
  if (!x.isIntersecting) return;
  igIO.unobserve(x.target); liLoad(x.target, db.getLcImg);
  const I = x.target.dataset.dbl && lcById(x.target.dataset.dbl);   // Teilen-Bild schon vorbereiten (Safari erlaubt Teilen nur direkt nach dem Tippen)
  if (I) (globalThis.requestIdleCallback || setTimeout)(() => igShareFile(I));
}), { rootMargin: '600px 0px' });
// Bild zum Teilen: das Titelbild bzw. erste Bild – bei Text-Beiträgen die Zitat-Folie als Grafik (1080 × 1350)
const igShares = new Map();
function igShareFile(I) {
  const f = I && igSlides(I)[0]; if (!f) return Promise.resolve(null);
  const key = `${I.id}|${f.id || f.quote || lcTitle(I)}`;
  if (!igShares.has(key)) igShares.set(key, (async () => {
    const blob = f.kind === 'img' ? await (await fetch(await (liData(f.id) || db.getLcImg(f.id)))).blob() : await igCoverBlob(I, f);
    const type = blob.type || 'image/jpeg', name = (lcTitle(I).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'beitrag');
    return new File([blob], `lecup-${name}.${type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : type.includes('gif') ? 'gif' : 'jpg'}`, { type });
  })().catch(e => { console.warn('Teilen-Bild:', e); igShares.delete(key); return null; }));
  return igShares.get(key);
}
async function igCoverBlob(I, f) {
  const W = 1080, H = 1350, P = 86, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), big = f.quote || lcTitle(I), gold = getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || '#07f468';
  try { await Promise.all(['800 92px "Saira Condensed"', '700 36px "Saira Condensed"'].map(q => document.fonts.load(q))); } catch {}
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  x.fillStyle = gold; x.font = '700 36px "Saira Condensed", sans-serif'; x.textBaseline = 'top';
  x.fillText(lcTitle(I).toUpperCase().split('').join(String.fromCharCode(8202)), P, P);
  let size = f.quote ? 92 : 112, lines;
  const wrap = () => { x.font = `800 ${size}px "Saira Condensed", sans-serif`; const out = []; let cur = '';
    for (const w of big.split(/\s+/)) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > W - 2 * P && cur) { out.push(cur); cur = w; } else cur = t; }
    if (cur) out.push(cur); return out; };
  while ((lines = wrap()).length * size * 1.12 > H - 420 && size > 48) size -= 6;
  x.fillStyle = '#fff'; const lh = size * 1.12, top = (H - lines.length * lh) / 2;
  lines.forEach((l, i) => x.fillText(l, P, top + i * lh));
  x.fillStyle = 'rgba(255,255,255,.55)'; x.font = '600 30px Inter, sans-serif'; x.textBaseline = 'alphabetic';
  x.fillText('🎙️ LE CUP', P, H - P); x.textAlign = 'right'; x.fillText('GOATCUP 2026', W - P, H - P);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Bild konnte nicht erstellt werden')), 'image/jpeg', .9));
}
function igLike(key, on) {
  if (!myUid()) return toast('Zum Liken bitte erst anmelden (unter Profil).', 'err');
  IG.pop = on ? key : null; setTimeout(() => { IG.pop = null; }, 600);
  rxSet(key, on ? '❤️' : null);
}
function igBurst(x, y) {
  const b = document.createElement('span'); b.className = 'ig-burst'; b.innerHTML = IGI.heart;
  b.style.left = x + 'px'; b.style.top = y + 'px'; document.body.appendChild(b); setTimeout(() => b.remove(), 900);
}
// Textfolien: passt ein Abschnitt doch nicht, wird die Schrift dort etwas kleiner
const igFit = root => root.querySelectorAll('.ig-ts-txt').forEach(t => { let f = 4.3; while (t.scrollHeight > t.clientHeight + 1 && f > 3.1) { f -= .2; t.style.fontSize = f + 'cqw'; } });
// Karussell: Zähler, Punkte und Pfeile folgen dem Wischen
function igCar(m) {
  const tr = m?.querySelector('.ig-track'); if (!tr) return; const n = tr.children.length; if (n < 2) return;
  const post = m.closest('.ig-post'), cnt = m.querySelector('.ig-count'), dots = post?.querySelectorAll('.ig-dots i') || [], prev = m.querySelector('.prev'), next = m.querySelector('.next');
  const upd = () => { const i = Math.round(tr.scrollLeft / tr.clientWidth); cnt.textContent = `${i + 1}/${n}`; dots.forEach((d, k) => d.classList.toggle('on', k === i)); prev.hidden = i <= 0; next.hidden = i >= n - 1; };
  tr.addEventListener('scroll', upd, { passive: true }); upd();
  prev.onclick = () => tr.scrollBy({ left: -tr.clientWidth, behavior: 'smooth' });
  next.onclick = () => tr.scrollBy({ left: tr.clientWidth, behavior: 'smooth' });
}
// Große Ansicht eines Posts: alle Folien bildschirmfüllend zum Wischen
function igViewer(I, start = 0) {
  if (!I) return;
  const from = document.activeElement, el = document.createElement('div');
  el.className = 'ig-view'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', lcTitle(I));
  el.innerHTML = `<button type="button" class="ig-view-x" aria-label="Schließen">✕</button>${igMedia(I)}`;
  el.querySelectorAll('[data-rx],[data-dbl]').forEach(e => { e.removeAttribute('data-rx'); e.removeAttribute('data-dbl'); });
  document.body.appendChild(el); document.body.classList.add('noscroll'); pageInert(true);
  const m = el.querySelector('.ig-media'), tr = el.querySelector('.ig-track');
  liLoad(el, db.getLcImg); igCar(m);
  requestAnimationFrame(() => { igFit(el); if (tr) tr.scrollLeft = start * tr.clientWidth; });
  const close = () => { el.remove(); document.body.classList.remove('noscroll'); pageInert(false); removeEventListener('keydown', key, true); removeEventListener('hashchange', close); if (from?.isConnected) from.focus({ preventScroll: true }); };
  const key = e => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (tr && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) tr.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * tr.clientWidth, behavior: 'smooth' });
  };
  addEventListener('keydown', key, true); addEventListener('hashchange', close);
  el.querySelector('.ig-view-x').onclick = close;
  el.addEventListener('click', e => { if (e.target === el) close(); });
  el.querySelector('.ig-view-x').focus();
}
// @-Erwähnung: beim Tippen von @… erscheint eine Spielerauswahl über dem Kommentarfeld
let igMnN = 0;
function igMention(inp) {
  const form = inp.closest('form'), id = `ig-mn-${++igMnN}`;
  let box = null, items = [], sel = 0, start = -1;
  inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-autocomplete', 'list'); inp.setAttribute('aria-expanded', 'false'); inp.setAttribute('aria-controls', id);
  const close = () => { box?.remove(); box = null; items = []; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
  const find = () => { const v = inp.value.slice(0, inp.selectionStart ?? inp.value.length), m = v.match(/(^|\s)@([^\s@]{0,30})$/); return m ? { q: nfNorm(m[2]), at: v.length - m[2].length - 1 } : null; };
  const pick = u => {
    const tag = `@${dname(u).replace(/\s+/g, '')} `, end = inp.selectionStart ?? inp.value.length;
    inp.value = inp.value.slice(0, start) + tag + inp.value.slice(end);
    const p = start + tag.length; close(); inp.focus(); inp.setSelectionRange(p, p); inp.dispatchEvent(new Event('input'));
  };
  const mark = () => box?.querySelectorAll('[role=option]').forEach((b, k) => { b.setAttribute('aria-selected', k === sel); if (k === sel) { inp.setAttribute('aria-activedescendant', b.id); b.scrollIntoView({ block: 'nearest' }); } });
  const update = () => {
    const r = find(); if (!r) return close();
    start = r.at; const me = myUid();
    const hit = u => { const n = nfNorm(dname(u)), un = nfNorm(u.username); return !r.q ? 1 : n.startsWith(r.q) || un.startsWith(r.q) ? 2 : n.includes(r.q) || un.includes(r.q) ? 1 : 0; };
    items = lcUsers().filter(u => u.id !== me).map(u => [u, hit(u)]).filter(x => x[1]).sort((a, b) => b[1] - a[1] || dname(a[0]).localeCompare(dname(b[0]))).slice(0, 6).map(x => x[0]);
    if (!items.length) return close();
    sel = Math.min(sel, items.length - 1);
    if (!box) { box = document.createElement('div'); box.className = 'ig-mn'; box.id = id; box.setAttribute('role', 'listbox'); box.setAttribute('aria-label', 'Spieler erwähnen');
      box.addEventListener('pointerdown', e => e.preventDefault());   // Fokus bleibt im Feld, die Tastatur bleibt offen
      box.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) pick(items[+b.dataset.i]); });
      form.appendChild(box); inp.setAttribute('aria-expanded', 'true'); }
    box.innerHTML = items.map((u, k) => `<button type="button" role="option" id="${id}-${k}" data-i="${k}" tabindex="-1">${avatar(u, 'sm')}<span><b>${esc(dname(u))}</b><small>${u.username ? '@' + esc(u.username) : 'Gastspieler'}</small></span></button>`).join('');
    mark();
  };
  inp.addEventListener('input', () => { sel = 0; update(); });
  inp.addEventListener('click', update);
  inp.addEventListener('keyup', e => { if (!['ArrowDown', 'ArrowUp', 'Enter', 'Escape', 'Tab'].includes(e.key)) update(); });
  inp.addEventListener('compositionend', update);
  inp.addEventListener('keydown', e => {
    if (!box) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; mark(); }
    else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pick(items[sel]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  });
  inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp) close(); }, 120));
}
// Le-Cup-Profilbild lange drücken (nur Admins / Jean-Remy Cornemuse): Menü mit „Profilbild ändern“ und „Story posten“
let PB_LP = false, pbPop = null;
function pbClose() { pbPop?.remove(); pbPop = null; removeEventListener('keydown', pbKey, true); }
const pbKey = e => { if (e.key === 'Escape') { e.stopPropagation(); pbClose(); } };
function pbMenu(anchor) {
  if (!canEditLeCup() || !anchor) return; pbClose();
  const r = anchor.getBoundingClientRect(), el = document.createElement('div');
  el.className = 'pb-menu'; el.setAttribute('role', 'menu'); el.setAttribute('aria-label', 'Le-Cup-Profilbild');
  el.innerHTML = `${S.stories ? '<button type="button" role="menuitem" data-a="story">＋ Story posten</button>' : ''}<button type="button" role="menuitem" data-a="pb">📷 Profilbild ändern</button>${S.stories && stList().length ? '<button type="button" role="menuitem" data-a="view">▶ Story ansehen</button>' : ''}`;
  document.body.appendChild(el); pbPop = el;
  el.style.left = Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, r.left)) + 'px';
  el.style.top = Math.min(innerHeight - el.offsetHeight - 8, r.bottom + 8) + 'px';
  el.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; pbClose(); if (a === 'story') stCreate(); else if (a === 'pb') lcPbEdit(); else stOpen(); };
  addEventListener('keydown', pbKey, true);
  el.querySelector('button')?.focus();
}
document.addEventListener('pointerdown', e => { if (pbPop && !pbPop.contains(e.target)) pbClose(); });
addEventListener('scroll', pbClose, { passive: true }); addEventListener('hashchange', pbClose);
function igMount() {
  lcPbFill(app);
  const pbw = app.querySelector('.ig-pbw');
  if (pbw) {
    let t = 0, x0 = 0, y0 = 0;
    const stop = () => clearTimeout(t);
    pbw.addEventListener('pointerdown', e => { if (e.target.closest('[data-pbmenu]')) return; x0 = e.clientX; y0 = e.clientY; PB_LP = false; t = setTimeout(() => { PB_LP = true; navigator.vibrate?.(12); pbMenu(pbw); }, 450); });
    pbw.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 10) stop(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) pbw.addEventListener(ev, stop);
    pbw.addEventListener('contextmenu', e => e.preventDefault());
  }
  app.querySelectorAll('.ig-media, .ig-cell').forEach(el => igIO ? igIO.observe(el) : liLoad(el, db.getLcImg));
  requestAnimationFrame(() => igFit(app));
  app.querySelectorAll('[data-car]').forEach(igCar);
  // Antippen: im Feed öffnet den Post, auf der Post-Seite die große Ansicht. Doppeltippen = Gefällt mir (nimmt das Like nie zurück, wie bei Instagram)
  app.querySelectorAll('[data-dbl]').forEach(m => {
    let last = 0, lx = 0, ly = 0, down = null, timer = 0;
    m.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    m.addEventListener('pointerup', e => {
      if (e.button || !down || e.target.closest('.ig-nav')) return;
      const t = performance.now(), moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10, held = t - down.t > 400; down = null;
      if (moved || held) { last = 0; return; }
      const near = Math.hypot(e.clientX - lx, e.clientY - ly) < 30;
      if (t - last < 320 && near) {
        clearTimeout(timer); last = 0;
        if (!myUid()) return toast('Zum Liken bitte erst anmelden (unter Profil).', 'err');
        igBurst(e.clientX, e.clientY); if (rxMine(m.dataset.dbl) !== '❤️') igLike(m.dataset.dbl, true);
        return;
      }
      last = t; lx = e.clientX; ly = e.clientY;
      timer = setTimeout(() => {
        if (!m.isConnected) return;
        if (m.closest('.ig-post.full')) { const tr = m.querySelector('.ig-track'); igViewer(lcById(m.dataset.dbl), tr ? Math.round(tr.scrollLeft / tr.clientWidth) : 0); }
        else location.hash = `#/lecup/${m.dataset.dbl}`;
      }, 330);
    });
    m.addEventListener('pointercancel', () => { down = null; });
    m.addEventListener('dblclick', e => e.preventDefault());
  });
  app.querySelectorAll('[data-like]').forEach(b => b.onclick = () => igLike(b.dataset.like, rxMine(b.dataset.like) !== '❤️'));
  app.querySelectorAll('[data-clike]').forEach(b => b.onclick = () => { const k = 'c:' + b.dataset.clike; igLike(k, rxMine(k) !== '❤️'); });
  // Teilen: am Handy geht das Titelbild (bzw. die Zitat-Folie) als Bild mit, dazu Titel und Link
  app.querySelectorAll('[data-share]').forEach(b => {
    b.onpointerdown = () => igShareFile(lcById(b.dataset.share));
    b.onclick = async () => {
      const I = lcById(b.dataset.share), url = `${location.origin}${location.pathname}#/lecup/${b.dataset.share}`, title = `${lcTitle(I)} – Le Cup 🎙️`;
      const file = await igShareFile(I);
      try {
        if (file && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title, text: `${title}\n${url}` });
        if (navigator.share) return await navigator.share({ title, text: title, url });
        await navigator.clipboard.writeText(url); toast('Link kopiert 🔗', 'ok');
      } catch (e) {
        if (e?.name === 'NotAllowedError') toast('Bild ist bereit – bitte nochmal auf Teilen tippen.');
        else if (e?.name !== 'AbortError') toast('Link: ' + url);
      }
    };
  });
  app.querySelectorAll('[data-more]').forEach(b => b.onclick = () => { IG.more.add(b.dataset.more); b.previousElementSibling?.classList.add('open'); b.remove(); });
  app.querySelectorAll('[data-ledit]').forEach(b => b.onclick = () => lcStartEdit(lcById(b.dataset.ledit)));
  app.querySelectorAll('[data-igv]').forEach(b => b.onclick = () => { IG.view = b.dataset.igv; render(); });
  app.querySelectorAll('[data-reply]').forEach(b => b.onclick = () => {
    const inp = app.querySelector('.ig-cmts .ig-form input'); if (!inp) return;
    inp.value = `@${b.dataset.reply.replace(/\s+/g, '')} `; inp.dispatchEvent(new Event('input')); inp.focus();
  });
  app.querySelectorAll('[data-cdel]').forEach(b => b.onclick = async () => { if (confirm('Kommentar löschen?')) await run(() => db.delComment(b.dataset.cdel), 'Kommentar gelöscht'); });
  app.querySelectorAll('[data-cform]').forEach(f => {
    const inp = f.querySelector('input'), send = f.querySelector('button');
    inp.oninput = () => { send.disabled = !inp.value.trim(); };
    igMention(inp);
    f.onsubmit = async e => {
      e.preventDefault(); const t = inp.value.trim().slice(0, 500); if (!t || !myUid()) return;
      send.disabled = true;
      const ok = await run(() => db.addComment({ iid: f.dataset.cform, uid: myUid(), t, at: Date.now() }));
      if (ok) { inp.value = ''; inp.blur(); render(false); } else send.disabled = false;
    };
  });
}

function pageLeCup(arg) {
  if (LC.edit && canEditLeCup()) return lcEditor();
  LC.edit = false;
  if (arg) { const I = lcById(arg); if (I) return lcView(I, location.hash.split('/')[3]); }
  const all = lcAll(), ed = canEditLeCup();
  let h = `<div class="ig-wrap">${igProfile(all, ed)}`;
  if (!all.length) h += empty('<div class="big">🎙️</div>Noch kein Beitrag veröffentlicht.', ed ? '<button class="btn" id="lc-new2">Ersten Beitrag anlegen</button>' : '');
  else h += IG.view === 'grid' ? igGrid(all) : `<div class="ig-feed">${all.map(I => igPost(I)).join('')}</div>`;
  h += '</div>';
  return { html: h, mount() {
    for (const b of ['lc-new', 'lc-new2']) document.getElementById(b)?.addEventListener('click', () => lcStartEdit(null));
    igMount();
  } };
}

function lcView(I, qid) {
  const qs = lcQs(I), all = lcAll(), i = all.indexOf(I), ed = canEditLeCup();
  const newer = all[i - 1], older = all[i + 1];
  const later = all.filter(x => x.id !== I.id && (x.refId === I.id || (x.questions || []).some(q => q.ref?.iid === I.id)));
  let h = `<div class="ig-wrap"><div class="page-head lc-head"><a class="btn sm ghost" href="#/lecup">← Le Cup</a>${ed ? `<div class="lc-head-b">
    <button class="btn sm ghost" id="lc-follow" title="Neues Interview mit denselben Fragen, das sich auf dieses bezieht">↪ Folge-Interview</button>
    <button class="btn sm" id="lc-edit">✏️ Bearbeiten</button></div>` : ''}</div>`;
  h += igPost(I, true);
  if (qs.length) h += `<h2 class="ig-sec">Das Interview</h2>`;
  h += qs.map((q, n) => {
    const g = lcGoatAns(I, q), list = lcRest(I, q), r = lcFindQ(q.ref);
    return `<section class="lc-qcard" id="lcq-${q.id}">
      ${r ? `<a class="lc-qref" href="#/lecup/${r.I.id}/${r.q.id}"><span>↩ Bezug auf F${r.n} aus „${esc(lcTitle(r.I))}“</span><q>${esc(r.q.q)}</q></a>` : ''}
      <h3><span class="lc-num">F${n + 1}</span>${liList(q.qimg).length ? `<span class="lc-rich lc-qtext">${liHTML(q.q, q.qimg)}</span>` : esc(q.q)}</h3>
      ${g ? `<div class="lc-ab goat${S.reactions ? ' rxon' : ''}" data-rx="${I.id}:${q.id}:${g.u.id}">${lcGoatHTML(g, lcPrev(q.ref, g.u.id))}${rxBar(`${I.id}:${q.id}:${g.u.id}`)}</div>` : ''}
      ${list.length ? `<div class="rank lc-rows${S.reactions ? ' rxon' : ''}">${list.map(({ u, a, img }) => `<div class="lc-ab" data-rx="${I.id}:${q.id}:${u.id}"><a class="rank-row lc-row${img.length ? ' has-img' : ''}" href="#/spieler/${u.id}">${avatar(u, 'sm')}<span class="lc-who">${esc(dname(u))}</span><span class="lc-txt">${liHTML(a, img)}${lcPrev(q.ref, u.id)}</span></a>${rxBar(`${I.id}:${q.id}:${u.id}`)}</div>`).join('')}</div>`
        : g ? '' : '<p class="hint">Noch keine Antworten.</p>'}</section>`;
  }).join('');
  h += igCommentsHTML(I);
  if (later.length) h += section('↪ Spätere Interviews mit Bezug hierauf', `<div class="lc-list">${later.map(lcItemHTML).join('')}</div>`);
  if (newer || older) h += `<div class="lc-nav">${older ? `<a class="btn ghost" href="#/lecup/${older.id}">‹ Älteres</a>` : '<span></span>'}${newer ? `<a class="btn ghost" href="#/lecup/${newer.id}">Neueres ›</a>` : ''}</div>`;
  h += '</div>';
  return { html: h, mount() {
    igMount();
    liLoad(app.querySelector('.ig-cap') || app, db.getLcImg); app.querySelectorAll('.lc-qcard').forEach(s => liLoad(s, db.getLcImg));
    app.querySelectorAll('.li').forEach(f => f.onclick = e => { e.preventDefault(); const s = f.querySelector('img').src; if (s) liZoom(s); });
    document.getElementById('lc-edit')?.addEventListener('click', () => lcStartEdit(I));
    document.getElementById('lc-follow')?.addEventListener('click', () => lcStartEdit(I, true));
    if (qid && LC.scrolled !== location.hash) {
      LC.scrolled = location.hash;
      setTimeout(() => { const el = document.getElementById('lcq-' + qid); if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'start' }); el.classList.remove('lc-flash'); void el.offsetWidth; el.classList.add('lc-flash'); }, 80);
    }
  } };
}

// Editor öffnen: I = null → neues Interview, follow → Folge-Interview mit denselben Fragen (jede mit Bezug auf die alte Frage)
function lcStartEdit(I, follow = false) {
  const base = { id: B.newId(), title: '', intro: '', date: lcToday(), showHome: true, refId: '', createdAt: Date.now(), questions: [] };
  const D = !I ? base : follow
    ? { ...base, refId: I.id, questions: lcQs(I).map(q => ({ id: B.newId(), q: q.q, answers: {}, ref: { iid: I.id, qid: q.id } })) }
    : { ...structuredClone(I), date: I.date || lcToday() };
  D.isNew = !I || follow;
  if (!D.questions?.length) D.questions = [lcNewQ()];
  LC.edit = true; LC.draft = D; LC.open = new Set([D.questions[0].id]);
  render(); window.scrollTo(0, 0);
}
const lcStageBtn = key => `<button type="button" class="li-add" data-liadd="${key}">🖼 Bild</button>`;
const lcStageBox = key => `<div class="li-box" data-libox="${key}" hidden></div>`;
const lcShort = (s, n = 60) => { s = (s || '').trim().replace(/\s+/g, ' '); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
function lcEditor() {
  const D = LC.draft, users = lcUsers();
  // andere Interviews: das, auf das sich dieses Interview bezieht, zuerst
  const others = lcAll().filter(x => x.id !== D.id).sort((a, b) => (b.id === D.refId) - (a.id === D.refId));
  const sl = liList(D.slides), cv = D.cover?.id ? D.cover : null;
  let h = `<div class="page-head"><h1>${D.isNew ? 'Neuer Beitrag' : 'Beitrag bearbeiten'}</h1></div>
    <div class="card ig-new">
      <div class="ig-new-prev" id="ig-prev" aria-label="Vorschau des Beitrags"></div>
      <p class="ig-new-tip">Vorschau – so erscheint der Beitrag im Feed. Wischen zum Durchblättern.</p>
      <div class="ig-new-row"><div class="ig-new-h"><b>Titelbild</b><small>Erstes Bild im Beitrag und Vorschaubild im Raster</small></div>
        ${cv ? `<img class="ig-new-cv" alt="Titelbild" data-lisrc="${esc(cv.id)}"><div class="ig-new-cvb"><button type="button" class="btn ghost sm" id="ig-cv-add">Ändern</button><button type="button" class="btn ghost sm" id="ig-cv-del">Entfernen</button></div>`
          : '<button type="button" class="btn ghost sm" id="ig-cv-add">＋ Titelbild wählen</button>'}</div>
      <div class="field"><span>Weitere Bilder <small>(zum Wischen, bis zu 10)</small></span>
        <div class="ig-ed">${sl.map((x, k, a) => `<div class="ig-ed-s"><img alt="Bild ${k + 1}" data-lisrc="${esc(x.id)}"><div>
          <button type="button" data-sl="${k}" data-sa="l"${k ? '' : ' disabled'} aria-label="Bild ${k + 1} nach vorne">‹</button><button type="button" data-sl="${k}" data-sa="x" aria-label="Bild ${k + 1} entfernen">✕</button><button type="button" data-sl="${k}" data-sa="r"${k < a.length - 1 ? '' : ' disabled'} aria-label="Bild ${k + 1} nach hinten">›</button></div></div>`).join('')}
          ${sl.length < 10 ? '<button type="button" class="ig-ed-add" id="ig-sl-add">＋<span>Bilder</span></button>' : ''}</div></div>
      <label class="field"><span>Titel</span><input data-lc="title" value="${esc(D.title || '')}" maxlength="60" placeholder="z. B. Statement 10 oder Interview zum Goatcup #3"></label>
      <div class="field"><span>Text / Bildunterschrift ${lcStageBtn('i')}</span><textarea data-lc="intro" data-li="i" rows="5" aria-label="Text oder Bildunterschrift" placeholder="Schreib eine Bildunterschrift oder ein ganzes Statement …">${esc(D.intro || '')}</textarea>
        <small class="ig-new-hint">Längerer Text wird automatisch zu Folien – weiß auf Schwarz zum Wischen. Eine kurze erste Zeile wird zum großen Zitat.</small>${lcStageBox('i')}</div>
      <label class="field"><span>Datum</span><input type="date" data-lc="date" value="${esc(D.date || '')}"></label>
    </div>
    <details class="card ig-set"${LC.set ? ' open' : ''}><summary>⚙️ Erweiterte Einstellungen</summary>
      <label class="field"><span>↩ Bezug auf einen anderen Beitrag <small>(optional)</small></span><select data-lc="refId">
        <option value="">– kein Bezug –</option>${lcAll().filter(x => x.id !== D.id).map(x => `<option value="${x.id}"${D.refId === x.id ? ' selected' : ''}>${esc(lcTitle(x))}${lcDate(x) ? ` (${lcDate(x)})` : ''}</option>`).join('')}</select></label>
      <label class="switch"><input type="checkbox" data-lc="showHome"${D.showHome !== false ? ' checked' : ''}><span></span>Fragen auf der Startseite durchlaufen lassen</label>
      <label class="field"><span>🐐 GOAT-Block <small>(bleibt fest, auch wenn später jemand anderes GOAT wird)</small></span><select data-lc="goatId">
        <option value="">– keiner –</option>${users.map(u => `<option value="${u.id}"${(D.goatId ?? championId()) === u.id ? ' selected' : ''}>${esc(dname(u))}</option>`).join('')}</select></label>
    </details>
    <h2 class="ig-sec">Fragen &amp; Antworten <small>(optional – für Interviews)</small></h2>`;
  h += D.questions.map((q, i) => {
    const n = users.filter(u => lcHas(q, u.id)).length, rv = q.ref?.iid ? `${q.ref.iid}|${q.ref.qid}` : '';
    return `<div class="card lc-ed" data-qi="${i}">
      <div class="lc-ed-h"><span class="lc-num">F${i + 1}</span>
        <button class="icon-btn sm" data-act="up" ${i ? '' : 'disabled'} aria-label="Nach oben">↑</button>
        <button class="icon-btn sm" data-act="down" ${i < D.questions.length - 1 ? '' : 'disabled'} aria-label="Nach unten">↓</button>
        <button class="icon-btn sm danger" data-act="del" aria-label="Frage löschen">🗑</button></div>
      <div class="field"><span>Frage ${lcStageBtn(`q|${i}`)}</span><textarea data-q="${i}" data-li="q|${i}" rows="2" aria-label="Frage ${i + 1}" placeholder="Was war dein bestes Tor?">${esc(q.q || '')}</textarea>${lcStageBox(`q|${i}`)}</div>
      ${others.length ? `<label class="field lc-ref-ed"><span>↩ Bezug auf eine frühere Frage <small>(optional – zeigt die alten Antworten mit an)</small></span><select data-r="${i}">
        <option value="">– keiner –</option>${others.map(x => lcQs(x).length ? `<optgroup label="${esc(lcTitle(x))}${lcDate(x) ? ` · ${lcDate(x)}` : ''}">${lcQs(x).map((y, k) =>
          `<option value="${x.id}|${y.id}"${rv === `${x.id}|${y.id}` ? ' selected' : ''}>F${k + 1}: ${esc(lcShort(y.q))}</option>`).join('')}</optgroup>` : '').join('')}</select></label>` : ''}
      <details class="lc-answers" data-id="${q.id}"${LC.open.has(q.id) ? ' open' : ''}><summary>Antworten der Spieler <b class="lc-cnt">${n}/${users.length}</b></summary>
        ${users.map(u => `<div class="lc-ans-ed">${avatar(u, 'sm')}<span>${esc(dname(u))}</span>${lcStageBtn(`a|${i}|${u.id}`)}<textarea data-a="${i}" data-u="${u.id}" data-li="a|${i}|${u.id}" rows="2" aria-label="Antwort von ${esc(dname(u))}" placeholder="Antwort von ${esc(dname(u))} …">${esc(q.answers?.[u.id] || '')}</textarea>${lcStageBox(`a|${i}|${u.id}`)}${lcPrev(q.ref, u.id)}</div>`).join('')}
      </details></div>`;
  }).join('');
  h += `<button class="btn ghost block" id="lc-add">＋ Frage hinzufügen</button>
    ${D.isNew ? '' : '<button class="btn danger block" id="lc-del">🗑 Interview löschen</button>'}
    <div class="lc-bar"><button class="btn ghost" id="lc-cancel">Abbrechen</button><button class="btn" id="lc-save">${D.isNew ? 'Teilen' : '💾 Speichern'}</button></div>`;
  return { html: h, mount() {
    app.querySelectorAll('[data-lc]').forEach(el => el.oninput = el.onchange = () => { D[el.dataset.lc] = el.type === 'checkbox' ? el.checked : el.value; });
    app.querySelectorAll('[data-q]').forEach(el => el.oninput = () => { D.questions[+el.dataset.q].q = el.value; });
    app.querySelectorAll('[data-r]').forEach(el => el.onchange = () => {
      const q = D.questions[+el.dataset.r], [iid, qid] = el.value.split('|');
      q.ref = el.value ? { iid, qid } : null;
      const r = lcFindQ(q.ref);
      if (r && !(q.q || '').trim()) q.q = r.q.q;   // leere Frage: Text der alten Frage übernehmen
      if (r) LC.open.add(q.id);
      render();
    });
    app.querySelectorAll('[data-a]').forEach(el => el.oninput = () => {
      const q = D.questions[+el.dataset.a]; (q.answers ||= {})[el.dataset.u] = el.value;
      count(+el.dataset.a);
    });
    // --- Bilder: je Textfeld eine Liste, darunter die Vorschau zum Anordnen
    const listOf = key => { const [k, i, u] = key.split('|'), Q = D.questions[+i];
      return k === 'i' ? (D.img = liList(D.img)) : k === 'q' ? (Q.qimg = liList(Q.qimg)) : ((Q.img ||= {})[u] = liList(Q.img[u])); };
    const peek = key => { const [k, i, u] = key.split('|'); return k === 'i' ? D.img : k === 'q' ? D.questions[+i].qimg : D.questions[+i].img?.[u]; };
    const taOf = key => app.querySelector(`textarea[data-li="${key}"]`);
    const count = i => { const b = app.querySelector(`.lc-ed[data-qi="${i}"] .lc-cnt`); if (b) b.textContent = `${users.filter(u => lcHas(D.questions[i], u.id)).length}/${users.length}`; };
    const stage = key => { const ta = taOf(key); liStage(app.querySelector(`[data-libox="${key}"]`), { key: D.id + key, text: () => ta.value, list: listOf(key), get: db.getLcImg,
      change: () => { if (key[0] === 'a') count(+key.split('|')[1]); } }); };
    const addFiles = async (key, files) => {
      const ta = taOf(key), txt = ta.value; let p = ta._caret ?? txt.length;
      while (p > 0 && p < txt.length && !/\s/.test(txt[p - 1])) p++;   // nicht mitten ins Wort
      for (const file of files) {
        try {
          const { src, r } = await liPrepare(file), id = B.newId(), w = r < .8 ? 45 : 60; liPut(id, src);
          listOf(key).push({ id, p: Math.min(p, taOf(key)?.value.length ?? p), m: 'b', x: (100 - w) / 2, w, r });
        } catch (e) { toast(errMsg(e), 'err'); }
      }
      if (LC.draft === D && taOf(key)) { stage(key); if (key[0] === 'a') count(+key.split('|')[1]); }
    };
    app.querySelectorAll('textarea[data-li]').forEach(ta => {
      const key = ta.dataset.li; let old = ta.value;
      const pos = () => { ta._caret = ta.selectionStart; };
      for (const ev of ['keyup', 'click', 'blur']) ta.addEventListener(ev, pos);
      ta.addEventListener('input', () => { pos(); if (peek(key)?.length) { liShift(peek(key), old, ta.value); stage(key); } old = ta.value; });
      ta.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].filter(x => x.type.startsWith('image/')); if (f.length) { e.preventDefault(); pos(); addFiles(key, f); } });
      if (liList(peek(key)).length) stage(key);
    });
    // Vorschau, Titelbild und weitere Bilder
    const prev = () => {
      const box = document.getElementById('ig-prev'); if (!box) return;
      box.innerHTML = igMedia({ ...D, id: 'vorschau', title: D.title, intro: D.intro });
      box.querySelectorAll('[data-rx],[data-dbl]').forEach(e => { e.removeAttribute('data-rx'); e.removeAttribute('data-dbl'); });
      liLoad(box, db.getLcImg); igCar(box.querySelector('[data-car]'));
      requestAnimationFrame(() => igFit(box));
    };
    prev();
    let prevT = 0;
    for (const k of ['title', 'intro']) app.querySelector(`[data-lc="${k}"]`)?.addEventListener('input', () => { clearTimeout(prevT); prevT = setTimeout(prev, 250); });
    app.querySelector('.ig-set')?.addEventListener('toggle', e => { LC.set = e.target.open; });
    liLoad(app.querySelector('.ig-new'), db.getLcImg);
    const pick = (multi, take) => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = multi; inp.hidden = true; document.body.appendChild(inp);
      inp.addEventListener('cancel', () => inp.remove());
      inp.onchange = async () => { const files = [...inp.files]; inp.remove(); await take(files); if (LC.draft === D) render(false); };
      inp.click();
    };
    document.getElementById('ig-cv-add')?.addEventListener('click', () => pick(false, async ([f]) => {
      if (!f) return; try { const { src, r } = await liPrepare(f), id = B.newId(); liPut(id, src); D.cover = { id, r }; } catch (e) { toast(errMsg(e), 'err'); }
    }));
    document.getElementById('ig-cv-del')?.addEventListener('click', () => { delete D.cover; render(false); });
    app.querySelectorAll('[data-sl]').forEach(b => b.onclick = () => {
      const L = D.slides = liList(D.slides), k = +b.dataset.sl, a = b.dataset.sa;
      if (a === 'x') L.splice(k, 1); else { const j = a === 'l' ? k - 1 : k + 1; [L[k], L[j]] = [L[j], L[k]]; }
      render(false);
    });
    document.getElementById('ig-sl-add')?.addEventListener('click', () => pick(true, async files => {
      for (const f of files) {
        if (liList(D.slides).length >= 10) { toast('Höchstens 10 Bilder pro Beitrag.', 'err'); break; }
        try { const { src, r } = await liPrepare(f), id = B.newId(); liPut(id, src); (D.slides = liList(D.slides)).push({ id, r }); } catch (e) { toast(errMsg(e), 'err'); }
      }
    }));
    app.querySelectorAll('[data-liadd]').forEach(b => b.onclick = () => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.hidden = true;
      document.body.appendChild(inp); inp.onchange = () => { addFiles(b.dataset.liadd, [...inp.files]); inp.remove(); }; inp.addEventListener('cancel', () => inp.remove()); inp.click();
    });
    app.querySelectorAll('.lc-answers').forEach(d => d.ontoggle = () => { d.open ? LC.open.add(d.dataset.id) : LC.open.delete(d.dataset.id); });
    app.querySelectorAll('.lc-ed [data-act]').forEach(b => b.onclick = () => {
      const i = +b.closest('.lc-ed').dataset.qi, Q = D.questions;
      if (b.dataset.act === 'del') { if ((Q[i].q || Object.values(Q[i].answers || {}).some(Boolean)) && !confirm(`Frage ${i + 1} mit allen Antworten löschen?`)) return; Q.splice(i, 1); }
      else { const j = b.dataset.act === 'up' ? i - 1 : i + 1; [Q[i], Q[j]] = [Q[j], Q[i]]; }
      render();
    });
    document.getElementById('lc-add').onclick = () => { const q = lcNewQ(); D.questions.push(q); LC.open.add(q.id); render();
      setTimeout(() => app.querySelector(`.lc-ed[data-qi="${D.questions.length - 1}"] textarea`)?.focus(), 50); };
    const leave = hash => { LC.edit = false; LC.draft = null; if (location.hash !== hash) location.hash = hash; else render(); window.scrollTo(0, 0); };
    document.getElementById('lc-cancel').onclick = () => { if (!confirm('Änderungen verwerfen?')) return; leave(D.isNew ? '#/lecup' : `#/lecup/${D.id}`); };
    // Gespeichert wird immer die aktuelle Liste aus der Datenbank – so gehen parallel bearbeitete andere Interviews nicht verloren
    const store = list => db.saveLeCup({ v: 2, interviews: list });
    // Nicht mehr benutzte Bilddaten aufräumen (scheitert das, bleibt nur ein ungenutztes Bild liegen)
    const dropImgs = ids => { for (const id of ids) db.delLcImg(id).catch(e => console.warn('Bild nicht gelöscht:', e.code || e)); };
    document.getElementById('lc-del')?.addEventListener('click', async () => {
      if (!confirm(`Interview „${lcTitle(D)}“ mit allen Fragen und Antworten löschen?`)) return;
      const ids = lcAllImgIds(lcById(D.id));
      if (await run(() => store(lcAll().filter(x => x.id !== D.id)), 'Interview gelöscht')) { dropImgs(ids); leave('#/lecup'); }
    });
    document.getElementById('lc-save').onclick = async ev => {
      const btn = ev.currentTarget, intro = liClean(D.intro, D.img);
      const clean = { id: D.id, title: (D.title || '').trim(), intro: intro.text, ...(intro.imgs.length ? { img: intro.imgs } : {}),
        ...(D.cover?.id ? { cover: { id: D.cover.id, r: +(+D.cover.r || 1).toFixed(4) } } : {}),
        ...(liList(D.slides).length ? { slides: liList(D.slides).slice(0, 10).map(s => ({ id: s.id, r: +(+s.r || 1).toFixed(4) })) } : {}), date: D.date || lcToday(), showHome: D.showHome !== false,
        refId: D.refId || '', createdAt: D.createdAt || Date.now(), updatedAt: Date.now(), goatId: D.goatId ?? championId() ?? '',
        questions: D.questions.filter(q => (q.q || '').trim()).map(q => {
          const t = liClean(q.q, q.qimg), an = [...new Set([...Object.keys(q.answers || {}), ...Object.keys(q.img || {})])].map(k => [k, liClean(q.answers?.[k], q.img?.[k])]);
          const img = an.filter(([, v]) => v.imgs.length).map(([k, v]) => [k, v.imgs]);
          return { id: q.id, q: t.text, ...(t.imgs.length ? { qimg: t.imgs } : {}), ...(q.ref?.iid ? { ref: { iid: q.ref.iid, qid: q.ref.qid } } : {}),
            answers: Object.fromEntries(an.filter(([, v]) => v.text).map(([k, v]) => [k, v.text])), ...(img.length ? { img: Object.fromEntries(img) } : {}) };
        }) };
      if (!clean.title && !clean.questions.length) return toast('Bitte einen Titel oder mindestens eine Frage eintragen.', 'err');
      if (D.questions.some(q => !(q.q || '').trim() && lcAllImgIds({ questions: [q] }).length)) return toast('Bei einer Frage mit Bild fehlt noch der Fragetext.', 'err');
      // erst die neuen Bilder hochladen, dann das Interview speichern, zuletzt entfernte Bilder löschen
      const before = new Set(lcAllImgIds(lcById(D.id))), now = new Set(lcAllImgIds(clean)), fresh = [...now].filter(id => !before.has(id));
      btn.disabled = true; if (fresh.length) btn.textContent = '⏳ Bilder laden hoch …';
      const ok = await run(async () => {
        for (const id of fresh) await db.saveLcImg(id, clean.id, await liData(id));
        await store([...lcAll().filter(x => x.id !== clean.id), clean]);
      }, 'Le Cup gespeichert 🎙️');
      btn.disabled = false; btn.textContent = D.isNew ? 'Teilen' : '💾 Speichern';
      if (ok) { dropImgs([...before].filter(id => !now.has(id))); leave(`#/lecup/${clean.id}`); }
    };
  } };
}

// ---------------------------------------------------------------- Emoji-Reaktionen (wie in Instagram-Nachrichten)
// Schlüssel: „<Interview>“ für das ganze Interview, „<Interview>:<Frage>:<Spieler>“ für eine Antwort. Pro Person ein Emoji je Schlüssel.
const RX_QUICK = ['❤️', '😂', '😮', '😢', '😡', '🔥', '🐐'];
// Gültig ist jedes einzelne Emoji (auch Hauttöne, Flaggen, Kombinationen) – alles andere aus der Datenbank wird ignoriert
const RX_RE = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3)(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic}|[\u{E0020}-\u{E007F}])*$/u;
const rxOk = e => typeof e === 'string' && e.length <= 40 && RX_RE.test(e);
const rxSplit = t => globalThis.Intl?.Segmenter ? [...new Intl.Segmenter().segment(t)].map(x => x.segment) : [t.trim()];
let rxPop = null, rxHold = null, rxSkipClick = false;
const rxList = key => Object.entries(S.reactions || {}).filter(([uid, r]) => S.users[uid] && rxOk(r[key])).map(([uid, r]) => ({ u: S.users[uid], e: r[key] }));
const rxMine = key => S.reactions?.[myUid()]?.[key] || null;
function rxBar(key, cls = '', add = true) {
  if (!S.reactions) return '';
  const list = rxList(key), n = {};
  for (const x of list) n[x.e] = (n[x.e] || 0) + 1;
  const top = Object.keys(n).sort((a, b) => n[b] - n[a]), shown = top.slice(0, 6);
  const pill = !list.length ? '' : `<button type="button" class="rx-pill${rxMine(key) ? ' mine' : ''}${rxBar.fresh === key ? ' pop' : ''}" data-rxwho="${esc(key)}" aria-label="${list.length} ${list.length === 1 ? 'Reaktion' : 'Reaktionen'} ansehen">${shown.map(e => `<span>${e}${n[e] > 1 ? `<b>${n[e]}</b>` : ''}</span>`).join('')}${top.length > shown.length ? `<b>+${top.length - shown.length}</b>` : ''}</button>`;
  return `<div class="rx ${cls}${list.length ? ' has' : ''}">${pill}${!add ? '' : `<button type="button" class="rx-add" data-rxadd="${esc(key)}" aria-label="Mit Emoji reagieren"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 11a8.5 8.5 0 1 1-7.5-7.5M8.5 14.5s1.2 2 3.5 2 3.5-2 3.5-2M9 9.8v.1M15 9.8v.1M19 2.5v6M16 5.5h6"/></svg></button>`}</div>`;
}
function rxClose() { rxPop?.remove(); rxPop = null; }
function rxOpen(key, anchor) {
  rxClose(); closeModal();
  if (!myUid()) return toast('Zum Reagieren bitte erst anmelden (unter Profil).', 'err');
  const mine = rxMine(key), r = anchor.getBoundingClientRect();
  const btn = e => `<button type="button" data-e="${e}" class="${e === mine ? 'on' : ''}" aria-pressed="${e === mine}">${e}</button>`;
  const el = document.createElement('div');
  el.className = 'rx-pop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Emoji auswählen');
  el.innerHTML = `<div class="rx-quick">${RX_QUICK.map(btn).join('')}<button type="button" class="rx-plus" aria-label="Mehr Emojis">＋</button></div>`;
  document.body.appendChild(el); rxPop = el;
  const place = () => {
    const w = el.offsetWidth, h = el.offsetHeight, top = r.top - h - 8;
    el.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    el.style.top = Math.max(8, Math.min(innerHeight - h - 8, top >= 64 ? top : r.bottom + 8)) + 'px';
  };
  place();
  el.onclick = ev => {
    if (ev.target.closest('.rx-plus')) { rxClose(); return rxAll(key); }
    const b = ev.target.closest('[data-e]'); if (b) { rxClose(); rxSet(key, b.dataset.e === mine ? null : b.dataset.e); }
  };
}
// Volle Auswahl: alle Emojis nach Kategorien; über das Feld geht auch die Emoji-Tastatur des Handys (z. B. für Hauttöne)
async function rxAll(key) {
  let cats, searchEmojis;
  try { [{ EMOJIS: cats }, { searchEmojis }] = await Promise.all([import('./emojis.js?v=2'), import('./emoji-suche.js?v=2')]); } catch { return toast('Emojis konnten nicht geladen werden.', 'err'); }
  const mine = rxMine(key), pick = e => { closeModal(); rxSet(key, e === mine ? null : e); };
  showModal(`<div class="rx-all"><input class="rx-kb" type="text" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="🔍 Emoji suchen, z. B. Pokal" aria-label="Emoji suchen">
    <div class="rx-scroll">${cats.map((c, i) => `<section data-c="${i}" style="--n:${c.list.length}"><h3>${esc(c.name)}</h3><div class="rx-grid">${c.list.map(e => `<button type="button" data-e="${e}"${e === mine ? ' class="on"' : ''}>${e}</button>`).join('')}</div></section>`).join('')}</div>
    <div class="rx-found" hidden></div>
    <div class="rx-tabs">${cats.map((c, i) => `<button type="button" data-t="${i}" aria-label="${esc(c.name)}">${c.icon}</button>`).join('')}</div></div>`, root => {
    const box = root.querySelector('.rx-scroll'), secs = [...box.children], tabs = [...root.querySelectorAll('[data-t]')];
    const mark = () => { let k = 0; secs.forEach((x, i) => { if (x.offsetTop - box.offsetTop <= box.scrollTop + 20) k = i; }); tabs.forEach((t, i) => t.classList.toggle('on', i === k)); };
    box.onscroll = mark; mark();
    tabs.forEach((t, i) => { t.onclick = () => { const go = n => { box.scrollTop += secs[i].getBoundingClientRect().top - box.getBoundingClientRect().top; if (n) requestAnimationFrame(() => go(n - 1)); }; go(3); }; });
    box.onclick = ev => { const b = ev.target.closest('[data-e]'); if (b) pick(b.dataset.e); };
    // Suche: Text filtert die Liste, ein Emoji von der Handy-Tastatur wird direkt übernommen
    const kb = root.querySelector('.rx-kb'), found = root.querySelector('.rx-found'), strip = root.querySelector('.rx-tabs');
    found.onclick = box.onclick;
    kb.oninput = () => {
      const t = kb.value.trim(), e = t && rxSplit(t).find(x => rxOk(x));
      if (e) { kb.blur(); return pick(e); }
      box.hidden = strip.hidden = !!t; found.hidden = !t;
      if (!t) return;
      const hits = searchEmojis(cats, t);
      found.innerHTML = hits.length ? `<div class="rx-grid">${hits.map(x => `<button type="button" data-e="${x}"${x === mine ? ' class="on"' : ''}>${x}</button>`).join('')}</div>` : `<p class="hint">Kein Emoji zu „${esc(t)}“ gefunden.</p>`;
      found.scrollTop = 0;
    };
    // Handy-Tastatur offen: Auswahl in den sichtbaren Bereich darüber legen
    const vv = window.visualViewport, card = root.querySelector('.modal-card'), wrap = root.querySelector('.rx-all');
    const fit = () => {
      if (!document.body.contains(wrap)) { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); return; }
      const hid = Math.max(0, innerHeight - vv.height - vv.offsetTop), open = innerWidth < 640 && innerHeight - vv.height > 120;
      card.style.bottom = open ? hid + 'px' : ''; wrap.style.height = open ? Math.max(170, vv.height - 70) + 'px' : '';
    };
    if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
  });
}
async function rxSet(key, emoji) {
  rxBar.fresh = emoji ? key : null;
  setTimeout(() => { rxBar.fresh = null; }, 600);
  await run(() => db.setReaction(myUid(), key, emoji));
}
function rxWho(key) {
  const me = myUid(), list = rxList(key).sort((a, b) => (b.u.id === me) - (a.u.id === me) || dname(a.u).localeCompare(dname(b.u)));
  showModal(`<h2>Reaktionen</h2><div class="rank">${list.map(({ u, e }) => u.id === me
    ? `<button type="button" class="rank-row rx-me">${avatar(u, 'sm')}<span class="nm">${esc(dname(u))}<small>Antippen zum Entfernen</small></span><span class="rx-e">${e}</span></button>`
    : `<a class="rank-row" href="#/spieler/${u.id}">${avatar(u, 'sm')}<span class="nm">${esc(dname(u))}</span><span class="rx-e">${e}</span></a>`).join('')}</div>`,
  root => { const b = root.querySelector('.rx-me'); if (b) b.onclick = () => { closeModal(); rxSet(key, null); }; });
}
// Antippen des Smileys oder langes Drücken auf die Antwort öffnet die Auswahl
document.addEventListener('pointerdown', e => {
  rxSkipClick = false;
  if (rxPop && !rxPop.contains(e.target)) { rxClose(); }
  clearTimeout(rxHold?.t); rxHold = null;
  const box = e.target.closest('[data-rx]');
  if (!box || !S.reactions || e.button || e.target.closest('.rx')) return;
  rxHold = { x: e.clientX, y: e.clientY, t: setTimeout(() => { rxHold = null; rxSkipClick = true; navigator.vibrate?.(12); rxOpen(box.dataset.rx, box); }, 450) };
});
const rxCancel = () => { clearTimeout(rxHold?.t); rxHold = null; };
document.addEventListener('pointermove', e => { if (rxHold && Math.hypot(e.clientX - rxHold.x, e.clientY - rxHold.y) > 10) rxCancel(); });
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, rxCancel);
document.addEventListener('contextmenu', e => { if (S.reactions && e.pointerType !== 'mouse' && e.target.closest('[data-rx]')) e.preventDefault(); });
document.addEventListener('dragstart', e => { if (e.target.closest?.('[data-rx]')) rxCancel(); });
document.addEventListener('click', e => {
  if (rxSkipClick) { rxSkipClick = false; if (!rxPop?.contains(e.target)) { e.preventDefault(); e.stopPropagation(); return; } }
  const add = e.target.closest('[data-rxadd]'), who = e.target.closest('[data-rxwho]');
  if (add) rxOpen(add.dataset.rxadd, add); else if (who) rxWho(who.dataset.rxwho);
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') rxClose(); });
window.addEventListener('scroll', rxClose, { passive: true });
window.addEventListener('hashchange', rxClose);

// ---------------------------------------------------------------- Hall of Fame
function hallOfFameHTML() {
  const all = Object.values(S.users).filter(u => !u.deleted).map(u => ({ u, s: statOf(u.id) }));
  const best = (key, tie) => {
    const max = Math.max(0, ...all.map(x => x.s[key]));
    if (!max) return { max, list: [] };
    return { max, list: all.filter(x => x.s[key] === max).sort(tie) };
  };
  const fame = best('titles', (a, b) => b.s.second - a.s.second || b.s.won - a.s.won);
  const shame = best('lost', (a, b) => b.s.played - a.s.played);
  const box = (cls, icon, title, d, unit, sub, emptyTxt) => {
    const [first, ...rest] = d.list;
    return `<div class="hof ${cls}"><div class="hof-t"><span>${icon}</span>${title}</div>${first ? `
      <div class="hof-card">${playerCard(first.u)}</div>
      ${rest.length ? `<div class="hof-also">gleichauf: ${rest.map(x => `<a href="#/spieler/${x.u.id}">${esc(dname(x.u))}</a>`).join(', ')}</div>` : ''}
      <div class="hof-n"><b>${d.max}</b><span>${unit}</span></div><small>${sub(first.s)}</small>`
      : `<div class="hof-empty">${emptyTxt}</div>`}</div>`;
  };
  return `<div class="hof-grid">
    ${box('fame', '🏆', 'Rekord-Champion', fame, fame.max === 1 ? 'Turniersieg' : 'Turniersiege', s => `${s.second}× Zweiter · ${s.third}× Dritter`, 'Noch kein Turnier entschieden')}
    ${box('shame', '💀', 'Meiste Niederlagen', shame, shame.max === 1 ? 'Niederlage' : 'Niederlagen', s => `in ${s.played} Spielen · ${s.won} Siege`, 'Noch keiner hat verloren')}
  </div>`;
}

// Cup-Sieger zuerst (nach Elo), dann alle anderen (nach Elo) – wie auf der Spieler-Seite
function eloRanking() {
  const all = Object.values(S.users).filter(u => !u.deleted).map(u => ({ u, s: statOf(u.id), e: eloOf(u.id) }));
  return all.sort((a, b) => (b.s.titles > 0) - (a.s.titles > 0) || b.e.raw - a.e.raw || b.s.titles - a.s.titles || dname(a.u).localeCompare(dname(b.u)));
}
function rankTable(rows) {
  return `<div class="rank">${rows.map((x, i) => {
    const c = cardInfo(x.u.id), T = CARD_TYPES[c.tier];
    return `<a class="rank-row rk fut-${c.tier}" href="#/spieler/${x.u.id}">
    <span class="pos">${i + 1}</span>${avatar(x.u, 'sm')}<span class="nm">${esc(dname(x.u))}<small>${T.emoji} ${T.name}</small></span>
    <span class="r-stats"><span title="Turniersiege">🏆${x.s.titles}</span><span class="wl" title="Siege-Niederlagen">${x.s.won}-${x.s.lost}</span></span>
    <span class="rk-wrap" title="Elo${c.capped ? ' – Maximum ohne Cup-Sieg' : ''}"><span class="rk-elo${c.ovr >= 100 ? ' x3' : ''}"><b>${c.ovr}</b><i>${c.capped ? '🔒' : 'ELO'}</i></span></span></a>`; }).join('')}</div>`;
}

function pageTurniere() {
  const ts = sortedT(), running = ts.filter(t => t.status === 'running'), past = ts.filter(t => t.status !== 'running');
  let h = `<div class="page-head"><h1>Turniere</h1></div>`;
  if (isAdmin()) h += `<a class="btn block big-btn new-btn" href="#/neu">＋ Neues Turnier</a>`;
  if (running.length) h += section('<span class="dot"></span>Läuft gerade', `<div class="tgrid">${running.map(tournamentCard).join('')}</div>`);
  h += section('Vergangene Turniere', past.length ? `<div class="tgrid">${past.map(tournamentCard).join('')}</div>` : empty('Noch keine abgeschlossenen Turniere.'));
  return h;
}

function pageTurnier(id) {
  const t = S.tournaments.find(x => x.id === id);
  if (!t) return empty('Turnier nicht gefunden.', '<a class="btn" href="#/turniere">Zur Übersicht</a>');
  const pl = Object.entries(t.placements || {}).sort((a, b) => a[1] - b[1]);
  let h = `<div class="page-head"><div><h1>${esc(t.name)}${isAdmin() && t.format !== 'single' ? '<button class="t-ren" id="t-ren" aria-label="Turnier umbenennen" title="Umbenennen">✏️</button>' : ''}</h1><div class="sub">${fmtDate(t.createdAt)} · ${t.players.length} Spieler · ${fmtName(t)} · <span class="pill ${t.status}">${t.status === 'finished' ? 'Beendet' : 'Läuft'}</span></div></div></div>`;
  if (t.format !== 'manual') h += `<p class="hint">Tippe auf ein Spiel für Infos${isAdmin() ? ' oder um das Ergebnis einzutragen' : ''}.</p>`;
  if (t.format === 'manual') h += `<p class="hint">📜 Nachgetragenes Turnier – nur die Platzierungen sind erfasst.</p>` + podiumHTML(t);
  if (t.format === 'league') h += section('Liga', groupsHTML(t));
  if (t.format === 'groups') h += section(t.groups.length === 1 ? 'Liga' : 'Gruppenphase', groupsHTML(t), canDraw(t) ? '<button class="link link-btn2" id="t-draw">🎬 Auslosung ansehen</button>' : '');
  if (t.format === 'single') h += `<div class="list">${t.r1.map(m => matchRow({ t, m }, true)).join('')}</div>`;
  if (t.format === 'll') h += section('Runde 1', llHTML(t), canDraw(t) ? '<button class="link link-btn2" id="t-draw">🎬 Auslosung ansehen</button>' : '');
  if (!['manual', 'league', 'single'].includes(t.format)) h += section(t.format === 'ko' ? 'Turnierbaum' : 'K.-o.-Phase', bracketHTML(t), t.format === 'ko' ? canDraw(t) ? '<button class="link link-btn2" id="t-draw">🎬 Auslosung ansehen</button>' : '' : '');
  if (pl.length && t.status === 'finished') {
    const it = ([uid, p], cls = '') => { const u = userById(uid);
      return `<div class="plc-it p${p} ${cls}"><span class="plc-pos">${medal(p) || p + '.'}</span>${playerCard(u)}<span class="plc-lbl">${placeLabel(p)}</span></div>`; };
    const top = pl.filter(([, p]) => p <= 3), rest = pl.filter(([, p]) => p > 3);
    const podium = [...top].sort((a, b) => ({ 2: 0, 1: 1, 3: 2 }[a[1]] - { 2: 0, 1: 1, 3: 2 }[b[1]]));
    h += section('Platzierungen', `<div class="plc-podium">${podium.map(x => it(x)).join('')}</div>${rest.length ? `<div class="plc-grid">${rest.map(x => it(x, 'sm')).join('')}</div>` : ''}`,
      t.winner && t.format !== 'manual' ? '<button class="link link-btn2" id="t-cel">🏆 Siegerehrung ansehen</button>' : '');
  }
  const played = (t.matches || []).filter(B.isPlayed).sort((a, b) => (b.playedAt || 0) - (a.playedAt || 0));
  if (played.length) h += section(t.format === 'ko' ? 'Gespielte Partien' : 'Gespielte K.-o.-Partien', `<div class="list">${played.map(m => matchRow({ t, m }, true)).join('')}</div>`);
  if (isAdmin()) h += section('Admin', `<div class="btn-row"><button class="btn ghost" id="t-edit">✏️ Bearbeiten</button><button class="btn danger" id="t-del">🗑️ ${t.format === 'single' ? 'Spiel' : 'Turnier'} löschen</button></div>
    <p class="hint">${t.format === 'manual' ? 'Name, Datum und Platzierungen ändern.' : 'Name und Datum ändern. Ergebnisse änderst du, indem du auf ein Spiel tippst.'}</p>`);
  return { html: h, mount() {
    const dr = document.getElementById('t-draw'); if (dr) dr.onclick = () => openDraw(t, { replay: true });
    const cel = document.getElementById('t-cel'); if (cel) cel.onclick = () => celebrate(t);
    if (!isAdmin()) return;
    document.getElementById('t-edit').onclick = () => t.format === 'manual' ? openManualEditor(t) : openTournamentEditor(t);
    document.getElementById('t-ren')?.addEventListener('click', () => t.format === 'manual' ? openManualEditor(t) : openTournamentEditor(t));
    document.getElementById('t-del').onclick = async () => {
      if (!confirm(`"${t.name}" wirklich endgültig löschen? Alle Ergebnisse gehen verloren.`)) return;
      if (await run(() => db.deleteTournament(t.id), 'Turnier gelöscht')) location.hash = '#/turniere';
    };
  } };
}

function pageSpieler() {
  const rk = ranking();
  let h = `<div class="page-head"><h1>Spieler</h1>${isAdmin() ? '<button class="btn sm" id="add-guest">+ Spieler</button>' : ''}</div>`;
  const byElo = (a, b) => eloOf(b.u.id).raw - eloOf(a.u.id).raw || b.s.titles - a.s.titles || dname(a.u).localeCompare(dname(b.u));
  const legends = rk.filter(x => x.s.titles > 0).sort(byElo), golds = rk.filter(x => !x.s.titles).sort(byElo);
  const slot = (x, i) => `<div class="fut-slot"><span class="fut-rank${i < 3 ? ' r' + (i + 1) : ''}">#${i + 1}</span>${playerCard(x.u)}</div>`;
  h += rk.length ? `${cardLegendHTML()}
    ${legends.length ? `<section class="legends"><div class="legends-h"><h2>🏛️ Ruhmeshalle</h2><p>Alle Goatcup-Sieger – ihre Elo ist nach oben offen. Wer hier ganz vorne steht, ist der Beste von allen.</p></div>
      <div class="futgrid">${legends.map(slot).join('')}</div></section>` : ''}
    ${golds.length ? `<section class="golds"><div class="legends-h"><h2>Herausforderer</h2><p>Noch ohne Cup-Sieg – Elo maximal <b>99</b>. Der Weg nach oben führt nur über einen Goatcup-Sieg.</p></div>
      <div class="futgrid">${golds.map((x, i) => slot(x, legends.length + i)).join('')}</div></section>` : ''}`
    : empty('Noch keine Spieler. Registriert euch unter „Profil“!');
  if (rk.length) h += section('Hall of Fame / Shame', hallOfFameHTML());
  return { html: h, mount() {
    const b = document.getElementById('add-guest');
    if (b) b.onclick = async () => {
      const n = prompt('Name des Spielers (ohne eigenen Account):'); if (!n?.trim()) return;
      await run(() => db.createGuest({ name: n.trim() }), 'Spieler angelegt');
    };
  } };
}

function pageSpielerDetail(id) {
  const u = S.users[id];
  if (!u) return empty('Spieler nicht gefunden.', '<a class="btn" href="#/spieler">Zur Übersicht</a>');
  const s = statOf(id);
  const rate = s.played ? Math.min(100, Math.round(s.won / s.played * 100)) : 0;
  const diff = s.gf - s.ga;
  let h = `<div class="profile-head">${playerCard(u, { link: false, big: true })}
    <h1 class="sr-only">${esc(dname(u))}</h1>
    ${u.admin || isSuper(id) ? '<span class="pill admin">👑 Admin</span>' : ''}${u.lecup ? `<span class="pill reporter">🎙️ ${LC_ROLE}</span>` : ''}
    <div class="sub">${u.username ? '@' + esc(u.username) : 'Gastspieler'}${u.birthdate ? ` · ${fmtBirth(u.birthdate)} (${age(u.birthdate)} J.)` : ''}</div>
    ${isAdmin() || S.me?.uid === id ? `<button class="btn ghost sm" id="edit-p">✏️ Bearbeiten</button>` : ''}</div>`;
  h += `<div class="tiles">
    <div class="tile gold"><b>${s.titles}</b><span>Titel</span></div>
    <div class="tile"><b>${s.second}</b><span>2. Plätze</span></div>
    <div class="tile"><b>${s.third}</b><span>3. Plätze</span></div>
    <div class="tile"><b>${s.tournaments}</b><span>Turniere</span></div>
    <div class="tile"><b>${s.played}</b><span>Spiele</span></div>
    <div class="tile"><b>${s.won}<i>-</i>${s.draw}<i>-</i>${s.lost}</b><span>S - U - N</span></div>
    <div class="tile"><b>${rate}%</b><span>Siegquote</span></div>
    <div class="tile"><b>${s.gf}:${s.ga}</b><span>Tore (${diff > 0 ? '+' : ''}${diff})</span></div></div>`;
  if (s.history.length) h += section('Turnier-Historie', `<div class="rank">${[...s.history].reverse().map(x => `
    <a class="rank-row" href="#/turnier/${x.t.id}"><span class="pos">${medal(x.place) || (x.place ? x.place + '.' : '⏳')}</span><span class="nm">${esc(x.t.name)}<small>${fmtDate(x.t.createdAt)}</small></span><span class="r-stats">${x.place ? placeLabel(x.place) : 'läuft'}</span></a>`).join('')}</div>`);
  const ms = [...s.matches].sort((a, b) => (b.m.playedAt || 0) - (a.m.playedAt || 0));
  h += section('Vergangene Spiele', ms.length ? `<div class="list">${ms.map(x => matchRow(x)).join('')}</div>` : empty('Noch keine Spiele.'));
  if (isAdmin()) h += section('Admin', `<div class="btn-row"><button class="btn ghost" id="stat-p">📊 Statistik &amp; Karte</button>${u.username && !isSuper(id) ? `<button class="btn ghost" id="adm-p">${u.admin ? '⬇️ Admin-Rechte entziehen' : '👑 Zum Admin machen'}</button>` : ''}${u.username ? `<button class="btn ghost" id="rep-p">${u.lecup ? `🎙️ Rolle „${LC_ROLE}“ entziehen` : `🎙️ Zum ${LC_ROLE} machen`}</button>` : ''}
    ${isSuper(id) ? '' : '<button class="btn danger" id="del-p">🗑️ Spieler löschen</button>'}</div>
    ${s.adjusted ? '<p class="hint">✏️ Die Statistik dieses Spielers wurde von einem Admin angepasst.</p>' : ''}
    ${userCard(u) ? `<p class="hint">🃏 Karte manuell gesetzt: ${CARD_TYPES[userCard(u)]?.emoji || ''} ${CARD_TYPES[userCard(u)]?.name || userCard(u)}</p>` : ''}
    ${u.username ? '' : '<p class="hint">Gastspieler haben kein Konto und können daher kein Admin werden.</p>'}`);
  return { html: h, mount() {
    const e = document.getElementById('edit-p'); if (e) e.onclick = () => openProfileEditor(u);
    setTimeout(() => checkNewCard(id), 400);
    const sp = document.getElementById('stat-p'); if (sp) sp.onclick = () => openStatsEditor(u);
    const ad = document.getElementById('adm-p');
    if (ad) ad.onclick = async () => {
      const make = !u.admin;
      if (!confirm(make ? `${dname(u)} zum Admin machen? Admins können Turniere starten, Ergebnisse eintragen und alles ändern.` : `${dname(u)} die Admin-Rechte entziehen?`)) return;
      await run(() => db.updateUser(id, { admin: make }), make ? `${dname(u)} ist jetzt Admin 👑` : 'Admin-Rechte entzogen');
    };
    const rp = document.getElementById('rep-p');
    if (rp) rp.onclick = async () => {
      const make = !u.lecup;
      if (!confirm(make ? `${dname(u)} zum ${LC_ROLE} machen? Er darf dann die Le-Cup-Seite (Interview) bearbeiten.` : `${dname(u)} die Rolle „${LC_ROLE}“ entziehen?`)) return;
      await run(() => db.updateUser(id, { lecup: make }), make ? `${dname(u)} ist jetzt ${LC_ROLE} 🎙️` : 'Rolle entzogen');
    };
    const d = document.getElementById('del-p');
    if (d) d.onclick = async () => {
      if (!confirm(`${dname(u)} wirklich endgültig löschen? (Turnierergebnisse bleiben, er wird als „Gelöschter Spieler“ angezeigt.)`)) return;
      if (await run(() => db.deleteUser(id), 'Spieler gelöscht')) location.hash = '#/spieler';
    };
  } };
}

let spieleFilter = '';
function pageSpiele() {
  let list = allPlayedMatches();
  if (spieleFilter) list = list.filter(x => x.m.p1 === spieleFilter || x.m.p2 === spieleFilter);
  const opts = ranking().map(({ u }) => `<option value="${u.id}"${u.id === spieleFilter ? ' selected' : ''}>${esc(dname(u))}</option>`).join('');
  let h = `<div class="page-head"><h1>Alle Spiele</h1></div>
    ${isAdmin() ? '<button class="btn block big-btn new-btn" id="sg-new">＋ Einzelspiel eintragen</button>' : ''}
    <label class="field inline"><span>Spieler</span><select id="sp-filter"><option value="">Alle Spieler</option>${opts}</select></label>`;
  h += list.length ? `<div class="list">${list.map(matchRow).join('')}</div>` : empty('Noch keine Spiele gespielt.');
  return { html: h, mount() {
    document.getElementById('sp-filter').onchange = e => { spieleFilter = e.target.value; render(); };
    const nb = document.getElementById('sg-new'); if (nb) nb.onclick = openSingleEditor;
  } };
}

// ---------------------------------------------------------------- Profil / Login
let authTab = 'login';
function pageProfil() {
  if (!S.me) {
    const h = `<div class="auth card">
      <div class="tabs"><button data-tab="login" class="${authTab === 'login' ? 'on' : ''}">Anmelden</button><button data-tab="reg" class="${authTab === 'reg' ? 'on' : ''}">Registrieren</button></div>
      ${authTab === 'login' ? `
        <form id="f-login"><label class="field"><span>Benutzername</span><input name="u" autocomplete="username" autocapitalize="none" required></label>
        <label class="field"><span>Passwort</span><input name="p" type="password" autocomplete="current-password" required></label>
        <button class="btn block">Anmelden</button></form>` : `
        <form id="f-reg"><label class="field"><span>Benutzername (zum Anmelden)</span><input name="u" autocomplete="username" autocapitalize="none" required maxlength="20"></label>
        <label class="field"><span>Passwort (mind. 4 Zeichen)</span><input name="p" type="password" autocomplete="new-password" required></label>
        <label class="field"><span>Anzeigename</span><input name="n" maxlength="30" placeholder="z. B. Max Mustermann"></label>
        <label class="field"><span>Geburtsdatum (optional)</span><input name="b" type="date"></label>
        <button class="btn block">Konto erstellen</button></form>`}
      </div>
      ${DEMO ? `<div class="card demo-box"><b>🧪 Demo-Modus</b><p>Daten liegen nur auf diesem Gerät. Zum Ausprobieren kannst du Beispieldaten laden (inkl. Admin-Konto Ean).</p>
        <div class="btn-row"><button class="btn ghost sm" id="seed">Beispieldaten laden</button><button class="btn ghost sm" id="wipe">Alles löschen</button></div></div>` : ''}`;
    return { html: h, mount: mountAuth };
  }
  const u = S.users[S.me.uid] || { id: S.me.uid, username: S.me.username, name: S.me.username };
  const h = `<div class="page-head"><h1>Mein Profil</h1>
      <button class="icon-btn" id="pf-edit" aria-label="Profil bearbeiten" title="Profil bearbeiten"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
    <div class="me-card">${playerCard(u, { big: true })}
      <div class="me-sub">${isAdmin() ? '<span class="pill admin">👑 Admin</span>' : ''}<span>@${esc(u.username || S.me.username)}</span></div>
      <p class="me-hint">Tippe auf deine Karte für deine komplette Statistik</p></div>
    <div class="center"><button class="link-btn" id="logout">Abmelden</button></div>
    ${DEMO ? `<div class="card demo-box"><b>🧪 Demo-Modus</b><div class="btn-row"><button class="btn ghost sm" id="seed">Beispieldaten laden</button><button class="btn ghost sm" id="wipe">Alles löschen</button></div></div>` : ''}`;
  return { html: h, mount() {
    document.getElementById('pf-edit').onclick = () => openProfileEditor(u);
    setTimeout(() => checkNewCard(u.id), 400);
    document.getElementById('logout').onclick = () => run(() => db.logout(), 'Abgemeldet');
    mountDemo();
  } };
}

function mountAuth() {
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { authTab = b.dataset.tab; render(); });
  const fl = document.getElementById('f-login');
  if (fl) fl.onsubmit = async e => {
    e.preventDefault(); const f = new FormData(fl);
    if (await run(() => db.login(f.get('u'), f.get('p')), 'Willkommen zurück!')) location.hash = '#/';
  };
  const fr = document.getElementById('f-reg');
  if (fr) fr.onsubmit = async e => {
    e.preventDefault(); const f = new FormData(fr);
    if (await run(() => db.register({ username: f.get('u'), password: f.get('p'), name: f.get('n'), birthdate: f.get('b') }), 'Konto erstellt! 🎉')) location.hash = '#/profil';
  };
  mountDemo();
}

function mountDemo() {
  const s = document.getElementById('seed'); if (s) s.onclick = seedDemo;
  const w = document.getElementById('wipe');
  if (w) w.onclick = async () => { if (confirm('Alle Demo-Daten auf diesem Gerät löschen?')) await run(() => db.resetAll(), 'Gelöscht'); };
}

function profileForm(u) {
  return `<div class="pf-photo"><label class="photo-pick">${avatar(u, 'xl')}<input type="file" accept="image/*" id="pf-file" hidden><span class="photo-edit">📷</span></label>
    <div class="btn-row center pf-acts"><button type="button" class="btn ghost sm" id="pf-crop"${u.photo ? '' : ' hidden'}>✂️ Ausschnitt anpassen</button><button type="button" class="btn ghost sm" id="pf-rm"${u.photo ? '' : ' hidden'}>Foto entfernen</button></div>
    <span class="sub" id="pf-tip"${u.photo ? ' hidden' : ''}>Tippe aufs Bild für ein Foto</span></div>
    ${u.username ? `<div class="sub center">@${esc(u.username)}</div>` : ''}
    <label class="field"><span>Name</span><input id="pf-name" value="${esc(u.name || '')}" maxlength="30"></label>
    <label class="field"><span>Geburtsdatum</span><input type="date" id="pf-bd" value="${esc(u.birthdate || '')}"></label>`;
}

function mountProfileForm(root, u, after) {
  let photo; // undefined = unverändert
  const preview = () => {
    const av = root.querySelector('.photo-pick .av');
    av.outerHTML = avatar({ ...u, photo: photo ?? u.photo }, 'xl');
  };
  let src = u.photo || null; // Quelle fürs erneute Zuschneiden (bei neuem Upload das Originalbild)
  const btns = () => {
    const has = !!(photo ?? u.photo);
    root.querySelector('#pf-crop').hidden = root.querySelector('#pf-rm').hidden = !has;
    root.querySelector('#pf-tip').hidden = has;
  };
  const crop = async from => { const r = await openCropper(from); if (r) { photo = r; preview(); btns(); } return r; };
  root.querySelector('#pf-file').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const url = URL.createObjectURL(f);
    if (await crop(url)) src = url; else URL.revokeObjectURL(url);
  };
  root.querySelector('#pf-crop').onclick = () => { if (src) crop(src); };
  root.querySelector('#pf-rm').onclick = () => { photo = ''; src = null; preview(); btns(); };
  root.querySelector('#pf-save').onclick = async () => {
    const name = root.querySelector('#pf-name').value.trim();
    if (!name) return toast('Bitte einen Namen eingeben.', 'err');
    const data = { name, birthdate: root.querySelector('#pf-bd').value };
    if (photo !== undefined) data.photo = photo;
    if (await run(() => db.updateUser(u.id, data), 'Profil gespeichert')) { after?.(); render(); }
  };
}

function openProfileEditor(u) {
  showModal(`<h2>Profil bearbeiten</h2>${profileForm(u)}<button class="btn block" id="pf-save">Speichern</button>`,
    root => mountProfileForm(root, u, closeModal));
}

// ---------------------------------------------------------------- Neues Turnier / Nachtragen (Admin)
const NT = { kind: 'live', sel: [], name: '', third: true, last: true, mode: 'random', format: 'groups', groups: 2, advance: 2, double: 0, date: '', places: {} };
function pageNeu() {
  if (!isAdmin()) return empty('Nur Admins können Turniere starten.', '<a class="btn" href="#/profil">Anmelden</a>');
  const users = Object.values(S.users).filter(u => NT.kind === 'past' || userCard(u) !== 'honor').sort((a, b) => dname(a).localeCompare(dname(b)));
  NT.sel = NT.sel.filter(id => S.users[id]);
  if (!NT.name) NT.name = `Goatcup #${sortedT().length + 1}`;
  const n = NT.sel.length, past = NT.kind === 'past';
  let h = `<div class="page-head"><h1>${past ? 'Turnier nachtragen' : 'Neues Turnier'}</h1></div>
    <div class="seg kind"><button data-kind="live" class="${past ? '' : 'on'}">🚀 Neues Turnier</button><button data-kind="past" class="${past ? 'on' : ''}">📜 Vergangenes nachtragen</button></div>
    <div class="card">
      <label class="field"><span>Name</span><input id="nt-name" value="${esc(NT.name)}" maxlength="40"></label>
      ${past ? `<label class="field"><span>Datum des Turniers</span><input type="date" id="nt-date" value="${esc(NT.date)}" max="${new Date().toISOString().slice(0, 10)}"></label>` : ''}
      <div class="field"><span>${past ? 'Wer hat mitgespielt?' : 'Spieler auswählen'} <b class="count">${n} ausgewählt</b></span>
        <div class="chips">${users.map(u => {
          const i = NT.sel.indexOf(u.id);
          return `<button class="chip${i >= 0 ? ' on' : ''}" data-uid="${u.id}">${avatar(u, 'xs')}<span>${esc(dname(u))}</span>${i >= 0 && !past ? `<em>${i + 1}</em>` : i >= 0 ? '<em>✓</em>' : ''}</button>`;
        }).join('')}</div>
        <div class="btn-row"><button class="btn ghost sm" id="nt-all">Alle</button><button class="btn ghost sm" id="nt-none">Keine</button><button class="btn ghost sm" id="nt-guest">+ Gastspieler</button></div></div>`;
  if (past) {
    h += `</div>`;
    if (n >= 2) {
      h += section('Platzierungen', `<p class="hint">Trage ein, wer welchen Platz belegt hat. Mindestens den Sieger – der Rest ist optional.</p>${placesForm(NT.sel, NT.places)}`);
      h += `<button class="btn block big-btn" id="nt-save-past">💾 Turnier speichern</button>`;
    } else h += empty('Wähle mindestens 2 Teilnehmer aus.');
  } else {
    if (n >= 2) normFmt(n, NT);
    h += `<div class="field"><span>Turnierform</span>${n >= 2 ? formatPicker(n, NT, 'n') : '<small class="sub">Erst Spieler auswählen.</small>'}</div>
      <div class="field"><span>Auslosung</span><div class="seg">
        <button data-mode="random" class="${NT.mode === 'random' ? 'on' : ''}">🎲 Zufällig</button>
        <button data-mode="seed" class="${NT.mode === 'seed' ? 'on' : ''}">📋 Setzliste</button></div>
        <small class="sub">${NT.mode === 'seed' ? 'Reihenfolge der Auswahl = Setzliste (Nr. 1 = stärkster Spieler). Starke Spieler werden auf verschiedene Gruppen/Baumhälften verteilt.' : 'Gruppen und Paarungen werden beim Start zufällig ausgelost.'}</small></div>
      ${NT.format === 'league' ? '' : `<label class="switch"><input type="checkbox" id="nt-third"${NT.third ? ' checked' : ''}><span></span>Spiel um Platz 3</label>
      <label class="switch"><input type="checkbox" id="nt-last"${NT.last ? ' checked' : ''}><span></span>Spiel um den letzten Platz 🤡</label>`}
    </div>`;
    if (n >= 2) {
      h += section('Vorschau', planHTML(n, NT, NT.third) + (NT.mode === 'random' ? '<p class="hint">Vorschau in Auswahl-Reihenfolge – beim Start wird neu gemischt.</p>' : '') +
        previewHTML(n, NT, NT.sel, id => ({ ...userById(id), preview: true }), NT.third));
      h += `<button class="btn block big-btn" id="nt-start">${['groups', 'ko', 'll'].includes(NT.format) ? '🎲 Auslosung starten' : '🚀 Turnier starten'}</button>`;
    } else h += empty('Wähle mindestens 2 Spieler aus.');
  }
  return { html: h, mount() {
    document.getElementById('nt-name').oninput = e => NT.name = e.target.value;
    const d = document.getElementById('nt-date'); if (d) d.onchange = e => NT.date = e.target.value;
    app.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { NT.kind = b.dataset.kind; if (NT.kind === 'past' && /^Goatcup #/.test(NT.name)) NT.name = 'Goatcup #'; render(); });
    app.querySelectorAll('[data-uid]').forEach(b => b.onclick = () => {
      const id = b.dataset.uid, i = NT.sel.indexOf(id);
      i >= 0 ? NT.sel.splice(i, 1) : NT.sel.push(id); render();
    });
    app.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { NT.mode = b.dataset.mode; render(); });
    bindFmt('n', NT);
    document.getElementById('nt-all').onclick = () => { NT.sel = users.map(u => u.id); render(); };
    document.getElementById('nt-none').onclick = () => { NT.sel = []; render(); };
    document.getElementById('nt-guest').onclick = async () => {
      const nm = prompt('Name des Gastspielers:'); if (!nm?.trim()) return;
      const id = await run(() => db.createGuest({ name: nm.trim() }));
      if (id && id !== true) { NT.sel.push(id); render(); }
    };
    const th = document.getElementById('nt-third'); if (th) th.onchange = e => { NT.third = e.target.checked; render(); };
    const tl = document.getElementById('nt-last'); if (tl) tl.onchange = e => { NT.last = e.target.checked; render(); };
    mountPlacesForm(app, NT.places);
    const sp = document.getElementById('nt-save-past');
    if (sp) sp.onclick = async () => {
      const t = buildManual(NT.name, NT.date, NT.sel, NT.places); if (!t) return;
      if (await run(() => db.saveTournament(t), 'Turnier nachgetragen 📜')) {
        NT.sel = []; NT.name = ''; NT.places = {}; NT.date = ''; location.hash = '#/turnier/' + t.id;
      }
    };
    const st = document.getElementById('nt-start');
    if (st) st.onclick = async () => {
      if (S.tournaments.some(t => t.status === 'running') && !confirm('Es läuft noch ein Turnier. Trotzdem ein neues starten?')) return;
      const players = NT.mode === 'random' ? B.shuffle(NT.sel) : [...NT.sel];
      const t = B.createTournament({ name: NT.name.trim() || 'Goatcup', players, thirdPlace: NT.third, lastPlace: NT.last, format: NT.format, groups: NT.groups, advance: NT.advance, double: !!NT.double });
      const save = async () => {
        const ok = await run(() => db.saveTournament(t), 'Turnier gestartet! 🏆');
        if (ok) { NT.sel = []; NT.name = ''; location.hash = '#/turnier/' + t.id; }
        return ok;
      };
      if (canDraw(t)) openDraw(t, { onDone: save }); else await save();
    };
  } };
}

// ---------------------------------------------------------------- Auslosungs-Show (Gruppen, Turnierbaum, Lucky Loser)
const canDraw = t => (t.format === 'groups' && t.groups?.length > 1) || (t.format === 'll' && t.r1?.length) || (t.format === 'ko' && t.matches?.some(m => m.round === 0));
function drawPlan(t) {
  if (t.format === 'groups') {
    const G = t.groups, max = Math.max(...G.map(g => g.players.length)), seq = [];
    for (let r = 0; r < max; r++) for (let gi = 0; gi < G.length; gi++) if (G[gi].players[r]) seq.push({ id: G[gi].players[r], bi: gi, si: r, step: `Ziehung ${r + 1} von ${max}`, tag: `Gruppe ${G[gi].name}` });
    return { boxes: G.map(g => ({ title: `Gruppe ${g.name}`, n: g.players.length })), seq, end: 'Die Gruppen stehen!', vs: false };
  }
  const ms = (t.format === 'll' ? t.r1 : t.matches.filter(m => m.round === 0)).filter(m => m.p1 || m.p2);
  const real = ms.filter(m => m.p1 && m.p2).length, seq = [];
  let k = 0;
  const boxes = ms.map((m, bi) => {
    const ids = [m.p1, m.p2].filter(Boolean), bye = ids.length === 1;
    const title = bye ? '⏭️ Freilos' : `Spiel ${++k}`;
    ids.forEach((id, si) => seq.push({ id, bi, si,
      step: bye ? 'Freilos – direkt weiter' : `Spiel ${k} von ${real}`,
      tag: bye ? 'Freilos' : si === 0 ? `Spiel ${k}` : `vs. ${dname(userById(ids[0]))}` }));
    return { title, n: ids.length, bye };
  });
  return { boxes, seq, end: 'Die Paarungen stehen!', vs: true };
}

// ---------------------------------------------------------------- Sound-Effekte für die Auslosung (Dateien in sfx/, Pixabay Content License)
// roll = Paukenwirbel (Topf + Drehen), riser = Spannungsanstieg vor dem Aufdecken, hit = Aufdecken normale Karte,
// braam = Aufdecken besondere Karte (GOAT, Icon, …), whoosh = Karte fliegt in die Gruppe, fanfare = Ende der Auslosung.
const SFX = (() => {
  const FILES = ['roll', 'riser', 'hit', 'braam', 'whoosh', 'fanfare'];
  let ac = null, out = null, loading = null; const buf = {}; let rollNode = null;
  const on = () => localStorage.getItem('goatcup-sound') !== 'off';
  const ctx = () => {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); out = ac.createGain(); out.gain.value = .9; out.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume();
    loading ||= Promise.all(FILES.map(n => fetch(`sfx/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).then(a => a && ac.decodeAudioData(a)).then(b => { if (b) buf[n] = b; }).catch(() => {})));
    return ac;
  };
  // Datei abspielen; offset = Startpunkt in s, fadeAt = nach wie vielen s ausblenden
  const play = (n, { offset = 0, vol = 1, fadeAt = null, fade = 1.2 } = {}) => {
    if (!on() || !ctx() || !buf[n]) return null;
    const src = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime;
    src.buffer = buf[n]; g.gain.value = vol; src.connect(g); g.connect(out);
    src.start(t, Math.max(0, Math.min(offset, buf[n].duration - .05)));
    if (fadeAt != null) { g.gain.setValueAtTime(vol, t + fadeAt); g.gain.linearRampToValueAtTime(.0001, t + fadeAt + fade); src.stop(t + fadeAt + fade + .05); }
    return { src, g };
  };
  const stopRoll = (fade = .25) => { if (!rollNode) return; const { src, g } = rollNode, t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(.0001, t + fade); src.stop(t + fade + .05); rollNode = null; };
  return {
    on, toggle() { const v = !on(); localStorage.setItem('goatcup-sound', v ? 'on' : 'off'); if (v) ctx(); else if (ac) stopRoll(.1); return v; },
    unlock() { if (on()) ctx(); },
    // Wirbel so starten, dass sein Crescendo (Höhepunkt bei ~6,5 s in der Datei) genau beim Aufdecken ankommt
    roll(untilReveal) { stopRoll(.05); rollNode = play('roll', { vol: .85, offset: Math.max(1.3, 6.5 - untilReveal) }); },
    whoosh() {}, spin() {},
    // Riser so starten, dass er genau beim Aufdecken endet
    riser(ms) { if (buf.riser) play('riser', { offset: Math.max(0, 3.25 - ms / 1000), vol: .9 }); },
    reveal(special) { stopRoll(); play(special ? 'braam' : 'hit', { vol: 1, fadeAt: special ? 5 : 4, fade: 1.5 }); },
    place() { play('whoosh', { vol: .6 }); },
    fanfare() { stopRoll(); play('fanfare', { vol: .85, fadeAt: 10, fade: 2.5 }); },
    stop() { if (ac) stopRoll(.1); },
  };
})();

function openDraw(t, { onDone = null, replay = false } = {}) {
  SFX.unlock();
  const P = drawPlan(t), seq = P.seq;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const el = document.createElement('div');
  el.className = 'draw';
  el.innerHTML = `<div class="draw-rays"></div><div class="draw-in">
    <div class="draw-head"><small>🎲 Live-Auslosung · ${fmtName(t)}</small><b>${esc(t.name)}</b><span class="draw-lbl">Gleich geht's los …</span></div>
    <div class="draw-stage">
      <div class="pot"><div class="pot-glow"></div><div class="pot-balls">${seq.map(() => `<i style="--x:${rnd(14, 78).toFixed(0)}%;--y:${rnd(30, 74).toFixed(0)}%;--d:${rnd(0, 1.2).toFixed(2)}s;--h:${rnd(0, 360).toFixed(0)}"></i>`).join('')}</div><div class="pot-glass"></div><div class="pot-rim"></div></div>
      <div class="draw-reveal"></div>
    </div>
    <div class="draw-groups${P.vs ? ' pairs' : ''}${P.boxes.length === 1 ? ' g1' : ''}">${P.boxes.map((b, bi) => `<div class="dg${b.bye ? ' bye' : ''}" data-g="${bi}"><div class="dg-h">${b.title}</div><div class="dg-slots">${Array.from({ length: b.n }, (_, si) =>
      `${si && P.vs ? '<div class="dvs">vs</div>' : ''}<div class="dslot" data-s="${bi}-${si}"><span class="q">?</span></div>`).join('')}</div></div>`).join('')}</div>
    <div class="draw-foot"><button class="btn ghost sm" id="dr-snd">${SFX.on() ? '🔊' : '🔇'}</button><button class="btn ghost sm" id="dr-fast">⚡ Schneller</button><button class="btn ghost sm" id="dr-skip">⏩ Überspringen</button></div>
  </div>`;
  document.body.appendChild(el); document.body.classList.add('noscroll');
  const $ = q => el.querySelector(q), pot = $('.pot'), reveal = $('.draw-reveal'), lbl = $('.draw-lbl');
  let speed = 1, skip = false; const wakers = new Set();
  const wait = ms => new Promise(res => {
    if (skip) return res();
    const f = () => { clearTimeout(tm); wakers.delete(f); res(); };
    const tm = setTimeout(f, ms / speed); wakers.add(f);
  });
  $('#dr-fast').onclick = e => { speed = speed === 1 ? 2.5 : 1; e.currentTarget.classList.toggle('on', speed > 1); e.currentTarget.textContent = speed > 1 ? '🐢 Normal' : '⚡ Schneller'; };
  $('#dr-snd').onclick = e => { e.currentTarget.textContent = SFX.toggle() ? '🔊' : '🔇'; };
  $('#dr-skip').onclick = () => { skip = true; SFX.stop(); wakers.forEach(f => f()); el.querySelectorAll('.dc3, .dc3-spin').forEach(n => n.getAnimations().forEach(an => an.finish())); };
  const close = () => { SFX.stop(); el.classList.add('out'); document.body.classList.remove('noscroll'); setTimeout(() => el.remove(), 350); };
  const fill = x => {
    const sl = $(`[data-s="${x.bi}-${x.si}"]`), u = userById(x.id);
    sl.innerHTML = playerCard(u, { link: false }); sl.classList.add('on');
  };
  const balls = [...el.querySelectorAll('.pot-balls i')];
  let lastStep = '';
  (async () => {
    await wait(900);
    for (let i = 0; i < seq.length; i++) {
      const x = seq[i], box = $(`[data-g="${x.bi}"]`);
      balls[i]?.classList.add('gone');
      if (skip) { fill(x); continue; }
      if (x.step !== lastStep) { lastStep = x.step; lbl.textContent = x.step; lbl.classList.remove('pop'); void lbl.offsetWidth; lbl.classList.add('pop'); }
      box.classList.add('target'); box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      pot.classList.add('shake');
      if (!skip) { const sp = ['goat', 'icon', 'honor', 'hero', 'inform'].includes(cardInfo(x.id).tier); SFX.roll((900 + (sp ? 3400 : 2400)) / speed / 1000 + .5); } await wait(900); pot.classList.remove('shake');
      if (skip) { reveal.innerHTML = ''; box.classList.remove('target'); fill(x); continue; }
      // Karten-Reveal: Karte fliegt verdeckt aus dem Topf, dreht sich wild (nur die Silhouette ist zu erkennen),
      // wird langsamer, das Licht verrät die Kartenfarbe … dann Blitz und die Karte steht da.
      const u = userById(x.id), tier = cardInfo(x.id).tier, special = ['goat', 'icon', 'honor', 'hero', 'inform'].includes(tier);
      reveal.innerHTML = `<div class="dc3 fut-${tier}${special ? ' special' : ''}">
        <div class="dc3-beams"></div><div class="dc3-ring"></div>
        <div class="dc3-spin"><div class="dc3-face dc3-front sil">${playerCard(u, { link: false })}</div>
          <div class="dc3-face dc3-back"><img src="img/logo.svg" alt=""><span>GOATCUP</span></div></div>
        <div class="dc3-sparks">${Array.from({ length: 18 }, (_, k) => `<i style="--a:${k * 20 + rnd(-8, 8)}deg;--l:${rnd(70, 150).toFixed(0)}px;--d:${rnd(0, .15).toFixed(2)}s"></i>`).join('')}</div>
        <div class="dc3-name"><b>${esc(dname(u))}</b><span class="dgrp">${esc(x.tag)}</span></div></div>`;
      el.classList.add('carding');
      const dc = reveal.querySelector('.dc3'), spin = dc.querySelector('.dc3-spin'), front = dc.querySelector('.dc3-front');
      const T = (special ? 3400 : 2400) / speed, turns = special ? 9 : 6;
      dc.animate([{ transform: 'translateY(90px) scale(.2)', opacity: 0 }, { transform: 'translateY(-6px) scale(1.04)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }],
        { duration: 500 / speed, easing: 'cubic-bezier(.2,1.2,.4,1)', fill: 'both' });
      setTimeout(() => dc.classList.add('tease'), T * .55);
      if (!skip) { SFX.whoosh(); SFX.spin(T, turns); setTimeout(() => !skip && SFX.riser(T * .45, special), T * .55); }
      if (!skip) await spin.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${turns * 360}deg)` }],
        { duration: T, easing: 'cubic-bezier(.12,.75,.25,1)', fill: 'forwards' }).finished.catch(() => {});
      if (skip) { reveal.innerHTML = ''; el.classList.remove('carding'); box.classList.remove('target'); fill(x); continue; }
      front.classList.remove('sil'); dc.classList.add('open'); SFX.reveal(special);
      navigator.vibrate?.(special ? [40, 60, 120] : 40);
      if (special) { el.classList.add('quake'); setTimeout(() => el.classList.remove('quake'), 500); }
      // Karte bleibt stehen, bis jemand tippt (oder „Überspringen“)
      await wait(500);
      if (!skip) {
        dc.insertAdjacentHTML('beforeend', '<div class="dc3-tap">👆 Tippen für die nächste Karte</div>');
        await new Promise(res => {
          const go = e => { if (e && e.target.closest('.draw-foot')) return; el.removeEventListener('click', go); wakers.delete(go); res(); };
          el.addEventListener('click', go); wakers.add(go);
        });
      }
      const card = reveal.querySelector('.dc3'), sl = $(`[data-s="${x.bi}-${x.si}"]`);
      if (!skip && card && sl) {
        SFX.place();
        card.classList.add('fly'); sl.scrollIntoView({ block: 'nearest' });
        const a2 = card.querySelector('.dc3-spin').getBoundingClientRect(), b2 = sl.getBoundingClientRect();
        await card.animate([{ transform: 'none', opacity: 1 },
          { transform: `translate(${b2.left + b2.width / 2 - (a2.left + a2.width / 2)}px, ${b2.top + b2.height / 2 - (a2.top + a2.height / 2)}px) scale(${(b2.width / a2.width).toFixed(3)})`, opacity: 1 }],
          { duration: 650 / speed, easing: 'cubic-bezier(.5, 0, .3, 1)', fill: 'forwards' }).finished;
      }
      reveal.innerHTML = ''; el.classList.remove('carding'); fill(x);
      if (P.vs && x.si === 1) { box.classList.add('match'); setTimeout(() => box.classList.remove('match'), 900); }
      box.classList.remove('target');
      await wait(350);
    }
    lbl.textContent = 'Fertig!'; el.classList.add('done'); SFX.fanfare();
    reveal.innerHTML = `<div class="draw-end"><b>${P.end} 🔥</b><button class="btn big-btn" id="dr-go">${replay ? 'Schließen' : '🚀 Turnier starten'}</button></div>`;
    el.insertAdjacentHTML('beforeend', `<div class="confetti">${Array.from({ length: 40 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i * 137) % 2600}ms"></i>`).join('')}</div>`);
    $('#dr-go').onclick = async () => { if (onDone && !(await onDone())) return; close(); };
    if (replay) $('.draw-foot').innerHTML = '';
    else $('.draw-foot').innerHTML = '<button class="btn ghost sm" id="dr-cancel">✕ Abbrechen (nichts speichern)</button>';
    const cc = $('#dr-cancel'); if (cc) cc.onclick = close;
  })();
}

// ---------------------------------------------------------------- Platzierungen (nachgetragene Turniere)
function placesForm(ids, places) {
  const n = ids.length;
  return `<div class="rank places">${ids.map(id => {
    const u = userById(id), v = places[id] ?? '';
    return `<div class="rank-row">${avatar(u, 'sm')}<span class="nm">${esc(dname(u))}</span>
      <select data-place="${id}"><option value="">–</option>${Array.from({ length: n }, (_, i) => `<option value="${i + 1}"${+v === i + 1 ? ' selected' : ''}>${medal(i + 1) || ''} ${i + 1}. Platz</option>`).join('')}</select></div>`;
  }).join('')}</div>`;
}
function mountPlacesForm(root, places) {
  root.querySelectorAll('[data-place]').forEach(s => s.onchange = () => { s.value ? places[s.dataset.place] = +s.value : delete places[s.dataset.place]; });
}
function buildManual(name, date, players, places, base = null) {
  if (!name.trim() || /#$/.test(name.trim())) return toast('Bitte einen Namen eingeben (z. B. Goatcup #1).', 'err'), null;
  if (!date) return toast('Bitte das Datum eintragen.', 'err'), null;
  const pl = Object.fromEntries(Object.entries(places).filter(([id, p]) => players.includes(id) && p));
  const winners = Object.keys(pl).filter(id => pl[id] === 1);
  if (winners.length !== 1) return toast('Es muss genau einen Sieger (1. Platz) geben.', 'err'), null;
  const ts = new Date(date + 'T18:00').getTime();
  return { ...(base || {}), id: base?.id || B.newId(), name: name.trim(), format: 'manual', createdAt: ts, finishedAt: ts, status: 'finished',
    players: [...players], placements: pl, winner: winners[0], matches: [], rounds: 0, size: 0, thirdPlace: false };
}
function openManualEditor(t) {
  const st = { name: t.name, date: new Date(t.createdAt).toISOString().slice(0, 10), places: { ...t.placements } };
  showModal(`<h2>Nachgetragenes Turnier</h2>
    <label class="field"><span>Name</span><input id="me-name" value="${esc(st.name)}" maxlength="40"></label>
    <label class="field"><span>Datum</span><input type="date" id="me-date" value="${st.date}"></label>
    ${placesForm(t.players, st.places)}
    <button class="btn block" id="me-save">Speichern</button>`, root => {
    mountPlacesForm(root, st.places);
    root.querySelector('#me-save').onclick = async () => {
      const nt = buildManual(root.querySelector('#me-name').value, root.querySelector('#me-date').value, t.players, st.places, t);
      if (nt && await run(() => db.saveTournament(nt), 'Gespeichert')) closeModal();
    };
  });
}

function openTournamentEditor(t) {
  const single = t.format === 'single';
  showModal(`<h2>${single ? 'Einzelspiel' : 'Turnier'} bearbeiten</h2>
    ${single ? '' : `<label class="field"><span>Name</span><input id="te-name" value="${esc(t.name)}" maxlength="40"></label>`}
    <label class="field"><span>Datum</span><input type="date" id="te-date" value="${new Date(t.createdAt).toISOString().slice(0, 10)}"></label>
    <button class="btn block" id="te-save">Speichern</button>`, root => {
    root.querySelector('#te-save').onclick = async () => {
      const name = single ? t.name : root.querySelector('#te-name').value.trim(), d = root.querySelector('#te-date').value;
      if (!name) return toast('Bitte einen Namen eingeben.', 'err');
      if (!d) return toast('Bitte ein Datum eintragen.', 'err');
      const tt = structuredClone(t), old = new Date(t.createdAt).toISOString().slice(0, 10);
      tt.name = name;
      if (d !== old) {
        tt.createdAt = new Date(d + 'T18:00').getTime();
        if (single) for (const m of tt.r1) if (m.playedAt) m.playedAt = tt.createdAt;
        if (tt.finishedAt && tt.finishedAt < tt.createdAt) tt.finishedAt = tt.createdAt;
      }
      if (await run(() => db.saveTournament(tt), 'Gespeichert')) closeModal();
    };
  });
}

function openSingleEditor() {
  const users = Object.values(S.users).filter(u => !u.deleted).sort((a, b) => dname(a).localeCompare(dname(b)));
  const opts = users.map(u => `<option value="${u.id}">${esc(dname(u))}</option>`).join('');
  showModal(`<h2>Einzelspiel eintragen</h2>
    <p class="hint">Freundschaftsspiel außerhalb eines Turniers – zählt für Spiele, Siege, Tore und den direkten Vergleich, aber nicht als Turnier.</p>
    <label class="field"><span>Spieler 1 (Heim)</span><select id="sg-a"><option value="">– wählen –</option>${opts}</select></label>
    <label class="field"><span>Spieler 2 (Gast)</span><select id="sg-b"><option value="">– wählen –</option>${opts}</select></label>
    <div class="field"><span>Ergebnis</span><div class="score-in"><input type="number" inputmode="numeric" min="0" id="sg-s1" placeholder="0"><i>:</i><input type="number" inputmode="numeric" min="0" id="sg-s2" placeholder="0"></div></div>
    <label class="field"><span>Datum</span><input type="date" id="sg-date" value="${new Date().toISOString().slice(0, 10)}"></label>
    <label class="field"><span>Info / Notiz (optional)</span><input id="sg-note" maxlength="300" placeholder="z. B. Teams: Real vs. Bayern"></label>
    <button class="btn block" id="sg-save">Speichern</button>`, root => {
    const $ = q => root.querySelector(q);
    $('#sg-save').onclick = async () => {
      const a = $('#sg-a').value, b = $('#sg-b').value, d = $('#sg-date').value;
      const s1 = $('#sg-s1').value, s2 = $('#sg-s2').value;
      if (!a || !b) return toast('Bitte beide Spieler auswählen.', 'err');
      if (a === b) return toast('Ein Spieler kann nicht gegen sich selbst spielen.', 'err');
      if (s1 === '' || s2 === '') return toast('Bitte beide Tore eintragen.', 'err');
      if (!d) return toast('Bitte ein Datum eintragen.', 'err');
      const t = B.createSingle(a, b, d), m = t.r1[0];
      m.playedAt = t.createdAt; m.note = $('#sg-note').value.trim();
      B.setResult(t, m.id, { s1: Math.max(0, parseInt(s1, 10)), s2: Math.max(0, parseInt(s2, 10)) });
      if (await run(() => db.saveTournament(t), 'Spiel eingetragen ⚽')) closeModal();
    };
  });
}

function openStatsEditor(u) {
  const base = rawStat(u.id), cur = statOf(u.id);
  const UNIQUE = ['goat', 'hero', 'inform', 'boot', 'shame'];
  const autoNow = CARDS[u.id]?.manual ? null : CARDS[u.id]?.type;
  const cardOpts = ['goat', 'icon', 'hero', 'inform', 'boot', 'shame', 'fire', 'bday', 'gold', 'honor'].map(k => {
    const T = CARD_TYPES[k], holder = UNIQUE.includes(k) ? Object.values(S.users).find(x => userCard(x) === k && x.id !== u.id) : null;
    return `<option value="${k}"${userCard(u) === k ? ' selected' : ''}>${T.emoji} ${T.name}${k === 'goat' ? ' – amtierender GOAT' : k === 'icon' ? ' – Ex-Sieger' : k === 'hero' ? ' – 2. Platz' : k === 'inform' ? ' – 3. Platz' : k === 'honor' ? ' – nimmt nicht mehr teil' : ''}${holder ? ` (aktuell: ${esc(dname(holder))})` : ''}</option>`;
  }).join('');
  showModal(`<h2>📊 Statistik &amp; Karte</h2>
    <div class="se-card">
      <label class="field"><span>Karte & Status</span><select id="se-card">
        <option value="">⚙️ Automatisch${autoNow ? ` (gerade: ${CARD_TYPES[autoNow].name})` : ''}</option>${cardOpts}</select></label>
      <p class="hint">👑 <b>GOAT</b> macht den Spieler zum <b>amtierenden GOAT</b> (blaue Karte, Goatcup-Logo am Profilbild, Startseite). GOAT, Hero, Inform, Goldener Schuh und Pechvogel gibt es nur einmal – hatte sie vorher jemand anderes manuell, wird er auf Automatisch gesetzt. Tipp: Wer unter „Turniersiege“ mind. 1 hat, bekommt automatisch die Icon-Karte.</p>
    </div>
    <p class="hint">${esc(dname(u))}: Trage die <b>Gesamtwerte</b> ein, z. B. auch Titel und Spiele aus der Zeit vor der Webseite. Die Werte aus den Turnieren hier zählen weiter automatisch mit – gespeichert wird nur die Korrektur.</p>
    <div class="stat-edit">${ADJ.map(([k, l]) => `<label class="field"><span>${l}<small>auto: ${base[k]}</small></span><input type="number" inputmode="numeric" min="0" data-adj="${k}" value="${cur[k]}"></label>`).join('')}</div>
    <div class="btn-row"><button class="btn" id="se-save">Speichern</button>${u.adj || userCard(u) ? '<button class="btn ghost danger" id="se-reset">↺ Alles auf automatisch</button>' : ''}</div>`, root => {
    root.querySelector('#se-save').onclick = async () => {
      const adj = {};
      root.querySelectorAll('[data-adj]').forEach(i => {
        const k = i.dataset.adj, v = i.value === '' ? base[k] : Math.max(0, parseInt(i.value, 10) || 0);
        if (v !== base[k]) adj[k] = v - base[k];
      });
      const card = root.querySelector('#se-card').value || null;
      const ok = await run(async () => {
        if (card && UNIQUE.includes(card)) for (const x of Object.values(S.users)) if (x.id !== u.id && userCard(x) === card) await db.updateUser(x.id, { card: null });
        await db.updateUser(u.id, { adj: Object.keys(adj).length ? adj : null, card, cardV: 2 });
      }, 'Gespeichert');
      if (ok) closeModal();
    };
    const r = root.querySelector('#se-reset');
    if (r) r.onclick = async () => {
      if (!confirm('Alle manuellen Korrekturen und die manuelle Karte entfernen? Danach zählen nur noch die echten Turnier-Ergebnisse.')) return;
      if (await run(() => db.updateUser(u.id, { adj: null, card: null, cardV: 2 }), 'Zurückgesetzt')) closeModal();
    };
  });
}

// ---------------------------------------------------------------- Spiel-Details
function openMatch(tid, mid) {
  const lab = (txt, u, n) => `aria-label="${txt} ${esc(u ? dname(u) : `Spieler ${n}`)}"`;
  const t = S.tournaments.find(x => x.id === tid); const m = t && B.findMatch(t, mid);
  if (!m) return;
  const a = userById(m.p1), b = userById(m.p2), ready = B.isPlayable(m), played = B.isPlayed(m), group = m.round === 'g' || m.round === 's', single = t.format === 'single';
  const side = (u, p, cls) => `<div class="vs-side ${cls}">${u ? `<a href="#/spieler/${u.id}">${avatar(u, 'lg')}<b>${esc(dname(u))}</b></a>` : `${avatar(null, 'lg')}<b class="muted">offen</b>`}${m.winner && m.winner === p ? '<span class="pill finished">Sieger</span>' : ''}</div>`;
  const score = played ? `<div class="vs-score">${m.s1}<i>:</i>${m.s2}${m.pen1 != null ? `<small>n.E. ${m.pen1}:${m.pen2}</small>` : ''}${!m.winner ? '<small>Unentschieden</small>' : ''}</div>` : '<div class="vs-score muted">vs</div>';
  let h = `<div class="m-head"><small>${esc(t.name)}</small><h2>${esc(B.matchLabel(t, m))}</h2></div>
    <div class="vs">${side(a, m.p1, 'l')}${score}${side(b, m.p2, 'r')}</div>
    <div class="info">
      ${m.when ? `<div><span>📅 Termin</span><b>${esc(fmtWhen(m.when))}</b></div>` : ''}
      ${m.playedAt ? `<div><span>✅ Gespielt am</span><b>${fmtDate(m.playedAt)}</b></div>` : ''}
      ${clockMs(m) ? `<div><span>⏱ Spieldauer</span><b${m.tStart ? ` data-tick="${m.tStart}" data-acc="${m.tAcc || 0}"` : ''}><b>${fmtDur(clockMs(m))}</b>${m.tStart ? ' · läuft' : ''}</b></div>` : ''}
      ${!played ? `<div><span>Status</span><b>${ready ? 'Bereit zum Anpfiff' : 'Wartet auf Vorrunde'}</b></div>` : ''}
      ${group ? `<div><span>Modus</span><b>${single ? 'Freundschaftsspiel' : t.format === 'league' ? 'Ligaspiel' : 'Gruppenspiel'} – Remis möglich</b></div>` : ''}
      ${m.note ? `<div class="note"><span>📝 Info</span><b>${esc(m.note)}</b></div>` : ''}
      ${a && b ? h2h(m.p1, m.p2) : ''}
    </div>`;
  if (isAdmin()) {
    h += `<div class="admin-box"><h3>👑 Ergebnis eintragen</h3>
      <div class="score-in"><input type="number" inputmode="numeric" min="0" id="m-s1" ${lab('Tore', a, 1)} value="${m.s1 ?? ''}" placeholder="0"${ready ? '' : ' disabled'}><i>:</i><input type="number" inputmode="numeric" min="0" id="m-s2" ${lab('Tore', b, 2)} value="${m.s2 ?? ''}" placeholder="0"${ready ? '' : ' disabled'}></div>
      <div class="pen-in" id="m-pen" hidden><small>Elfmeterschießen</small><div class="score-in sm"><input type="number" inputmode="numeric" min="0" id="m-p1" ${lab('Elfmetertore', a, 1)} value="${m.pen1 ?? ''}"><i>:</i><input type="number" inputmode="numeric" min="0" id="m-p2" ${lab('Elfmetertore', b, 2)} value="${m.pen2 ?? ''}"></div></div>
      <label class="field"><span>Termin (optional)</span><input type="datetime-local" id="m-when" value="${esc(m.when || '')}"></label>
      <label class="field"><span>Info / Notiz (optional)</span><textarea id="m-note" rows="2" maxlength="300" placeholder="z. B. Teams: Real vs. Bayern">${esc(m.note || '')}</textarea></label>
      <div class="btn-row"><button class="btn" id="m-save">Speichern</button>${single ? '<button class="btn danger ghost" id="m-del">🗑️ Spiel löschen</button>' : played ? '<button class="btn danger ghost" id="m-clear">🗑️ Spiel löschen</button>' : ''}</div>
      ${!single && played ? '<p class="hint">Im Turnier wird dabei das Ergebnis entfernt – die Paarung bleibt im Spielplan offen.</p>' : ''}
      ${clockMs(m) ? '<button class="btn ghost sm" id="m-treset">⏱ Stoppuhr zurücksetzen</button>' : ''}</div>`;
  }
  showModal(h, root => {
    if (!isAdmin()) return;
    const $ = s => root.querySelector(s);
    const num = el => el.value === '' ? null : Math.max(0, parseInt(el.value, 10));
    const upd = () => { const x = num($('#m-s1')), y = num($('#m-s2')); $('#m-pen').hidden = group || !(x != null && x === y); };
    $('#m-s1').oninput = $('#m-s2').oninput = upd; upd();
    const tr = $('#m-treset');
    if (tr) tr.onclick = async () => {
      if (!confirm('Gestoppte Spieldauer löschen?')) return;
      const tt = structuredClone(t), mm = B.findMatch(tt, mid); mm.tStart = null; mm.tAcc = 0;
      if (await run(() => db.saveTournament(tt), 'Stoppuhr zurückgesetzt')) closeModal();
    };
    $('#m-save').onclick = async () => {
      const tt = structuredClone(t);
      const mm = B.findMatch(tt, mid);
      mm.when = $('#m-when').value; mm.note = $('#m-note').value.trim();
      const s1 = num($('#m-s1')), s2 = num($('#m-s2'));
      let resets = 0;
      const koBefore = !!t.rounds;
      try {
        if (s1 != null || s2 != null) {
          if (s1 == null || s2 == null) throw new Error('Bitte beide Tore eintragen.');
          resets = B.setResult(tt, mid, { s1, s2, pen1: num($('#m-p1')), pen2: num($('#m-p2')) });
          if (mm.tStart) { mm.tAcc = (mm.tAcc || 0) + Date.now() - mm.tStart; mm.tStart = null; }   // Ergebnis da → Stoppuhr stoppt
        }
      } catch (e) { return toast(e.message, 'err'); }
      if (resets && !confirm(`Durch diese Änderung werden ${resets} bereits gespielte K.-o.-Spiele zurückgesetzt. Fortfahren?`)) return;
      const wasDone = t.status === 'finished';
      const before = { goat: championId(), cards: structuredClone(CARDS) };   // Stand vor dem Sieg – für die Siegerehrung
      if (await run(() => db.saveTournament(tt))) {
        closeModal();
        if (tt.status === 'finished' && !wasDone && !single) { await releaseGoat(tt.winner); celebrate(tt, { ...before, released: true }); }
        else if (!koBefore && tt.rounds) toast(`Vorrunde beendet – der K.-o.-Baum steht! 🔥`, 'ok');
        else toast(resets ? `Gespeichert – ${resets} Folgespiel(e) zurückgesetzt` : 'Gespeichert ✓', 'ok');
      }
    };
    const c = $('#m-clear');
    if (c) c.onclick = async () => {
      if (!confirm('Ergebnis dieses Spiels löschen? Davon abhängige K.-o.-Spiele werden ebenfalls zurückgesetzt.')) return;
      const tt = structuredClone(t); B.clearResult(tt, mid);
      if (await run(() => db.saveTournament(tt), 'Spiel gelöscht')) closeModal();
    };
    const dl = $('#m-del');
    if (dl) dl.onclick = async () => {
      if (!confirm('Dieses Einzelspiel endgültig löschen?')) return;
      if (await run(() => db.deleteTournament(t.id), 'Spiel gelöscht')) { closeModal(); if (location.hash.startsWith('#/turnier/')) location.hash = '#/spiele'; }
    };
  });
}

function h2h(p1, p2) {
  let w1 = 0, w2 = 0, dr = 0;
  for (const { m } of allPlayedMatches()) {
    if ((m.p1 === p1 && m.p2 === p2) || (m.p1 === p2 && m.p2 === p1)) { if (m.winner === p1) w1++; else if (m.winner === p2) w2++; else dr++; }
  }
  return w1 + w2 + dr ? `<div><span>⚔️ Direkter Vergleich</span><b>${w1} : ${w2}${dr ? ` (${dr}× remis)` : ''}</b></div>` : '';
}

// ---------------------------------------------------------------- Siegerehrung
// before = { goat: GOAT vor dem Turnier, cards: Kartentypen vor dem Turnier } – ohne before (Wiederholung) wird der Stand geschätzt.
function championBefore(t) {
  const prev = S.tournaments.filter(x => isCup(x) && x.status === 'finished' && x.winner && x.id !== t.id && (x.finishedAt || 0) < (t.finishedAt || Infinity))
    .sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0));
  const wonBefore = prev.some(x => x.winner === t.winner);
  return { goat: prev[0]?.winner || null, cards: { [t.winner]: { type: prev[0]?.winner === t.winner ? 'goat' : wonBefore ? 'icon' : 'gold' } } };
}
// Cup-Sieg schlägt manuelle Karten: wer die GOAT-Karte von Hand hatte, wird auf Automatisch gesetzt (→ Icon),
// und der Sieger verliert eine manuell gesetzte andere Karte (→ wird automatisch GOAT).
async function releaseGoat(winner) {
  const ids = Object.values(S.users).filter(u => !u.deleted && userCard(u) && (u.id === winner ? userCard(u) !== 'goat' : userCard(u) === 'goat')).map(u => u.id);
  for (const id of ids) { try { await db.updateUser(id, { card: null, cardV: 2 }); } catch (e) { console.warn('Karte zurücksetzen fehlgeschlagen', id, e); } }
}
function celebrate(t, before = championBefore(t)) {
  SFX.unlock();
  const w = userById(t.winner); if (!w) return;
  const manual = id => { if (before.released && (id === t.winner || id === before.goat)) return null; const c = userCard(S.users[id]); return c && CARD_TYPES[c] ? c : null; };
  const oldTier = before.cards?.[w.id]?.type || 'gold';
  const defended = before.goat === w.id || oldTier === 'goat';
  const goatLocked = !before.released && !!cardOverride('goat') && cardOverride('goat') !== w.id;      // Admin hat den GOAT manuell festgelegt
  const becomesGoat = !defended && !goatLocked && (!manual(w.id) || manual(w.id) === 'goat');
  const exId = becomesGoat && before.goat && before.goat !== w.id && S.users[before.goat] && !S.users[before.goat].deleted ? before.goat : null;
  const ex = exId ? userById(exId) : null, exTier = exId ? (manual(exId) && manual(exId) !== 'goat' ? manual(exId)
    : statOf(exId).titles > 0 ? 'icon' : (CARDS[exId]?.type && CARDS[exId].type !== 'goat' ? CARDS[exId].type : 'gold')) : null;   // Icon nur mit echtem Titel
  const winTier = becomesGoat || defended ? 'goat' : (manual(w.id) || oldTier);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const sparks = () => Array.from({ length: 22 }, (_, k) => `<i style="--a:${k * 16.4 + rnd(-6, 6)}deg;--l:${rnd(90, 190).toFixed(0)}px;--d:${rnd(0, .15).toFixed(2)}s"></i>`).join('');
  const confetti = n => `<div class="confetti">${Array.from({ length: n }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i * 137) % 2600}ms"></i>`).join('')}</div>`;
  const el = document.createElement('div');
  el.className = 'draw champ';
  el.innerHTML = `<div class="draw-rays"></div><div class="champ-flash"></div><div class="draw-in">
    <div class="draw-head"><small>🏆 ${esc(t.name)} · Siegerehrung</small><b class="champ-title">Das Finale ist entschieden</b><span class="draw-lbl">Und der Sieger ist …</span></div>
    <div class="draw-stage champ-stage"><div class="draw-reveal"></div></div>
    <div class="champ-end"></div>
    <div class="draw-foot"><button class="btn ghost sm" id="ch-snd">${SFX.on() ? '🔊' : '🔇'}</button><button class="btn ghost sm" id="ch-skip">⏩ Überspringen</button></div>
  </div>`;
  document.body.appendChild(el); document.body.classList.add('noscroll');
  const $ = q => el.querySelector(q), stage = $('.draw-reveal'), lbl = $('.draw-lbl'), title = $('.champ-title'), flash = $('.champ-flash');
  let skip = false; const wakers = new Set();
  const wait = ms => new Promise(res => { if (skip) return res(); const f = () => { clearTimeout(tm); wakers.delete(f); res(); }; const tm = setTimeout(f, ms); wakers.add(f); });
  const tap = (txt = '👆 Tippen zum Weiter') => skip ? Promise.resolve() : new Promise(res => {
    stage.querySelector('.dc3')?.insertAdjacentHTML('beforeend', `<div class="dc3-tap">${txt}</div>`);
    const go = e => { if (e && e.target.closest('.draw-foot')) return; el.removeEventListener('click', go); wakers.delete(go); stage.querySelector('.dc3-tap')?.remove(); res(); };
    el.addEventListener('click', go); wakers.add(go);
  });
  const say = (txt, big) => { lbl.textContent = txt; lbl.classList.toggle('big', !!big); lbl.classList.remove('pop'); void lbl.offsetWidth; lbl.classList.add('pop'); };
  const boom = (cls = '') => { flash.className = 'champ-flash on ' + cls; setTimeout(() => flash.className = 'champ-flash', 900); el.classList.add('quake'); setTimeout(() => el.classList.remove('quake'), 500); navigator.vibrate?.([60, 40, 160]); };
  const close = () => { skip = true; SFX.stop(); wakers.forEach(f => f()); el.classList.add('out'); document.body.classList.remove('noscroll'); setTimeout(() => el.remove(), 350); };
  const card = (u, tier, tag, cls = '') => `<div class="dc3 cel-card fut-${tier} ${cls}">
      <div class="dc3-beams"></div><div class="dc3-ring"></div><div class="dc3-ring r2"></div><div class="dc3-ring r3"></div><div class="champ-aura"></div>
      <div class="dc3-spin"><div class="dc3-face dc3-front">${playerCard(u, { link: false, tier })}</div>
        <div class="dc3-face dc3-back"><img src="img/logo.svg" alt=""><span>GOATCUP</span></div></div>
      <div class="dc3-sparks">${sparks()}</div>
      <div class="dc3-name"><b>${esc(dname(u))}</b><span class="dgrp">${tag}</span></div></div>`;
  // Karte verwandeln: aufladen → Blitz → neue Karte
  const transform = async (dc, u, tier, tag, charge) => {
    dc.classList.remove('open'); dc.classList.add('charge', charge);
    if (!skip) SFX.riser(2400, true);
    await wait(2400);
    boom(charge);
    dc.className = `dc3 cel-card fut-${tier} special`;
    dc.querySelector('.dc3-front').innerHTML = playerCard(u, { link: false, tier });
    dc.querySelector('.dgrp').innerHTML = tag;
    dc.querySelector('.dc3-sparks').innerHTML = sparks();
    void dc.offsetWidth; dc.classList.add('open', 'born');
    if (!skip) SFX.reveal(true);
  };
  const finish = () => {
    skip = true; SFX.stop(); wakers.forEach(f => f());
    el.querySelectorAll('.dc3, .dc3-spin').forEach(n => n.getAnimations().forEach(an => an.finish()));
    el.classList.add('done');
    title.textContent = becomesGoat ? 'Ein neuer GOAT ist geboren' : defended ? 'Titel verteidigt!' : 'Champion!';
    lbl.textContent = `${dname(w)} gewinnt ${t.name}`; lbl.classList.add('big');
    stage.innerHTML = card(w, winTier, becomesGoat || defended ? '★ Amtierender GOAT ★' : '🏆 Champion', 'open special');
    $('.champ-end').innerHTML = `${ex ? `<div class="champ-ex">${playerCard(ex, { link: false, tier: exTier })}<span><b>${esc(dname(ex))}</b> ist jetzt <b>${CARD_TYPES[exTier].name}</b>${exTier === 'icon' ? '-Legende' : ''}</span></div>` : ''}
      <button class="btn big-btn" id="ch-ok">🏆 Zum Turnier</button>`;
    if (!el.querySelector('.confetti')) el.insertAdjacentHTML('beforeend', confetti(60));
    $('#ch-ok').onclick = () => { close(); location.hash = '#/turnier/' + t.id; };
    $('.draw-foot').innerHTML = '<button class="btn ghost sm" id="ch-x">✕ Schließen</button>';
    $('#ch-x').onclick = close;
  };
  $('#ch-snd').onclick = e => { e.currentTarget.textContent = SFX.toggle() ? '🔊' : '🔇'; };
  $('#ch-skip').onclick = finish;
  (async () => {
    // 1) Spannung: verdeckte Karte dreht sich, das Licht verrät die Farbe
    const T = 4200;
    if (!skip) SFX.roll((1000 + T) / 1000 + .4);
    await wait(1000); if (skip) return;
    stage.innerHTML = card(w, oldTier, `gewinnt ${esc(t.name)}`, 'special');
    el.classList.add('carding');
    let dc = stage.querySelector('.dc3'), front = dc.querySelector('.dc3-front');
    front.classList.add('sil');
    dc.animate([{ transform: 'translateY(140px) scale(.1)', opacity: 0 }, { transform: 'translateY(-8px) scale(1.05)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.2,1.2,.4,1)', fill: 'both' });
    setTimeout(() => !skip && dc.classList.add('tease'), T * .5);
    setTimeout(() => !skip && SFX.riser(T * .5, true), T * .5);
    await dc.querySelector('.dc3-spin').animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(3960deg)' }], { duration: T, easing: 'cubic-bezier(.1,.7,.2,1)', fill: 'forwards' }).finished.catch(() => {});
    if (skip) return;
    // 2) Aufdecken
    front.classList.remove('sil'); dc.classList.remove('tease'); dc.classList.add('open');
    SFX.reveal(true); boom(); say(`🏆 ${dname(w)}!`, true); title.textContent = 'Champion!';
    el.insertAdjacentHTML('beforeend', confetti(36));
    await wait(1600); if (skip) return;
    // 3) Verwandlung zur GOAT-Karte
    if (becomesGoat) {
      say('… und wird zum GOAT 🐐'); title.textContent = 'Ein neuer GOAT ist geboren';
      await tap('👆 Tippen – die Verwandlung beginnt');
      if (skip) return;
      await transform(dc, w, 'goat', '★ Amtierender GOAT ★', 'to-goat');
      say(`🐐 ${dname(w)} ist der neue GOAT!`, true);
      await wait(1800); if (skip) return;
    } else if (defended) {
      say('Titel verteidigt – der GOAT bleibt der GOAT 🐐', true); title.textContent = 'Titel verteidigt!';
      await wait(1800); if (skip) return;
    }
    // 4) Der alte GOAT wird zur Icon-Karte
    if (ex) {
      await tap('👆 Tippen zum Weiter');
      if (skip) return;
      await dc.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-60px) scale(.4)', opacity: 0 }], { duration: 500, easing: 'ease-in', fill: 'forwards' }).finished;
      title.textContent = 'Das Ende einer Ära';
      say(`Die Ära von ${dname(ex)} endet …`);
      stage.innerHTML = card(ex, 'goat', '★ Ehemaliger GOAT ★', 'open special ex');
      dc = stage.querySelector('.dc3');
      dc.animate([{ transform: 'translateY(60px) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.2,1,.4,1)', fill: 'both' });
      if (!skip) SFX.place();
      await wait(1800); if (skip) return;
      await transform(dc, ex, exTier, exTier === 'icon' ? '★★★ Icon-Legende ★★★' : CARD_TYPES[exTier].name, 'to-icon');
      say(exTier === 'icon' ? `${dname(ex)} wird zur Icon-Legende` : `${dname(ex)} ist jetzt ${CARD_TYPES[exTier].name}`, true);
      await wait(1800); if (skip) return;
    }
    await tap('👆 Tippen zum Abschluss');
    if (skip) return;
    finish(); SFX.fanfare();
  })();
}

// ================================================================ Demo-Daten
async function seedDemo() {
  if (!DEMO) return;
  if (!confirm('Beispieldaten laden? (Demo-Admin Ean, Passwort demo + 9 Spieler + 3 Turniere)')) return;
  await run(async () => {
    try { await db.register({ username: 'Ean', password: 'demo', name: 'Ean', birthdate: '1998-05-14' }); }
    catch { await db.login('Ean', 'demo'); }
    const ids = [S.me.uid];
    for (const n of ['Luca', 'Jonas', 'Max', 'Tim', 'Felix', 'Noah', 'Ben', 'Paul', 'Leon']) ids.push(await db.createGuest({ name: n }));
    const r = () => Math.floor(Math.random() * 5);
    const play = (t, filter, start) => {
      let k = 0;
      for (;;) {
        const m = B.allMatches(t).find(x => B.isPlayable(x) && !B.isPlayed(x) && filter(x));
        if (!m) break;
        B.setResult(t, m.id, { s1: r(), s2: r(), pen1: 5, pen2: 4 });
        B.findMatch(t, m.id).playedAt = start + (k++) * 25 * 60e3;
      }
    };
    const day = 864e5;
    const t0 = buildManual('Goatcup #1', new Date(Date.now() - 120 * day).toISOString().slice(0, 10), ids.slice(0, 6), { [ids[2]]: 1, [ids[0]]: 2, [ids[4]]: 3 });
    await db.saveTournament(t0);
    const t1 = B.createTournament({ name: 'Goatcup #2', players: B.shuffle(ids.slice(0, 6)), thirdPlace: true, format: 'ko' });
    t1.createdAt = Date.now() - 21 * day; play(t1, () => true, t1.createdAt); t1.finishedAt = t1.createdAt + 4 * 3600e3;
    await db.saveTournament(t1);
    const t2 = B.createTournament({ name: 'Goatcup #3', players: B.shuffle(ids), thirdPlace: true, format: 'groups', groups: 2, advance: 2 });
    t2.createdAt = Date.now() - 2 * 3600e3;
    let cnt = 0; play(t2, m => m.round === 'g' && cnt++ < 14, t2.createdAt);
    const nx = B.allMatches(t2).find(x => B.isPlayable(x) && !B.isPlayed(x));
    if (nx) { nx.when = new Date(Date.now() + 3600e3).toISOString().slice(0, 16); nx.note = 'Konsole 1 · 6 Minuten Halbzeit'; }
    await db.saveTournament(t2);
  }, 'Beispieldaten geladen – du bist als Admin Ean angemeldet');
  location.hash = '#/';
}

// ================================================================ Router
const routes = { lecup: pageLeCup, '': pageHome, turniere: pageTurniere, turnier: pageTurnier, spieler: null, spiele: pageSpiele, profil: pageProfil, neu: pageNeu };

// ---------------------------------------------------------------- Storys von Le Cup (wie bei Instagram): 24 Stunden sichtbar, danach weg
// Posten dürfen nur Admins und Jean-Remy Cornemuse. Die Story hängt am Le-Cup-Profilbild (Ring), nicht an einzelnen Spielern.
// Meta-Daten in „stories“ (uid = wer gepostet hat, at, exp, t = Text, bg = Hintergrund, img = Bild-ID, r), das Bild einzeln in „storybilder“.
const ST_BG = { g: 'linear-gradient(160deg,#0b3d24,#07f468)', n: 'linear-gradient(160deg,#0a1a3d,#1e63ff)', r: 'linear-gradient(160deg,#3d0a14,#ff3040)', p: 'linear-gradient(160deg,#2a0b3d,#b43dff)', k: 'linear-gradient(160deg,#111,#3a3a3a)' };
const ST_DUR = 6000;
const stSeenKey = () => `goatcup-st-${myUid() || 'gast'}`;
const stSeen = () => { try { return new Set(JSON.parse(localStorage.getItem(stSeenKey()) || '[]')); } catch { return new Set(); } };
const stMarkSeen = id => { const s = stSeen(); if (s.has(id)) return; s.add(id); try { localStorage.setItem(stSeenKey(), JSON.stringify([...s].slice(-300))); } catch {} };
let stCache = { src: null, at: 0, list: [] };
// aktive Storys (älteste zuerst), alle 30 s neu berechnet, damit abgelaufene verschwinden
function stList() {
  if (stCache.src === S.stories && Date.now() - stCache.at < 30000) return stCache.list;
  const now = Date.now(), list = (S.stories || []).filter(s => s.exp > now).sort((a, b) => a.at - b.at);
  stCache = { src: S.stories, at: now, list }; return list;
}
const stUnseen = () => { const seen = stSeen(); return stList().some(s => !seen.has(s.id)); };
// Le-Cup-Profilbild: mit Ring, solange es eine Story gibt (grün = neu, grau = gesehen); Antippen öffnet sie
function igAv(cls = '') {
  const on = S.stories && stList().length;
  return `<span class="ig-av ${cls}${on ? ` st-on${stUnseen() ? '' : ' seen'}` : ''}"${on ? ' data-stl role="button" tabindex="0" aria-label="Le-Cup-Story ansehen"' : ' aria-hidden="true"'}>${lcPbIn()}</span>`;
}
// Profilbild der Le-Cup-Seite: liegt als Bild „lcpb“ in „lecupbilder“, wird einmal geladen und nach dem Zeichnen eingesetzt
// (nicht ins HTML geschrieben – es steht an vielen Stellen, das hielte jedes Neuzeichnen auf)
let LCPB;   // undefined = noch nicht geladen, '' = keins, sonst Daten-URL
const lcPbIn = () => `<span>🎙️${LCPB ? '<img class="ig-pb" alt="">' : ''}</span>`;
const lcPbFill = root => root?.querySelectorAll('img.ig-pb').forEach(i => { if (LCPB) i.src = LCPB; });
function lcPbLoad() {
  if (LCPB !== undefined) return; LCPB = '';
  Promise.resolve(db.getLcImg('lcpb')).then(d => { LCPB = /^data:image\//.test(d || '') ? d : ''; if (LCPB) render(false); }).catch(() => {});
}
function lcPbEdit() {
  if (!canEditLeCup()) return;
  showModal(`<h2>Profilbild von Le Cup</h2><div class="pb-ed"><span class="ig-av pb-big">${lcPbIn()}</span>
    <p class="hint center">Erscheint im Profilkopf, an jedem Beitrag, in Storys und Mitteilungen.</p>
    <div class="btn-row center"><button type="button" class="btn" id="pb-pick">📷 Foto wählen</button>${LCPB ? '<button type="button" class="btn ghost" id="pb-del">Entfernen</button>' : ''}</div></div>`, root => {
    lcPbFill(root);
    root.querySelector('#pb-pick').onclick = () => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true; document.body.appendChild(inp);
      inp.addEventListener('cancel', () => inp.remove());
      inp.onchange = async () => {
        const f = inp.files[0]; inp.remove(); if (!f) return;
        const url = URL.createObjectURL(f), out = await openCropper(url); URL.revokeObjectURL(url); if (!out) return;
        if (await run(() => db.saveLcImg('lcpb', 'profil', out), 'Profilbild gespeichert')) { LCPB = out; closeModal(); render(false); }
      };
      inp.click();
    };
    root.querySelector('#pb-del')?.addEventListener('click', async () => {
      if (!confirm('Profilbild entfernen? Dann erscheint wieder das Mikrofon.')) return;
      if (await run(() => db.delLcImg('lcpb'), 'Profilbild entfernt')) { LCPB = ''; closeModal(); render(false); }
    });
  });
}

// --- Story ansehen: Vollbild, Fortschrittsbalken, tippen rechts/links = weiter/zurück, gedrückt halten = Pause
function stOpen() {
  let list = stList(); if (!list.length) return;
  let si = Math.max(0, list.findIndex(s => !stSeen().has(s.id))), t0 = 0, left = ST_DUR, timer = 0, paused = false;
  const from = document.activeElement, el = document.createElement('div');
  el.className = 'st-view'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Le-Cup-Story');
  document.body.appendChild(el); document.body.classList.add('noscroll'); pageInert(true);
  const close = () => { clearTimeout(timer); el.remove(); document.body.classList.remove('noscroll'); pageInert(false); removeEventListener('keydown', key, true); removeEventListener('hashchange', close); if (from?.isConnected) from.focus({ preventScroll: true }); render(false); };
  const go = d => { si += d; if (si >= list.length) return close(); if (si < 0) si = 0; show(); };
  const run = ms => { clearTimeout(timer); t0 = performance.now(); left = ms; timer = setTimeout(() => go(1), ms); const b = el.querySelector('.st-bars i.on b'); if (b) { b.style.transition = `transform ${ms}ms linear`; b.style.transform = 'scaleX(1)'; } };
  const pause = on => {
    if (on === paused) return; paused = on; const b = el.querySelector('.st-bars i.on b');
    if (on) { clearTimeout(timer); left -= performance.now() - t0; if (b) { const w = getComputedStyle(b).transform; b.style.transition = 'none'; b.style.transform = w; } }
    else run(left);
  };
  function show() {
    const s = list[si];
    stMarkSeen(s.id);
    el.innerHTML = `<div class="st-frame${s.img ? '' : ' txt'}" style="${s.img ? '' : `background:${ST_BG[s.bg] || ST_BG.g}`}">
      <div class="st-bars">${list.map((x, k) => `<i class="${k < si ? 'done' : k === si ? 'on' : ''}"><b></b></i>`).join('')}</div>
      <div class="st-head"><span class="ig-av sm">${lcPbIn()}</span><b>lecup ${IG_FLAG}</b><small>${igAgo(s.at)}</small>
        ${canEditLeCup() ? '<button type="button" class="st-del" aria-label="Story löschen">🗑</button>' : ''}<button type="button" class="st-x" aria-label="Schließen">✕</button></div>
      ${s.img ? '<img class="st-img" alt="Le-Cup-Story" draggable="false">' : ''}
      ${s.t ? `<p class="st-t${s.img ? ' cap' : ''}">${igText(s.t)}</p>` : ''}
      <button type="button" class="st-tap prev" aria-label="Vorherige Story"></button><button type="button" class="st-tap next" aria-label="Nächste Story"></button></div>`;
    lcPbFill(el);
    const img = el.querySelector('.st-img');
    const start = () => { requestAnimationFrame(() => requestAnimationFrame(() => { if (!paused) run(ST_DUR); })); };
    if (img) stImg(s.img).then(src => { if (!el.isConnected || list[si] !== s) return; if (src) { img.onload = start; img.src = src; } else start(); }); else start();
    if (list[si + 1]?.img) stImg(list[si + 1].img);   // nächste schon laden
    el.querySelector('.st-x').onclick = close;
    el.querySelector('.st-tap.prev').onclick = () => go(-1);
    el.querySelector('.st-tap.next').onclick = () => go(1);
    el.querySelector('.st-del')?.addEventListener('click', async () => {
      pause(true); if (!confirm('Diese Story löschen?')) return pause(false);
      if (await run2(() => db.delStory(s), 'Story gelöscht')) { list = list.filter(x => x !== s); if (!list.length) return close(); si = Math.min(si, list.length - 1); paused = false; show(); }
    });
    el.querySelector('.st-x').focus({ preventScroll: true });
  }
  // gedrückt halten = Pause, nach unten wischen = schließen
  let y0 = null, held = 0;
  el.addEventListener('pointerdown', e => { if (e.target.closest('.st-x,.st-del')) return; y0 = e.clientY; held = setTimeout(() => pause(true), 180); });
  el.addEventListener('pointerup', e => { clearTimeout(held); const dy = y0 == null ? 0 : e.clientY - y0; y0 = null; if (dy > 90) return close(); if (paused) { e.preventDefault(); setTimeout(() => pause(false), 0); } }, true);
  el.addEventListener('click', e => { if (paused) { e.stopPropagation(); e.preventDefault(); } }, true);
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
  addEventListener('keydown', key, true); addEventListener('hashchange', close);
  show();
}
const run2 = (fn, ok) => run(fn, ok);
const stImgs = new Map();
const stImg = id => { if (!stImgs.has(id)) stImgs.set(id, Promise.resolve(db.getStoryImg(id)).then(d => /^data:image\//.test(d || '') ? d : null).catch(() => null)); return stImgs.get(id); };

// --- Story erstellen (nur Le Cup): Foto (mit Text) oder nur Text auf Farbe
function stCreate() {
  if (!canEditLeCup()) return toast('Storys postet nur Le Cup.', 'err');
  const D = { src: null, r: 1, t: '', bg: 'g' };
  showModal(`<h2>Neue Le-Cup-Story</h2>
    <div class="st-new"><div class="st-prev" id="st-prev"></div>
      <div class="st-new-c">
        <button type="button" class="btn ghost block" id="st-pic">📷 Foto wählen</button>
        <label class="field"><span>Text <small>(optional)</small></span><textarea id="st-t" rows="3" maxlength="200" placeholder="Was gibt's Neues?"></textarea></label>
        <div class="field"><span>Hintergrund <small>(für Storys ohne Foto)</small></span><div class="st-bgs">${Object.keys(ST_BG).map(k => `<button type="button" data-bg="${k}" style="background:${ST_BG[k]}" aria-label="Hintergrund ${k}" aria-pressed="${k === D.bg}"></button>`).join('')}</div></div>
        <p class="hint">Die Story ist 24 Stunden lang am Le-Cup-Profilbild zu sehen und löscht sich dann von selbst. Alle Spieler bekommen eine Mitteilung an der 🔔 Glocke.</p>
        <button type="button" class="btn block" id="st-go">Story teilen</button></div></div>`, root => {
    const prev = () => {
      const p = root.querySelector('#st-prev');
      p.style.background = D.src ? '#000' : ST_BG[D.bg];
      p.innerHTML = `${D.src ? `<img src="${D.src}" alt="Vorschau">` : ''}${D.t ? `<p class="st-t${D.src ? ' cap' : ''}">${igText(D.t)}</p>` : D.src ? '' : '<p class="st-t muted">Foto wählen oder Text schreiben</p>'}`;
      root.querySelectorAll('[data-bg]').forEach(b => b.setAttribute('aria-pressed', b.dataset.bg === D.bg));
      root.querySelector('#st-pic').textContent = D.src ? '📷 Anderes Foto' : '📷 Foto wählen';
    };
    prev();
    root.querySelector('#st-t').oninput = e => { D.t = e.target.value; prev(); };
    root.querySelectorAll('[data-bg]').forEach(b => b.onclick = () => { D.bg = b.dataset.bg; prev(); });
    root.querySelector('#st-pic').onclick = () => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true; document.body.appendChild(inp);
      inp.addEventListener('cancel', () => inp.remove());
      inp.onchange = async () => { const f = inp.files[0]; inp.remove(); if (!f) return; try { const { src, r } = await liPrepare(f); D.src = src; D.r = r; prev(); } catch (e) { toast(errMsg(e), 'err'); } };
      inp.click();
    };
    root.querySelector('#st-go').onclick = async e => {
      const t = D.t.trim(), b = e.currentTarget; if (!D.src && !t) return toast('Bitte ein Foto wählen oder einen Text schreiben.', 'err');
      b.disabled = true; b.textContent = '⏳ Wird geteilt …';
      const at = Date.now();
      if (await run(() => db.addStory({ uid: myUid(), at, exp: at + 864e5, t: t.slice(0, 200), bg: D.bg, r: +(+D.r || 1).toFixed(4) }, D.src), 'Story geteilt ✨')) closeModal();
      else { b.disabled = false; b.textContent = 'Story teilen'; }
    };
  });
}
document.addEventListener('click', e => {
  const n = e.target.closest('[data-stnew]'); if (n && app.contains(n)) { e.preventDefault(); return stCreate(); }
  if (PB_LP && e.target.closest('.ig-pbw')) { PB_LP = false; e.preventDefault(); e.stopPropagation(); return; }   // nach langem Drücken kein Öffnen
  const m = e.target.closest('[data-pbmenu], .ig-pbw .ig-av:not([data-stl])'); if (m && app.contains(m)) { e.preventDefault(); e.stopPropagation(); return pbMenu(m.closest('.ig-pbw')); }
  const t = e.target.closest('[data-stl]'); if (t && app.contains(t)) { e.preventDefault(); e.stopPropagation(); return stOpen(); }
}, true);
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-stl]')) { e.preventDefault(); stOpen(); } });

// ---------------------------------------------------------------- Mitteilungen: @-Erwähnungen in Le-Cup-Kommentaren
// „Gelesen bis“ merkt sich jedes Gerät selbst (localStorage), deshalb braucht es dafür keine Datenbank-Regeln.
const nfKey = () => `goatcup-nf-${myUid()}`;
const nfSeen = () => { try { return +localStorage.getItem(nfKey()) || 0; } catch { return 0; } };
const nfNorm = t => String(t || '').toLowerCase().replace(/\s+/g, '');
// Einträge: Erwähnungen (immer), neue Storys anderer Spieler (solange sichtbar), neue Le-Cup-Beiträge (letzte 7 Tage)
function nfList() {
  const me = myUid(), u = me && S.users[me]; if (!u) return [];
  const names = new Set([nfNorm(dname(u)), nfNorm(u.username)].filter(Boolean)), out = [];
  for (const c of S.comments || []) {
    const I = lcById(c.iid), w = S.users[c.uid];
    if (c.uid === me || !w || !I || ![...String(c.t || '').matchAll(/@([^\s@]{1,30})/g)].some(m => names.has(nfNorm(m[1]).replace(/[.,!?:;)]+$/, '')))) continue;
    out.push({ at: c.at || 0, u: w, href: `#/lecup/${I.id}/kommentare`, html: `<b>${esc(dname(w))}</b> hat dich in einem Kommentar zu „${esc(lcTitle(I))}“ erwähnt: <q>${igText(c.t)}</q>` });
  }
  const sl = S.stories && !canEditLeCup() ? stList() : [];
  if (sl.length) { const last = sl[sl.length - 1]; out.push({ at: last.at, story: true, html: `<b>Le Cup</b> hat ${sl.length > 1 ? `${sl.length} Storys` : 'eine neue Story'} gepostet${last.t ? `: <q>${igText(last.t)}</q>` : '.'}` }); }
  const week = Date.now() - 7 * 864e5;
  for (const I of lcAll()) if ((I.createdAt || 0) > week && !canEditLeCup())
    out.push({ at: I.createdAt, post: true, href: `#/lecup/${I.id}`, html: `Neuer Beitrag in <b>Le Cup</b>: „${esc(lcTitle(I))}“` });
  return out.sort((a, b) => b.at - a.at).slice(0, 40);
}
function nfChrome() {
  document.querySelector('.tabbar a[data-k="lecup"]')?.classList.toggle('st-dot', !!(S.stories && stUnseen()));
  const b = document.getElementById('nf-btn'); if (!b) return;
  const show = !!myUid(); b.hidden = !show; if (!show) return;
  const n = nfList().filter(x => x.at > nfSeen()).length;
  b.innerHTML = `${igSvg('<path d="M6 9a6 6 0 0 1 12 0c0 4.5 2 6.5 2 6.5H4S6 13.5 6 9M10 19.5a2 2 0 0 0 4 0"/>')}${n ? `<b>${n > 9 ? '9+' : n}</b>` : ''}`;
  b.setAttribute('aria-label', n ? `Mitteilungen, ${n} neu` : 'Mitteilungen');
}
function nfOpen() {
  const list = nfList(), seen = nfSeen();
  showModal(`<h2>Mitteilungen</h2>${list.length ? `<div class="nf-list">${list.map((x, k) => {
      const pic = x.post || x.story ? `<span class="ig-av nf-av" aria-hidden="true">${lcPbIn()}</span>` : avatar(x.u, 'sm'), body = `${pic}<span>${x.html}<small>${igAgo(x.at)}</small></span>`, cls = `nf-it${x.at > seen ? ' new' : ''}`;
      return x.story ? `<button type="button" class="${cls}" data-nfst>${body}</button>` : `<a class="${cls}" href="${x.href}">${body}</a>`; }).join('')}</div>`
    : '<p class="hint">Noch keine Mitteilungen. Hier erscheinen neue Beiträge, neue Storys und wenn dich jemand mit @Name erwähnt.</p>'}`,
  root => {
    lcPbFill(root);
    root.querySelectorAll('a.nf-it').forEach(a => a.addEventListener('click', () => closeModal()));
    root.querySelectorAll('[data-nfst]').forEach(b => b.onclick = () => { closeModal(); setTimeout(stOpen, 200); });
  });
  try { localStorage.setItem(nfKey(), String(Date.now())); } catch {}
  nfChrome();
}
document.addEventListener('click', e => { if (e.target.closest('#nf-btn')) nfOpen(); });

function renderChrome() {
  const [p] = location.hash.replace(/^#\/?/, '').split('/');
  const key = p === 'turnier' || p === 'neu' ? 'turniere' : p;
  document.querySelectorAll('.tabbar a').forEach(a => { const on = a.dataset.k === (key || 'home'); a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  const me = S.me ? (S.users[S.me.uid] || { id: S.me.uid, name: S.me.username }) : null;
  document.getElementById('me-btn').innerHTML = me ? avatar(me, 'sm') : '<span class="btn sm">Anmelden</span>';
  nfChrome();
  document.getElementById('demo-banner').hidden = !DEMO;
}

// Effekte nur laufen lassen, solange sie zu sehen sind
const animIO = globalThis.IntersectionObserver && new IntersectionObserver(l => l.forEach(x => x.target.classList.toggle('anim-off', !x.isIntersecting)), { rootMargin: '80px' });
let animT = 0;
function watchAnims() {
  clearTimeout(animT); animIO?.disconnect();
  if (animIO) animT = setTimeout(() => {   // erst nach dem Einblenden
    for (const el of new Set(document.getAnimations().filter(a => a.effect?.getTiming().iterations === Infinity).map(a => a.effect.target))) if (el && app.contains(el)) animIO.observe(el);
  }, 900);
}
// Was zuletzt gezeichnet wurde: gleiche Seite + gleiche Daten → nichts neu aufbauen; gleiche Seite + neue Daten → Einblendung nicht wiederholen
let drawn = null, drawnAt = 0;
function render(force = true) {
  if (!force) {
    if (LI.busy) return;   // gerade wird ein Bild verschoben
    const ae = document.activeElement;
    if (ae && ae !== document.body && ae.matches('input:not([type=checkbox]):not([type=file]),textarea,select') && !ae.closest('.ig-form') && (app.contains(ae) || modalEl.contains(ae))) return;
  }
  renderChrome();
  if (!S.ready) { app.innerHTML = '<div class="loading"><div class="spinner"></div></div>'; return; }
  const now = [location.hash, S.me?.uid, S.error, S.users, S.lecup, S.ff, S.bets, S.stories, ...S.tournaments], same = drawn && drawn[0] === location.hash;
  if (!force && same && !location.hash.startsWith('#/lecup') && now.length === drawn.length && now.every((x, i) => x === drawn[i])) return;
  if (force || !same) drawnAt = performance.now();
  drawn = now;
  app.style.setProperty('--ind', `${Math.round(drawnAt - performance.now())}ms`);
  // Kommentarfeld: Text und Cursor überstehen das Neuzeichnen (z. B. wenn jemand anderes gerade kommentiert)
  const cf = document.activeElement?.closest?.('.ig-form'), cin = cf && { f: cf.dataset.cform, v: cf.querySelector('input').value, s: cf.querySelector('input').selectionStart };
  const cars = same ? [...app.querySelectorAll('[data-car]')].map(e => [e.dataset.car, e.querySelector('.ig-track')?.scrollLeft || 0]) : [];
  const keep = same ? focusKey(document.activeElement) : null, open = same ? [...app.querySelectorAll('details')].map(d => [d.open, d.querySelector('summary')?.textContent]) : [];
  if (LCPB === undefined) lcPbLoad();
  ST = computeStats();
  CARDS = computeCards();
  const [p = '', arg] = location.hash.replace(/^#\/?/, '').split('/');
  let fn = routes[p] ?? pageHome;
  if (p === 'spieler') fn = arg ? pageSpielerDetail : pageSpieler;
  const out = fn(arg && decodeURIComponent(arg));
  const y = window.scrollY;
  app.innerHTML = (S.error ? `<div class="err-box">⚠️ ${esc(S.error)}</div>` : '') + (out.html ?? out);
  if (!force) app.querySelectorAll('details').forEach((d, i) => { if (open[i]?.[0] && open[i][1] === d.querySelector('summary')?.textContent) d.open = true; });
  out.mount?.();
  watchAnims();
  if (cin) { const i = app.querySelector(`[data-cform="${cin.f}"] input`); if (i) { i.value = cin.v; i.dispatchEvent(new Event('input')); i.focus({ preventScroll: true }); i.setSelectionRange(cin.s, cin.s); } }
  for (const [id, x] of cars) { const t = app.querySelector(`[data-car="${id}"] .ig-track`); if (t) t.scrollLeft = x; }
  if (!force) { window.scrollTo(0, y); focusBack(keep); }
}

window.addEventListener('hashchange', () => { closeModal(); render(); window.scrollTo(0, 0); });
document.addEventListener('click', e => {
  const m = e.target.closest('[data-match]');
  if (m) { e.preventDefault(); openMatch(m.dataset.t, m.dataset.match); }
});

render();
initDB(
  data => { S.users = data.users; S.tournaments = data.tournaments; S.lecup = data.lecup || null; S.ff = data.ff || null; S.bets = data.bets || []; S.reactions = data.reactions || null; S.comments = data.comments || null; S.stories = data.stories || null; S.error = data.error || null; S.ready = true; render(false); },
  me => { S.me = me; S.authReady = true; render(false); }
).catch(e => { S.ready = true; S.error = 'Datenbank konnte nicht geladen werden: ' + errMsg(e); render(); });
if (DEMO) window.__celebrate = (tid, before) => celebrate(S.tournaments.find(x => x.id === tid), before);   // nur Demo: Siegerehrung testen
