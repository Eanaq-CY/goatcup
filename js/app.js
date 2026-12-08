import { initDB, db, DEMO, errMsg } from './db.js';
import * as B from './bracket.js';

// ================================================================ State
const S = { users: {}, tournaments: [], me: null, ready: false, authReady: false, error: null };
let ST = {}; // berechnete Statistiken
const app = document.getElementById('app');
const modalEl = document.getElementById('modal');

// ================================================================ Helpers
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isAdmin = () => !!S.me?.isAdmin;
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
const sortedT = () => [...S.tournaments].sort((a, b) => b.createdAt - a.createdAt);

function championId() {
  const f = S.tournaments.filter(t => t.status === 'finished').sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0));
  return f[0]?.winner || null;
}

const CROWN = `<svg class="crown" viewBox="0 0 24 24" aria-label="Champion"><path d="M2 8.5l5 4 5-8 5 8 5-4-2.2 11H4.2z" fill="url(#gold)" stroke="#7a5200" stroke-width="1" stroke-linejoin="round"/><circle cx="12" cy="4" r="1.6" fill="#ffe27a"/><circle cx="2.2" cy="8.3" r="1.3" fill="#ffe27a"/><circle cx="21.8" cy="8.3" r="1.3" fill="#ffe27a"/></svg>`;
const TROPHY = `<svg viewBox="0 0 24 24" class="trophy"><path d="M7 3h10v3h3v2a4 4 0 0 1-4 4h-.4A5 5 0 0 1 13 14.9V17h3v3H8v-3h3v-2.1A5 5 0 0 1 8.4 12H8a4 4 0 0 1-4-4V6h3zm0 5V8H6a2 2 0 0 0 1 1.7zm10 0v1.7A2 2 0 0 0 18 8z" fill="url(#gold)"/></svg>`;

function avatar(u, size = 'md') {
  const champ = u && !u.preview && u.id === championId();
  const inner = u?.photo ? `<img src="${esc(u.photo)}" alt="" loading="lazy">` : `<span>${esc(initials(dname(u)))}</span>`;
  return `<span class="av av-${size}${u ? '' : ' av-none'}" style="--h:${hue(u?.id)}">${u ? inner : ''}${champ ? CROWN : ''}</span>`;
}

function toast(msg, type = '') {
  const el = document.getElementById('toast');
  el.textContent = msg; el.className = 'show ' + type;
  clearTimeout(toast.t); toast.t = setTimeout(() => el.className = '', 2800);
}

function showModal(html, mount) {
  modalEl.innerHTML = `<div class="modal-bg"></div><div class="modal-card" role="dialog"><button class="modal-x" aria-label="Schließen">✕</button>${html}</div>`;
  modalEl.classList.add('open');
  document.body.classList.add('noscroll');
  modalEl.querySelector('.modal-bg').onclick = closeModal;
  modalEl.querySelector('.modal-x').onclick = closeModal;
  mount?.(modalEl);
}
function closeModal() { modalEl.classList.remove('open'); modalEl.innerHTML = ''; document.body.classList.remove('noscroll'); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

async function run(fn, okMsg) {
  try { const r = await fn(); if (okMsg) toast(okMsg, 'ok'); return r ?? true; }
  catch (e) { console.error(e); toast(errMsg(e), 'err'); return false; }
}

function fileToAvatar(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const S2 = 320, c = document.createElement('canvas'); c.width = c.height = S2;
      const s = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, S2, S2);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => rej(new Error('Bild konnte nicht gelesen werden.'));
    img.src = url;
  });
}

// ================================================================ Statistiken
function computeStats() {
  const st = {};
  const g = id => st[id] ??= { id, tournaments: 0, titles: 0, second: 0, third: 0, played: 0, won: 0, lost: 0, gf: 0, ga: 0, history: [], matches: [] };
  for (const t of [...S.tournaments].sort((a, b) => a.createdAt - b.createdAt)) {
    for (const p of t.players) {
      const s = g(p); s.tournaments++;
      const pl = t.status === 'finished' ? t.placements?.[p] : null;
      if (pl === 1) s.titles++; else if (pl === 2) s.second++; else if (pl === 3) s.third++;
      s.history.push({ t, place: pl });
    }
    for (const m of t.matches) {
      if (!m.winner || !B.isPlayable(m)) continue;
      for (const [me, op, f, a] of [[m.p1, m.p2, m.s1, m.s2], [m.p2, m.p1, m.s2, m.s1]]) {
        const s = g(me); s.played++; m.winner === me ? s.won++ : s.lost++; s.gf += f; s.ga += a;
        s.matches.push({ t, m, op, win: m.winner === me });
      }
    }
  }
  return st;
}
const statOf = id => ST[id] || { tournaments: 0, titles: 0, second: 0, third: 0, played: 0, won: 0, lost: 0, gf: 0, ga: 0, history: [], matches: [] };

