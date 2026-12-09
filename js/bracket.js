// Turnier-Logik: drei Formate
//  ko     – K.-o. mit Quali-Runde (Baum wird auf 2er-Potenz aufgefüllt)
//  groups – Gruppenphase (jeder gegen jeden) + K.-o.  → nie ein Freilos
//  ll     – Lucky Loser: Runde 1 spielen alle, Sieger + knappste Verlierer → K.-o.  → nie ein Freilos

export const ROUND_NAMES = ['Finale', 'Halbfinale', 'Viertelfinale', 'Achtelfinale', 'Sechzehntelfinale'];
export const FORMATS = {
  groups: { name: 'Gruppen + K.-o.', icon: '🏟️', short: 'Jeder spielt in seiner Gruppe gegen jeden, die Besten kommen in den K.-o.-Baum. Kein Freilos.' },
  ll: { name: 'Lucky Loser', icon: '🍀', short: 'In Runde 1 spielen alle. Sieger + knappste Verlierer füllen den Baum. Kein Freilos.' },
  league: { name: 'Liga', icon: '📊', short: 'Jeder gegen jeden – wer am Ende oben steht, ist Champion. Wahlweise mit Hin- und Rückspiel. Kein Freilos.' },
  ko: { name: 'Turnierbaum (K.-o.)', icon: '🌳', short: 'Der klassische Turnierbaum: Wer verliert, ist raus. Perfekt bei 4, 8, 16 … Spielern, sonst gibt es eine kurze Quali-Runde.' },
};

export function nextPow2(n) { let s = 2; while (s < n) s *= 2; return s; }
export function prevPow2(n) { let s = 1; while (s * 2 <= n) s *= 2; return s; }

// 1 vs 8, 4 vs 5, 2 vs 7, 3 vs 6 ...
export function seedOrder(size) {
  let o = [1];
  while (o.length < size) { const m = o.length * 2 + 1; o = o.flatMap(s => [s, m - s]); }
  return o;
}

export function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
export function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const sameArr = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);
const binom2 = s => s * (s - 1) / 2;

function blank(id, round, idx) {
  return { id, round, idx, p1: null, p2: null, s1: null, s2: null, pen1: null, pen2: null,
    winner: null, bye: false, na: false, when: '', note: '', playedAt: null };
}

// ---------------------------------------------------------------- Abfragen
export const isPlayable = m => !!(m && m.p1 && m.p2 && !m.bye && !m.na);
export const isPlayed = m => isPlayable(m) && m.s1 != null && m.s2 != null;
export const isStage = m => m.round === 'g' || m.round === 'q' || m.round === 's';
export function stageMatches(t) {
  if (t.format === 'groups' || t.format === 'league') return t.groups.flatMap(g => g.matches);
  if (t.format === 'll' || t.format === 'single') return t.r1;
  return [];
}
export const allMatches = t => [...stageMatches(t), ...t.matches];
export const findMatch = (t, id) => allMatches(t).find(m => m.id === id);
export const getMatch = (t, r, i) => t.matches.find(m => m.round === r && m.idx === i);
export const stageDone = t => stageMatches(t).every(isPlayed);

export function loser(m) {
  if (!m || !m.winner || m.bye) return null;
  return m.winner === m.p1 ? m.p2 : m.p1;
}

export function roundName(t, r) {
  if (r === 'p3') return 'Spiel um Platz 3';
  if (r === 'pl') return 'Spiel um den letzten Platz';
  if (r === 'q') return 'Runde 1';
  if (r === 0 && t.rounds > 1 && t.matches.some(m => m.round === 0 && m.bye)) return 'Quali-Runde';
  return ROUND_NAMES[t.rounds - 1 - r] || `Runde ${r + 1}`;
}
export function matchLabel(t, m) {
  if (m.round === 's') return 'Einzelspiel';
  if (m.round === 'g') return t.format === 'league' ? `Liga · ${m.md}. Spieltag` : `Gruppe ${m.group} · ${m.md}. Spieltag`;
  return roundName(t, m.round);
}

// ---------------------------------------------------------------- Planung (für Rechner & Erstellung)
export function groupOptions(n) {
  return [1, 2, 4, 8].filter(G => Math.floor(n / G) >= 3);
}
export function advanceOptions(n, G) {
  if (G === 1) return [2, 4].filter(a => a < n);
  return [1, 2];
}
export function suggestGroups(n) {
  const opts = groupOptions(n);
  if (!opts.length) return null;
  let best = opts[0];
  for (const G of opts) if (Math.abs(n / G - 4.5) <= Math.abs(n / best - 4.5)) best = G;
  return { groups: best, advance: 2 };
}
export function groupSizes(n, G) { return Array.from({ length: G }, (_, i) => Math.floor(n / G) + (i < n % G ? 1 : 0)); }

export function plan(n, format, { groups, advance, thirdPlace = true, double = false, lastPlace = false } = {}) {
  const p = planBase(n, format, { groups, advance, thirdPlace, double });
  p.last = !!(lastPlace && p.ok && lastEligible(n, format, p));
  if (p.last) p.ko += 1;
  return p;
}
// Gibt es zwei Spieler, die sich den letzten Platz teilen würden? (nur dann wird er ausgespielt)
function lastEligible(n, format, p) {
  if (format === 'groups') return n - p.Q >= 2;
  if (format === 'll') return p.W - p.LL >= 2;
  if (format === 'ko') return p.rounds >= 3 && p.size / 2 - p.byes >= 2;
  return false;
}
function planBase(n, format, { groups, advance, thirdPlace = true, double = false } = {}) {
  if (format === 'league') {
    const legs = double ? 2 : 1;
    return { ok: n >= 3, Q: 0, stage: binom2(n) * legs, ko: 0, minGames: (n - 1) * legs, byes: 0, legs };
  }
  if (format === 'groups') {
    const sizes = groupSizes(n, groups), Q = groups * advance;
    const stage = sizes.reduce((a, s) => a + binom2(s), 0);
    return { ok: Q >= 2, Q, sizes, stage, ko: Q - 1 + (thirdPlace && Q >= 4 ? 1 : 0), minGames: Math.min(...sizes) - 1, byes: 0 };
  }
  if (format === 'll') {
    if (n % 2 || n < 4) return { ok: false };
    const W = n / 2, Q = W < 2 ? 2 : nextPow2(W);
    return { ok: true, Q, W, LL: Q - W, stage: W, ko: Q - 1 + (thirdPlace && Q >= 4 ? 1 : 0), minGames: 1, byes: 0 };
  }
  const size = nextPow2(n), byes = size - n;
  return { ok: n >= 2, size, byes, quali: n - byes, rounds: Math.log2(size), stage: 0, ko: n - 1 + (thirdPlace && size >= 4 ? 1 : 0), minGames: 1 };
}

// ---------------------------------------------------------------- Erstellen
function distribute(players, G) {
  const gs = Array.from({ length: G }, () => []);
  players.forEach((p, i) => { const row = Math.floor(i / G), col = i % G; gs[row % 2 ? G - 1 - col : col].push(p); });
  return gs;
}
function roundRobin(ps) {
  const a = [...ps]; if (a.length % 2) a.push(null);
  const n = a.length, rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs = [];
    for (let i = 0; i < n / 2; i++) { const x = a[i], y = a[n - 1 - i]; if (x && y) pairs.push(r % 2 ? [y, x] : [x, y]); }
    rounds.push(pairs);
    a.splice(1, 0, a.pop());
  }
  return rounds;
}