function allPlayedMatches() {
  const out = [];
  for (const t of S.tournaments) for (const m of t.matches) if (m.winner && B.isPlayable(m)) out.push({ t, m });
  return out.sort((a, b) => (b.m.playedAt || 0) - (a.m.playedAt || 0));
}

function ranking() {
  return Object.values(S.users).filter(u => !u.deleted).map(u => ({ u, s: statOf(u.id) }))
    .sort((a, b) => b.s.titles - a.s.titles || b.s.second - a.s.second || b.s.third - a.s.third || b.s.won - a.s.won || a.s.lost - b.s.lost || dname(a.u).localeCompare(dname(b.u)));
}

// ================================================================ Komponenten
function matchCard(t, m, lookup) {
  if (m.bye) {
    const u = lookup(m.winner);
    return `<div class="match bye"><div class="row win">${avatar(u, 'xs')}<span class="nm">${esc(dname(u))}</span><span class="sc">✓</span></div><div class="row free"><span class="nm">Freilos</span></div></div>`;
  }
  const row = (p, s, pen) => {
    const u = p ? lookup(p) : null;
    const cls = m.winner ? (m.winner === p ? 'win' : 'lose') : '';
    return `<div class="row ${cls}">${p ? avatar(u, 'xs') : '<span class="av av-xs av-none"></span>'}<span class="nm">${p ? esc(dname(u)) : '<i>offen</i>'}</span><span class="sc">${s ?? ''}${pen != null ? `<small>(${pen})</small>` : ''}</span></div>`;
  };
  const live = !m.winner && B.isPlayable(m);
  const meta = m.when && !m.winner ? `<div class="mwhen">📅 ${esc(fmtWhen(m.when))}</div>` : '';
  const attrs = t.preview ? '' : `data-t="${t.id}" data-match="${m.id}"`;
  return `<button class="match${live ? ' live' : ''}" ${attrs}>${meta}${row(m.p1, m.s1, m.pen1)}${row(m.p2, m.s2, m.pen2)}</button>`;
}

function bracketHTML(t, lookup = userById) {
  let h = '<div class="bracket-scroll"><div class="bracket">';
  for (let r = 0; r < t.rounds; r++) {
    h += `<div class="round${r === t.rounds - 1 ? ' final' : ''}"><div class="round-title">${B.roundName(t, r)}</div><div class="round-matches">`;
    for (const m of t.matches.filter(x => x.round === r)) h += `<div class="m-wrap">${matchCard(t, m, lookup)}</div>`;
    h += '</div></div>';
  }
  const w = t.winner ? lookup(t.winner) : null;
  h += `<div class="round champ-col"><div class="round-title">Champion</div><div class="round-matches"><div class="m-wrap">
    <div class="champ-card${w ? ' has' : ''}">${w ? avatar(w, 'lg') + `<b>${esc(dname(w))}</b>` : TROPHY + '<b>?</b>'}</div></div></div></div>`;
  h += '</div></div>';
  const p3 = t.matches.find(m => m.round === 'p3');
  if (p3 && !p3.na) h += `<div class="p3"><div class="round-title">🥉 Spiel um Platz 3</div>${matchCard(t, p3, lookup)}</div>`;
  return h;
}

function matchRow({ t, m }) {
  const a = userById(m.p1), b = userById(m.p2);
  const pens = m.pen1 != null ? `<small>n.E. ${m.pen1}:${m.pen2}</small>` : '';
  const when = m.playedAt ? fmtDate(m.playedAt) : (m.when ? fmtWhen(m.when) : '');
  return `<button class="mrow" data-t="${t.id}" data-match="${m.id}">
    <div class="mrow-meta"><span>${esc(t.name)} · ${B.roundName(t, m.round)}</span><span>${esc(when)}</span></div>
    <div class="mrow-main">
      <span class="side l${m.winner === m.p1 ? ' w' : ''}"><span class="nm">${esc(dname(a))}</span>${avatar(a, 'sm')}</span>
      <span class="score">${m.winner ? `${m.s1}<i>:</i>${m.s2}` : '<em>vs</em>'}${pens}</span>
      <span class="side r${m.winner === m.p2 ? ' w' : ''}">${avatar(b, 'sm')}<span class="nm">${esc(dname(b))}</span></span>
    </div></button>`;
}

function tournamentCard(t) {
  const w = t.winner ? userById(t.winner) : null;
  const done = t.matches.filter(m => m.winner && B.isPlayable(m)).length;
  const total = t.matches.filter(m => !m.bye && !m.na).length;
  return `<a class="tcard" href="#/turnier/${t.id}">
    <div class="tcard-top"><b>${esc(t.name)}</b><span class="pill ${t.status}">${t.status === 'finished' ? 'Beendet' : 'Läuft'}</span></div>
    <div class="tcard-meta">${fmtDate(t.createdAt)} · ${t.players.length} Spieler</div>
    ${w ? `<div class="tcard-win">${avatar(w, 'sm')}<span>🏆 ${esc(dname(w))}</span></div>`
        : `<div class="progress"><div style="width:${total ? Math.round(done / total * 100) : 0}%"></div></div><div class="tcard-meta">${done}/${total} Spiele gespielt</div>`}
  </a>`;
}