function buildKO(seeds, wantThird) {
  const n = seeds.length, size = nextPow2(n), R = Math.log2(size), order = seedOrder(size);
  const matches = [];
  for (let r = 0; r < R; r++) { const c = size >> (r + 1); for (let i = 0; i < c; i++) matches.push(blank(`r${r}m${i}`, r, i)); }
  for (let i = 0; i < size / 2; i++) {
    matches[i].p1 = seeds[order[2 * i] - 1] ?? null;
    matches[i].p2 = seeds[order[2 * i + 1] - 1] ?? null;
  }
  const tp = !!(wantThird && R >= 2);
  if (tp) matches.push(blank('p3', 'p3', 0));
  return { matches, rounds: R, size, thirdPlace: tp };
}

export function createTournament({ name, players, thirdPlace = true, lastPlace = true, format = 'ko', groups = 2, advance = 2, double = false }) {
  const t = { id: newId(), name, createdAt: Date.now(), finishedAt: null, status: 'running', players: [...players],
    format, wantThird: !!thirdPlace, wantLast: !!lastPlace && format !== 'league', thirdPlace: false, matches: [], rounds: 0, size: 0, placements: {}, winner: null, koPlayers: null };
  if (format === 'ko') Object.assign(t, buildKO(players, thirdPlace));
  else if (format === 'groups') {
    t.advance = advance;
    t.groups = distribute(players, groups).map((ps, gi) => {
      const nm = String.fromCharCode(65 + gi);
      let k = 0;
      const matches = roundRobin(ps).flatMap((pairs, r) => pairs.map(([x, y]) => {
        const m = blank(`g${nm}${k}`, 'g', k++); m.group = nm; m.md = r + 1; m.p1 = x; m.p2 = y; return m;
      }));
      return { name: nm, players: ps, matches };
    });
  } else if (format === 'league') {
    t.advance = 0; t.double = !!double;
    const rr = roundRobin(players), legs = double ? [rr, rr.map(r => r.map(([x, y]) => [y, x]))] : [rr], matches = [];
    let k = 0;
    legs.forEach((L, li) => L.forEach((pairs, r) => pairs.forEach(([x, y]) => {
      const m = blank(`gL${k}`, 'g', k++); m.group = 'L'; m.md = li * rr.length + r + 1; m.p1 = x; m.p2 = y; matches.push(m);
    })));
    t.groups = [{ name: 'L', players: [...players], matches }];
  } else if (format === 'll') {
    t.r1 = [];
    for (let i = 0; i + 1 < players.length; i += 2) { const m = blank(`q${i / 2}`, 'q', i / 2); m.p1 = players[i]; m.p2 = players[i + 1]; t.r1.push(m); }
  }
  sync(t);
  return t;
}

// Einzelspiel (Freundschaftsspiel) – zählt für die Spielerstatistik, nicht als Turnier
export function createSingle(p1, p2, date) {
  const m = blank('s0', 's', 0); m.p1 = p1; m.p2 = p2;
  const ts = date ? new Date(date + 'T18:00').getTime() : Date.now();
  return { id: newId(), name: 'Einzelspiel', format: 'single', createdAt: ts, finishedAt: null, status: 'running', players: [p1, p2],
    r1: [m], matches: [], rounds: 0, size: 0, placements: {}, winner: null, playedDate: ts };
}

// ---------------------------------------------------------------- Tabellen & Qualifikanten
export function groupTable(g) {
  const rows = Object.fromEntries(g.players.map(p => [p, { id: p, sp: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]));
  for (const m of g.matches) {
    if (!isPlayed(m)) continue;
    const a = rows[m.p1], b = rows[m.p2]; if (!a || !b) continue;
    a.sp++; b.sp++; a.gf += m.s1; a.ga += m.s2; b.gf += m.s2; b.ga += m.s1;
    if (m.s1 > m.s2) { a.w++; b.l++; a.pts += 3; } else if (m.s2 > m.s1) { b.w++; a.l++; b.pts += 3; } else { a.d++; b.d++; a.pts++; b.pts++; }
  }
  const h2h = (x, y) => {
    const m = g.matches.find(m => isPlayed(m) && ((m.p1 === x && m.p2 === y) || (m.p1 === y && m.p2 === x)));
    if (!m) return 0;
    return m.p1 === x ? m.s2 - m.s1 : m.s1 - m.s2;
  };
  return Object.values(rows).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || h2h(a.id, b.id) || g.players.indexOf(a.id) - g.players.indexOf(b.id));
}

// Lucky-Loser-Rangliste: Sieger nach Tordifferenz, Verlierer nach knappster Niederlage
export function llRanking(t) {
  const res = t.r1.filter(isPlayed).map(m => {
    const w = m.winner, l = loser(m), d = Math.abs(m.s1 - m.s2);
    const wg = w === m.p1 ? m.s1 : m.s2, lg = w === m.p1 ? m.s2 : m.s1;
    return { m, w, l, d, wg, lg };
  });
  const winners = [...res].sort((a, b) => b.d - a.d || b.wg - a.wg).map(x => ({ id: x.w, d: x.d, g: x.wg, m: x.m }));
  const losers = [...res].sort((a, b) => a.d - b.d || b.lg - a.lg).map(x => ({ id: x.l, d: -x.d, g: x.lg, m: x.m }));
  return { winners, losers };
}

export function qualifiers(t) {
  if (!stageDone(t)) return null;
  if (t.format === 'groups') {
    const tabs = t.groups.map(groupTable), G = tabs.length, A = t.advance;
    if (A === 1) return tabs.map(tb => tb[0].id);
    if (G === 1) return tabs[0].slice(0, A).map(r => r.id);
    const Q = 2 * G, order = seedOrder(Q), seeds = new Array(Q);
    for (let g = 0; g < G; g++) seeds[g] = tabs[g][0].id;
    for (let i = 0; i < Q / 2; i++) { const top = order[2 * i], bot = order[2 * i + 1]; seeds[bot - 1] = tabs[(top - 1) ^ 1][1].id; }
    return seeds;
  }
  if (t.format === 'll') {
    const { winners, losers } = llRanking(t), p = plan(t.players.length, 'll');
    return [...winners.map(x => x.id), ...losers.slice(0, p.LL).map(x => x.id)];
  }
  return null;
}

// Bringt K.-o.-Phase in Einklang mit der Vorrunde. Rückgabe: Anzahl zurückgesetzter Spiele.
export function sync(t) {
  let resets = 0;
  if (t.format === 'groups' || t.format === 'll') {
    const q = qualifiers(t);
    const played = () => t.matches.filter(m => m.winner && !m.bye).length;
    if (!q) {
      if (t.matches.length) { resets += played(); Object.assign(t, { matches: [], rounds: 0, size: 0, thirdPlace: false, koPlayers: null }); }
    } else if (!sameArr(q, t.koPlayers)) {
      resets += played();
      Object.assign(t, buildKO(q, t.wantThird));
      t.koPlayers = q;
    }
  }
  resets += syncLast(t);
  if (t.rounds) resets += propagate(t); else finalize(t);
  return resets;
}