const section = (title, body, extra = '') => `<section class="sec"><div class="sec-head"><h2>${title}</h2>${extra}</div>${body}</section>`;
const empty = (txt, btn = '') => `<div class="empty">${txt}${btn}</div>`;

function explainHTML(n) {
  const e = B.explain(n);
  return `<div class="explain">
    <div class="ex-stats"><div><b>${n}</b><span>Spieler</span></div><div><b>${e.size}</b><span>Plätze im Baum</span></div><div><b>${e.byes}</b><span>Freilose</span></div><div><b>${e.rounds}</b><span>Runden</span></div></div>
    <p>${e.byes === 0
      ? `Perfekt – ${n} ist eine Zweierpotenz, alle spielen schon in Runde 1.`
      : `Bei ${n} Spielern wird der Baum auf ${e.size} Plätze aufgefüllt. <b>${e.byes} Spieler ${e.byes === 1 ? 'bekommt' : 'bekommen'} ein Freilos</b> und ${e.byes === 1 ? 'zieht' : 'ziehen'} direkt in die 2. Runde ein. Freilose gehen an die ersten Plätze der Setzliste (z. B. Vorjahressieger) oder werden zufällig gelost.`}
      Insgesamt <b>${e.games} Spiele</b>${n >= 3 ? ' (+ Spiel um Platz 3)' : ''}.</p></div>`;
}

function previewTournament(ids, lookupNames) {
  const t = B.createTournament({ name: 'Vorschau', players: ids, thirdPlace: true });
  t.preview = true;
  return bracketHTML(t, lookupNames);
}

// ================================================================ Seiten
function pageHome() {
  const ts = sortedT();
  const running = ts.find(t => t.status === 'running');
  const cur = running || ts[0];
  const champ = championId() ? userById(championId()) : null;
  let h = `<section class="hero"><div class="hero-glow"></div>
    <div class="hero-in"><div class="kicker">⚽ FIFA-Turnier</div><h1>GOAT<span>CUP</span></h1><p>Wer ist der Greatest of All Time?</p></div></section>`;
  if (champ) {
    h += `<a class="champ-banner" href="#/spieler/${champ.id}">${avatar(champ, 'lg')}
      <div><small>Amtierender GOAT</small><b>${esc(dname(champ))}</b><span>${'🏆'.repeat(Math.min(statOf(champ.id).titles, 8))} ${statOf(champ.id).titles}× Champion</span></div></a>`;
  }
  if (!cur) {
    h += empty('<div class="big">🏟️</div>Noch kein Turnier gestartet.', isAdmin() ? '<a class="btn" href="#/neu">+ Turnier starten</a>' : '');
  } else {
    const next = running ? running.matches.filter(m => B.isPlayable(m) && !m.winner) : [];
    h += section(running ? `<span class="dot"></span>${esc(cur.name)}` : `Letztes Turnier: ${esc(cur.name)}`,
      bracketHTML(cur), `<a class="link" href="#/turnier/${cur.id}">Details →</a>`);
    if (next.length) h += section('Nächste Spiele', `<div class="list">${next.map(m => matchRow({ t: running, m })).join('')}</div>`);
  }
  const recent = allPlayedMatches().slice(0, 5);
  if (recent.length) h += section('Letzte Ergebnisse', `<div class="list">${recent.map(matchRow).join('')}</div>`, '<a class="link" href="#/spiele">Alle →</a>');
  const rk = ranking().filter(x => x.s.tournaments > 0).slice(0, 5);
  if (rk.length) h += section('Ewige Tabelle', rankTable(rk), '<a class="link" href="#/spieler">Alle →</a>');
  if (isAdmin() && cur) h += `<div class="center"><a class="btn" href="#/neu">+ Neues Turnier</a></div>`;
  return h;
}

function rankTable(rows) {
  return `<div class="rank">${rows.map((x, i) => `<a class="rank-row" href="#/spieler/${x.u.id}">
    <span class="pos">${i + 1}</span>${avatar(x.u, 'sm')}<span class="nm">${esc(dname(x.u))}</span>
    <span class="r-stats"><span title="Titel">🏆${x.s.titles}</span><span title="2. Plätze">🥈${x.s.second}</span><span title="3. Plätze">🥉${x.s.third}</span><span class="wl">${x.s.won}-${x.s.lost}</span></span></a>`).join('')}</div>`;
}