// ---------------------------------------------------------------- Spiel um den letzten Platz
// Die beiden Schwächsten, die sonst gemeinsam Letzter wären, spielen es aus:
//  groups – die zwei schwächsten Gruppenletzten (bei einer Gruppe: die letzten beiden der Tabelle)
//  ll     – die zwei Verlierer mit der höchsten Niederlage, die nicht weitergekommen sind
//  ko     – die zwei Erstrunden-Verlierer mit der höchsten Niederlage (ab Viertelfinale/Quali-Runde)
const worse = (a, b) => a.pts - b.pts || (a.gf - a.ga) - (b.gf - b.ga) || a.gf - b.gf;
export function lastPair(t) {
  if (!t.wantLast) return null;
  if (t.format === 'groups') {
    if (!stageDone(t)) return null;
    const tabs = t.groups.map(groupTable);
    if (tabs.length === 1) { const tb = tabs[0]; return tb.length - t.advance >= 2 ? [tb[tb.length - 2].id, tb[tb.length - 1].id] : null; }
    const lasts = tabs.filter(tb => tb.length > t.advance).map(tb => tb[tb.length - 1]).sort(worse);
    return lasts.length >= 2 ? [lasts[1].id, lasts[0].id] : null;
  }
  if (t.format === 'll') {
    if (!stageDone(t)) return null;
    const q = qualifiers(t) || [], out = llRanking(t).losers.filter(x => !q.includes(x.id));
    return out.length >= 2 ? [out[out.length - 2].id, out[out.length - 1].id] : null;
  }
  if (t.format === 'ko') {
    if (t.rounds < 3) return null;
    const r0 = t.matches.filter(m => m.round === 0 && !m.bye && m.p1 && m.p2);
    if (r0.length < 2 || !r0.every(m => m.winner)) return null;
    const ls = r0.map(m => { const l = loser(m), lg = l === m.p1 ? m.s1 : m.s2; return { id: l, d: Math.abs(m.s1 - m.s2), lg }; })
      .sort((a, b) => b.d - a.d || a.lg - b.lg);
    return [ls[1].id, ls[0].id];
  }
  return null;
}
function syncLast(t) {
  let resets = 0;
  // Ältere, noch laufende Turniere bekommen das Spiel um den letzten Platz automatisch dazu
  if (t.wantLast === undefined && t.status === 'running' && ['groups', 'll', 'ko'].includes(t.format)) t.wantLast = true;
  const pair = lastPair(t), i = t.matches.findIndex(m => m.round === 'pl');
  if (!pair) { if (i >= 0) { if (t.matches[i].winner) resets++; t.matches.splice(i, 1); } return resets; }
  let m = t.matches[i];
  if (!m) { m = blank('pl', 'pl', 0); t.matches.push(m); }
  if (m.p1 !== pair[0] || m.p2 !== pair[1]) { if (clear(m)) resets++; m.p1 = pair[0]; m.p2 = pair[1]; }
  return resets;
}

// ---------------------------------------------------------------- K.-o.-Fortschreibung
function clear(m) {
  const had = m.winner != null && !m.bye;
  m.s1 = m.s2 = m.pen1 = m.pen2 = null; m.winner = null; m.playedAt = null;
  return had;
}

export function propagate(t) {
  let resets = 0;
  const R = t.rounds;
  for (let r = 0; r < R; r++) {
    for (const m of t.matches.filter(x => x.round === r)) {
      if (r === 0) {
        m.bye = !!m.p1 !== !!m.p2;
        if (m.bye) { m.s1 = m.s2 = m.pen1 = m.pen2 = null; m.winner = m.p1 || m.p2; m.playedAt = null; }
      } else {
        const a = getMatch(t, r - 1, 2 * m.idx).winner ?? null;
        const b = getMatch(t, r - 1, 2 * m.idx + 1).winner ?? null;
        if (m.p1 !== a || m.p2 !== b) { if (clear(m)) resets++; m.p1 = a; m.p2 = b; }
        m.bye = false;
      }
      if (!m.bye && m.winner && (!m.p1 || !m.p2 || (m.winner !== m.p1 && m.winner !== m.p2))) { clear(m); resets++; }
    }
  }
  const p3 = t.matches.find(m => m.round === 'p3');
  if (p3) {
    const s0 = getMatch(t, R - 2, 0), s1 = getMatch(t, R - 2, 1);
    p3.na = !!(s0.bye || s1.bye);
    const a = p3.na ? null : loser(s0), b = p3.na ? null : loser(s1);
    if (p3.p1 !== a || p3.p2 !== b) { if (clear(p3)) resets++; p3.p1 = a; p3.p2 = b; }
    if (p3.winner && (!p3.p1 || !p3.p2)) { clear(p3); resets++; }
  }
  finalize(t);
  return resets;
}