let calcN = 7;
function pageTurniere() {
  const ts = sortedT();
  let h = `<div class="page-head"><h1>Turniere</h1>${isAdmin() ? '<a class="btn sm" href="#/neu">+ Neu</a>' : ''}</div>`;
  h += ts.length ? `<div class="tgrid">${ts.map(tournamentCard).join('')}</div>` : empty('Noch keine Turniere.');
  const ids = Array.from({ length: calcN }, (_, i) => `#${i + 1}`);
  const lk = id => ({ id: id + 'x', name: `Spieler ${id.slice(1)}`, preview: true });
  h += section('Turnierbaum-Rechner', `
    <div class="stepper"><button class="btn ghost" id="calc-minus">−</button><div><b>${calcN}</b><span>Spieler</span></div><button class="btn ghost" id="calc-plus">+</button></div>
    ${explainHTML(calcN)}${previewTournament(ids, lk)}`);
  return { html: h, mount() {
    document.getElementById('calc-minus').onclick = () => { calcN = Math.max(2, calcN - 1); render(); };
    document.getElementById('calc-plus').onclick = () => { calcN = Math.min(64, calcN + 1); render(); };
  } };
}

function pageTurnier(id) {
  const t = S.tournaments.find(x => x.id === id);
  if (!t) return empty('Turnier nicht gefunden.', '<a class="btn" href="#/turniere">Zur Übersicht</a>');
  const pl = Object.entries(t.placements || {}).sort((a, b) => a[1] - b[1]);
  let h = `<div class="page-head"><div><h1>${esc(t.name)}</h1><div class="sub">${fmtDate(t.createdAt)} · ${t.players.length} Spieler · <span class="pill ${t.status}">${t.status === 'finished' ? 'Beendet' : 'Läuft'}</span></div></div></div>`;
  h += `<p class="hint">Tippe auf ein Spiel für Infos${isAdmin() ? ' oder um das Ergebnis einzutragen' : ''}.</p>`;
  h += bracketHTML(t);
  if (pl.length) h += section('Platzierungen', `<div class="rank">${pl.map(([uid, p]) => {
    const u = userById(uid);
    return `<a class="rank-row" href="#/spieler/${uid}"><span class="pos">${medal(p) || p + '.'}</span>${avatar(u, 'sm')}<span class="nm">${esc(dname(u))}</span><span class="r-stats">${placeLabel(p)}</span></a>`;
  }).join('')}</div>`);
  const played = t.matches.filter(m => m.winner && B.isPlayable(m)).sort((a, b) => (b.playedAt || 0) - (a.playedAt || 0));
  if (played.length) h += section('Gespielte Partien', `<div class="list">${played.map(m => matchRow({ t, m })).join('')}</div>`);
  if (isAdmin()) h += section('Admin', `<div class="btn-row"><button class="btn ghost" id="t-rename">✏️ Umbenennen</button><button class="btn danger" id="t-del">🗑️ Turnier löschen</button></div>`);
  return { html: h, mount() {
    if (!isAdmin()) return;
    document.getElementById('t-rename').onclick = async () => {
      const n = prompt('Neuer Name:', t.name); if (!n?.trim()) return;
      await run(() => db.saveTournament({ ...structuredClone(t), name: n.trim() }), 'Gespeichert');
    };
    document.getElementById('t-del').onclick = async () => {
      if (!confirm(`"${t.name}" wirklich endgültig löschen? Alle Ergebnisse gehen verloren.`)) return;
      if (await run(() => db.deleteTournament(t.id), 'Turnier gelöscht')) location.hash = '#/turniere';
    };
  } };
}