export function computePlacements(t) {
  const pl = {};
  if (!t.rounds) return pl;
  const R = t.rounds, size = t.size;
  for (let r = 0; r < R - 2; r++)
    for (const m of t.matches.filter(x => x.round === r)) { const l = loser(m); if (l) pl[l] = (size >> (r + 1)) + 1; }
  if (R >= 2) {
    const p3 = t.matches.find(m => m.round === 'p3');
    if (p3 && !p3.na) { if (p3.winner) { pl[p3.winner] = 3; pl[loser(p3)] = 4; } }
    else for (const s of t.matches.filter(x => x.round === R - 2)) { const l = loser(s); if (l) pl[l] = 3; }
  }
  const f = getMatch(t, R - 1, 0);
  if (f.winner) { pl[f.winner] = 1; pl[loser(f)] = 2; }
  // Wer in der Vorrunde ausgeschieden ist
  if (t.format === 'groups' && t.koPlayers) {
    const G = t.groups.length;
    t.groups.forEach(g => groupTable(g).forEach((row, r) => { if (r >= t.advance) pl[row.id] = size + (r - t.advance) * G + 1; }));
  }
  if (t.format === 'll' && t.koPlayers) for (const p of t.players) if (!t.koPlayers.includes(p)) pl[p] = size + 1;
  const last = t.matches.find(m => m.round === 'pl');
  if (last?.winner) { const n = t.players.length; pl[last.winner] = n - 1; pl[loser(last)] = n; }
  return pl;
}

export function finalize(t) {
  if (t.format === 'single') {
    const done = isPlayed(t.r1[0]); t.placements = {}; t.winner = null;
    t.status = done ? 'finished' : 'running'; t.finishedAt = done ? (t.finishedAt || Date.now()) : null; return;
  }
  if (t.format === 'league') {
    const tb = groupTable(t.groups[0]), done = stageDone(t);
    t.placements = done ? Object.fromEntries(tb.map((r, i) => [r.id, i + 1])) : {};
    if (done) { t.status = 'finished'; t.winner = tb[0].id; if (!t.finishedAt) t.finishedAt = Date.now(); }
    else { t.status = 'running'; t.winner = null; t.finishedAt = null; }
    return;
  }
  const f = t.rounds ? getMatch(t, t.rounds - 1, 0) : null, p3 = t.matches.find(m => m.round === 'p3'), pl = t.matches.find(m => m.round === 'pl');
  const lastOpen = t.wantLast && (pl ? !pl.winner : !!plan(t.players.length, t.format, { groups: t.groups?.length, advance: t.advance, lastPlace: true }).last);
  const done = !!f?.winner && (!p3 || p3.na || !!p3.winner) && !lastOpen;
  t.placements = computePlacements(t);
  if (done) { t.status = 'finished'; t.winner = f.winner; if (!t.finishedAt) t.finishedAt = Date.now(); }
  else { t.status = 'running'; t.winner = null; t.finishedAt = null; }
}

// ---------------------------------------------------------------- Ergebnisse
export function setResult(t, mid, { s1, s2, pen1, pen2 }) {
  const m = findMatch(t, mid);
  if (!isPlayable(m)) throw new Error('Die Paarung steht noch nicht fest.');
  const draw = s1 === s2;
  if (m.round === 'g' || m.round === 's') {
    m.winner = draw ? null : (s1 > s2 ? m.p1 : m.p2);
    m.pen1 = m.pen2 = null;
  } else {
    if (draw && (pen1 == null || pen2 == null || pen1 === pen2)) throw new Error('Unentschieden – bitte das Elfmeterschießen eintragen.');
    m.winner = draw ? (pen1 > pen2 ? m.p1 : m.p2) : (s1 > s2 ? m.p1 : m.p2);
    m.pen1 = draw ? pen1 : null; m.pen2 = draw ? pen2 : null;
  }
  m.s1 = s1; m.s2 = s2;
  if (!m.playedAt) m.playedAt = Date.now();
  return sync(t);
}

export function clearResult(t, mid) {
  clear(findMatch(t, mid));
  return sync(t);
}