function pageSpieler() {
  const rk = ranking();
  let h = `<div class="page-head"><h1>Spieler</h1>${isAdmin() ? '<button class="btn sm" id="add-guest">+ Spieler</button>' : ''}</div>`;
  h += rk.length ? `<div class="pgrid">${rk.map(({ u, s }) => `<a class="pcard" href="#/spieler/${u.id}">
    ${avatar(u, 'lg')}<b>${esc(dname(u))}${isBirthday(u.birthdate) ? ' 🎂' : ''}</b>
    <span class="sub">${u.birthdate ? age(u.birthdate) + ' Jahre' : (u.guest ? 'Gastspieler' : '&nbsp;')}</span>
    <div class="pc-stats"><span>🏆 ${s.titles}</span><span>${s.played} Spiele</span></div></a>`).join('')}</div>`
    : empty('Noch keine Spieler. Registriert euch unter „Profil“!');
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
  const rate = s.played ? Math.round(s.won / s.played * 100) : 0;
  const diff = s.gf - s.ga;
  let h = `<div class="profile-head">${avatar(u, 'xl')}
    <h1>${esc(dname(u))}${isBirthday(u.birthdate) ? ' 🎂' : ''}</h1>
    <div class="sub">${u.username ? '@' + esc(u.username) : 'Gastspieler'}${u.birthdate ? ` · ${fmtBirth(u.birthdate)} (${age(u.birthdate)} J.)` : ''}</div>
    ${s.titles ? `<div class="trophies">${'🏆'.repeat(Math.min(s.titles, 10))}</div>` : ''}
    ${isAdmin() || S.me?.uid === id ? `<button class="btn ghost sm" id="edit-p">✏️ Bearbeiten</button>` : ''}</div>`;
  h += `<div class="tiles">
    <div class="tile gold"><b>${s.titles}</b><span>Titel</span></div>
    <div class="tile"><b>${s.second}</b><span>2. Plätze</span></div>
    <div class="tile"><b>${s.third}</b><span>3. Plätze</span></div>
    <div class="tile"><b>${s.tournaments}</b><span>Turniere</span></div>
    <div class="tile"><b>${s.played}</b><span>Spiele</span></div>
    <div class="tile"><b>${s.won}<i>/</i>${s.lost}</b><span>Siege / Niederl.</span></div>
    <div class="tile"><b>${rate}%</b><span>Siegquote</span></div>
    <div class="tile"><b>${s.gf}:${s.ga}</b><span>Tore (${diff > 0 ? '+' : ''}${diff})</span></div></div>`;
  if (s.history.length) h += section('Turnier-Historie', `<div class="rank">${[...s.history].reverse().map(x => `
    <a class="rank-row" href="#/turnier/${x.t.id}"><span class="pos">${medal(x.place) || (x.place ? x.place + '.' : '⏳')}</span><span class="nm">${esc(x.t.name)}<small>${fmtDate(x.t.createdAt)}</small></span><span class="r-stats">${x.place ? placeLabel(x.place) : 'läuft'}</span></a>`).join('')}</div>`);
  const ms = [...s.matches].sort((a, b) => (b.m.playedAt || 0) - (a.m.playedAt || 0));
  h += section('Vergangene Spiele', ms.length ? `<div class="list">${ms.map(x => matchRow(x)).join('')}</div>` : empty('Noch keine Spiele.'));
  if (isAdmin()) h += section('Admin', `<button class="btn danger" id="del-p">🗑️ Spieler löschen</button>`);
  return { html: h, mount() {
    const e = document.getElementById('edit-p'); if (e) e.onclick = () => openProfileEditor(u);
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
    <label class="field inline"><span>Spieler</span><select id="sp-filter"><option value="">Alle Spieler</option>${opts}</select></label>`;
  h += list.length ? `<div class="list">${list.map(matchRow).join('')}</div>` : empty('Noch keine Spiele gespielt.');
  return { html: h, mount() { document.getElementById('sp-filter').onchange = e => { spieleFilter = e.target.value; render(); }; } };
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
  const h = `<div class="page-head"><h1>Mein Profil</h1>${isAdmin() ? '<span class="pill admin">👑 Admin</span>' : ''}</div>
    <div class="card">${profileForm(u)}<button class="btn block" id="pf-save">Speichern</button></div>
    <div class="btn-row center"><a class="btn ghost" href="#/spieler/${u.id}">Meine Statistik</a><button class="btn ghost" id="logout">Abmelden</button></div>
    ${DEMO ? `<div class="card demo-box"><b>🧪 Demo-Modus</b><div class="btn-row"><button class="btn ghost sm" id="seed">Beispieldaten laden</button><button class="btn ghost sm" id="wipe">Alles löschen</button></div></div>` : ''}`;
  return { html: h, mount() {
    mountProfileForm(app, u);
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
    ${u.photo ? '<button type="button" class="btn ghost sm" id="pf-rm">Foto entfernen</button>' : '<span class="sub">Tippe aufs Bild für ein Foto</span>'}</div>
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
  root.querySelector('#pf-file').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { photo = await fileToAvatar(f); preview(); } catch (err) { toast(err.message, 'err'); }
  };
  const rm = root.querySelector('#pf-rm'); if (rm) rm.onclick = () => { photo = ''; preview(); rm.remove(); };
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

// ---------------------------------------------------------------- Neues Turnier (Admin)
const NT = { sel: [], name: '', third: true, mode: 'random' };
function pageNeu() {
  if (!isAdmin()) return empty('Nur der Administrator kann Turniere starten.', '<a class="btn" href="#/profil">Anmelden</a>');
  const users = Object.values(S.users).sort((a, b) => dname(a).localeCompare(dname(b)));
  NT.sel = NT.sel.filter(id => S.users[id]);
  if (!NT.name) NT.name = `Goatcup #${S.tournaments.length + 1}`;
  const n = NT.sel.length;
  let h = `<div class="page-head"><h1>Neues Turnier</h1></div>
    <div class="card">
      <label class="field"><span>Name</span><input id="nt-name" value="${esc(NT.name)}" maxlength="40"></label>
      <div class="field"><span>Spieler auswählen <b class="count">${n} ausgewählt</b></span>
        <div class="chips">${users.map(u => {
          const i = NT.sel.indexOf(u.id);
          return `<button class="chip${i >= 0 ? ' on' : ''}" data-uid="${u.id}">${avatar(u, 'xs')}<span>${esc(dname(u))}</span>${i >= 0 ? `<em>${i + 1}</em>` : ''}</button>`;
        }).join('')}</div>
        <div class="btn-row"><button class="btn ghost sm" id="nt-all">Alle</button><button class="btn ghost sm" id="nt-none">Keine</button><button class="btn ghost sm" id="nt-guest">+ Gastspieler</button></div></div>
      <div class="field"><span>Auslosung</span><div class="seg">
        <button data-mode="random" class="${NT.mode === 'random' ? 'on' : ''}">🎲 Zufällig</button>
        <button data-mode="seed" class="${NT.mode === 'seed' ? 'on' : ''}">📋 Setzliste</button></div>
        <small class="sub">${NT.mode === 'seed' ? 'Reihenfolge der Auswahl = Setzliste. Nr. 1 bekommt zuerst ein Freilos.' : 'Paarungen und Freilose werden beim Start zufällig ausgelost.'}</small></div>
      <label class="switch"><input type="checkbox" id="nt-third"${NT.third ? ' checked' : ''}><span></span>Spiel um Platz 3</label>
    </div>`;
  if (n >= 2) {
    h += section('Vorschau', explainHTML(n) + (NT.mode === 'random' ? '<p class="hint">Vorschau in Auswahl-Reihenfolge – beim Start wird neu gemischt.</p>' : '') + previewTournament(NT.sel, id => ({ ...userById(id), preview: true })));
    h += `<button class="btn block big-btn" id="nt-start">🚀 Turnier starten</button>`;
  } else h += empty('Wähle mindestens 2 Spieler aus.');
  return { html: h, mount() {
    document.getElementById('nt-name').oninput = e => NT.name = e.target.value;
    app.querySelectorAll('[data-uid]').forEach(b => b.onclick = () => {
      const id = b.dataset.uid, i = NT.sel.indexOf(id);
      i >= 0 ? NT.sel.splice(i, 1) : NT.sel.push(id); render();
    });
    app.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { NT.mode = b.dataset.mode; render(); });
    document.getElementById('nt-all').onclick = () => { NT.sel = users.map(u => u.id); render(); };
    document.getElementById('nt-none').onclick = () => { NT.sel = []; render(); };
    document.getElementById('nt-guest').onclick = async () => {
      const nm = prompt('Name des Gastspielers:'); if (!nm?.trim()) return;
      const id = await run(() => db.createGuest({ name: nm.trim() }));
      if (id && id !== true) { NT.sel.push(id); render(); }
    };
    document.getElementById('nt-third').onchange = e => NT.third = e.target.checked;
    const st = document.getElementById('nt-start');
    if (st) st.onclick = async () => {
      if (S.tournaments.some(t => t.status === 'running') && !confirm('Es läuft noch ein Turnier. Trotzdem ein neues starten?')) return;
      const players = NT.mode === 'random' ? B.shuffle(NT.sel) : [...NT.sel];
      const t = B.createTournament({ name: NT.name.trim() || 'Goatcup', players, thirdPlace: NT.third });
      if (await run(() => db.saveTournament(t), 'Turnier gestartet! 🏆')) {
        NT.sel = []; NT.name = ''; location.hash = '#/turnier/' + t.id;
      }
    };
  } };
}

// ---------------------------------------------------------------- Spiel-Details
function openMatch(tid, mid) {
  const t = S.tournaments.find(x => x.id === tid); const m = t?.matches.find(x => x.id === mid);
  if (!m) return;
  const a = userById(m.p1), b = userById(m.p2), ready = B.isPlayable(m);
  const side = (u, p, cls) => `<div class="vs-side ${cls}">${u ? `<a href="#/spieler/${u.id}">${avatar(u, 'lg')}<b>${esc(dname(u))}</b></a>` : `${avatar(null, 'lg')}<b class="muted">offen</b>`}${m.winner && m.winner === p ? '<span class="pill finished">Sieger</span>' : ''}</div>`;
  const score = m.winner ? `<div class="vs-score">${m.s1}<i>:</i>${m.s2}${m.pen1 != null ? `<small>n.E. ${m.pen1}:${m.pen2}</small>` : ''}</div>` : '<div class="vs-score muted">vs</div>';
  let h = `<div class="m-head"><small>${esc(t.name)}</small><h2>${B.roundName(t, m.round)}</h2></div>
    <div class="vs">${side(a, m.p1, 'l')}${score}${side(b, m.p2, 'r')}</div>
    <div class="info">
      ${m.when ? `<div><span>📅 Termin</span><b>${esc(fmtWhen(m.when))}</b></div>` : ''}
      ${m.playedAt ? `<div><span>✅ Gespielt am</span><b>${fmtDate(m.playedAt)}</b></div>` : ''}
      ${!m.winner ? `<div><span>Status</span><b>${ready ? 'Bereit zum Anpfiff' : 'Wartet auf Vorrunde'}</b></div>` : ''}
      ${m.note ? `<div class="note"><span>📝 Info</span><b>${esc(m.note)}</b></div>` : ''}
      ${a && b ? h2h(m.p1, m.p2) : ''}
    </div>`;
  if (isAdmin()) {
    h += `<div class="admin-box"><h3>👑 Ergebnis eintragen</h3>
      <div class="score-in"><input type="number" inputmode="numeric" min="0" id="m-s1" value="${m.s1 ?? ''}" placeholder="0"${ready ? '' : ' disabled'}><i>:</i><input type="number" inputmode="numeric" min="0" id="m-s2" value="${m.s2 ?? ''}" placeholder="0"${ready ? '' : ' disabled'}></div>
      <div class="pen-in" id="m-pen" hidden><small>Elfmeterschießen</small><div class="score-in sm"><input type="number" inputmode="numeric" min="0" id="m-p1" value="${m.pen1 ?? ''}"><i>:</i><input type="number" inputmode="numeric" min="0" id="m-p2" value="${m.pen2 ?? ''}"></div></div>
      <label class="field"><span>Termin (optional)</span><input type="datetime-local" id="m-when" value="${esc(m.when || '')}"></label>
      <label class="field"><span>Info / Notiz (optional)</span><textarea id="m-note" rows="2" maxlength="300" placeholder="z. B. Teams: Real vs. Bayern">${esc(m.note || '')}</textarea></label>
      <div class="btn-row"><button class="btn" id="m-save">Speichern</button>${m.winner ? '<button class="btn danger ghost" id="m-clear">Ergebnis löschen</button>' : ''}</div></div>`;
  }
  showModal(h, root => {
    if (!isAdmin()) return;
    const $ = s => root.querySelector(s);
    const num = el => el.value === '' ? null : Math.max(0, parseInt(el.value, 10));
    const upd = () => { const x = num($('#m-s1')), y = num($('#m-s2')); $('#m-pen').hidden = !(x != null && x === y); };
    $('#m-s1').oninput = $('#m-s2').oninput = upd; upd();
    $('#m-save').onclick = async () => {
      const tt = structuredClone(t);
      const mm = tt.matches.find(x => x.id === mid);
      mm.when = $('#m-when').value; mm.note = $('#m-note').value.trim();
      const s1 = num($('#m-s1')), s2 = num($('#m-s2'));
      let resets = 0;
      try {
        if (s1 != null || s2 != null) {
          if (s1 == null || s2 == null) throw new Error('Bitte beide Tore eintragen.');
          resets = B.setResult(tt, mid, { s1, s2, pen1: num($('#m-p1')), pen2: num($('#m-p2')) });
        }
      } catch (e) { return toast(e.message, 'err'); }
      const wasDone = t.status === 'finished';
      if (await run(() => db.saveTournament(tt))) {
        closeModal();
        if (tt.status === 'finished' && !wasDone) celebrate(tt);
        else toast(resets ? `Gespeichert – ${resets} Folgespiel(e) zurückgesetzt` : 'Gespeichert ✓', 'ok');
      }
    };
    const c = $('#m-clear');
    if (c) c.onclick = async () => {
      if (!confirm('Ergebnis löschen? Folgespiele dieses Spielers werden ebenfalls zurückgesetzt.')) return;
      const tt = structuredClone(t); B.clearResult(tt, mid);
      if (await run(() => db.saveTournament(tt), 'Ergebnis gelöscht')) closeModal();
    };
  });
}

function h2h(p1, p2) {
  let w1 = 0, w2 = 0;
  for (const { m } of allPlayedMatches()) {
    if ((m.p1 === p1 && m.p2 === p2) || (m.p1 === p2 && m.p2 === p1)) m.winner === p1 ? w1++ : w2++;
  }
  return w1 + w2 ? `<div><span>⚔️ Direkter Vergleich</span><b>${w1} : ${w2}</b></div>` : '';
}

function celebrate(t) {
  const w = userById(t.winner);
  showModal(`<div class="celebrate"><div class="confetti">${Array.from({ length: 36 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i * 137) % 2600}ms"></i>`).join('')}</div>
    ${avatar(w, 'xl')}<h2>${esc(dname(w))}</h2><p>gewinnt <b>${esc(t.name)}</b>!</p><div class="big">🏆</div>
    <button class="btn block" id="cel-ok">Zum Turnier</button></div>`,
    root => root.querySelector('#cel-ok').onclick = () => { closeModal(); location.hash = '#/turnier/' + t.id; });
}

// ================================================================ Demo-Daten
async function seedDemo() {
  if (!DEMO) return;
  if (!confirm('Beispieldaten laden? (Demo-Admin Ean, Passwort demo + 7 Spieler + 2 Turniere)')) return;
  await run(async () => {
    try { await db.register({ username: 'Ean', password: 'demo', name: 'Ean', birthdate: '1998-05-14' }); }
    catch { await db.login('Ean', 'demo'); }
    const me = S.me.uid;
    const ids = [me];
    for (const n of ['Luca', 'Jonas', 'Max', 'Tim', 'Felix', 'Noah', 'Ben']) ids.push(await db.createGuest({ name: n }));
    const play = (t, maxRound, start) => {
      let k = 0;
      for (;;) {
        const m = t.matches.find(x => B.isPlayable(x) && !x.winner && (x.round === 'p3' ? maxRound >= 99 : x.round <= maxRound));
        if (!m) break;
        const s1 = Math.floor(Math.random() * 5), s2 = Math.floor(Math.random() * 5);
        const p1 = 5, p2 = 3 + Math.floor(Math.random() * 3) * (Math.random() < .5 ? 1 : -1);
        B.setResult(t, m.id, { s1, s2, pen1: p1, pen2: p2 === 5 ? 4 : p2 });
        m.playedAt = start + (k++) * 25 * 60e3;
      }
    };
    const day = 864e5;
    const t1 = B.createTournament({ name: 'Goatcup #1', players: B.shuffle(ids.slice(0, 6)), thirdPlace: true });
    t1.createdAt = Date.now() - 21 * day; play(t1, 99, t1.createdAt); t1.finishedAt = t1.createdAt + 4 * 3600e3;
    await db.saveTournament(t1);
    const t2 = B.createTournament({ name: 'Goatcup #2', players: B.shuffle(ids.slice(1)), thirdPlace: true });
    t2.createdAt = Date.now() - 2 * 3600e3; play(t2, 0, t2.createdAt);
    const nx = t2.matches.find(x => B.isPlayable(x) && !x.winner);
    if (nx) { nx.when = new Date(Date.now() + 3600e3).toISOString().slice(0, 16); nx.note = 'Konsole 1 · 6 Minuten Halbzeit'; }
    await db.saveTournament(t2);
  }, 'Beispieldaten geladen – du bist als Admin Ean angemeldet');
  location.hash = '#/';
}

// ================================================================ Router
const routes = { '': pageHome, turniere: pageTurniere, turnier: pageTurnier, spieler: null, spiele: pageSpiele, profil: pageProfil, neu: pageNeu };

function renderChrome() {
  const [p] = location.hash.replace(/^#\/?/, '').split('/');
  const key = p === 'turnier' || p === 'neu' ? 'turniere' : p;
  document.querySelectorAll('.tabbar a').forEach(a => a.classList.toggle('on', a.dataset.k === (key || 'home')));
  const me = S.me ? (S.users[S.me.uid] || { id: S.me.uid, name: S.me.username }) : null;
  document.getElementById('me-btn').innerHTML = me ? avatar(me, 'sm') : '<span class="btn sm">Anmelden</span>';
  document.getElementById('demo-banner').hidden = !DEMO;
}

function render(force = true) {
  if (!force) {
    const ae = document.activeElement;
    if (ae && ae !== document.body && ae.matches('input:not([type=checkbox]):not([type=file]),textarea,select') && (app.contains(ae) || modalEl.contains(ae))) return;
  }
  renderChrome();
  if (!S.ready) { app.innerHTML = '<div class="loading"><div class="spinner"></div></div>'; return; }
  ST = computeStats();
  const [p = '', arg] = location.hash.replace(/^#\/?/, '').split('/');
  let fn = routes[p] ?? pageHome;
  if (p === 'spieler') fn = arg ? pageSpielerDetail : pageSpieler;
  const out = fn(arg && decodeURIComponent(arg));
  const y = window.scrollY;
  app.innerHTML = (S.error ? `<div class="err-box">⚠️ ${esc(S.error)}</div>` : '') + (out.html ?? out);
  out.mount?.();
  if (!force) window.scrollTo(0, y);
}

window.addEventListener('hashchange', () => { closeModal(); render(); window.scrollTo(0, 0); });
document.addEventListener('click', e => {
  const m = e.target.closest('[data-match]');
  if (m) { e.preventDefault(); openMatch(m.dataset.t, m.dataset.match); }
});

render();
initDB(
  data => { S.users = data.users; S.tournaments = data.tournaments; S.error = data.error || null; S.ready = true; render(false); },
  me => { S.me = me; S.authReady = true; render(false); }
).catch(e => { S.ready = true; S.error = 'Datenbank konnte nicht geladen werden: ' + errMsg(e); render(); });
