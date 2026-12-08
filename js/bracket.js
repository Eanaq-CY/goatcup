// Turnierbaum-Logik: K.-o.-System mit Freilosen für beliebige Spielerzahlen.

export const ROUND_NAMES = ['Finale', 'Halbfinale', 'Viertelfinale', 'Achtelfinale', 'Sechzehntelfinale'];

export function nextPow2(n) { let s = 2; while (s < n) s *= 2; return s; }

// Klassische Setzreihenfolge: 1 vs 8, 4 vs 5, 2 vs 7, 3 vs 6 ...
// Dadurch bekommen die ersten Setzplätze die Freilose und zwei Freilose treffen nie aufeinander.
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

function blank(id, round, idx) {
  return { id, round, idx, p1: null, p2: null, s1: null, s2: null, pen1: null, pen2: null,
    winner: null, bye: false, na: false, when: '', note: '', playedAt: null };
}

export function roundName(t, r) {
  if (r === 'p3') return 'Spiel um Platz 3';
  return ROUND_NAMES[t.rounds - 1 - r] || `Runde ${r + 1}`;
}

export function explain(n) {
  const size = nextPow2(n), byes = size - n, rounds = Math.log2(size);
  return { size, byes, rounds, games: n - 1 };
}

export function createTournament({ name, players, thirdPlace = true }) {
  const n = players.length, size = nextPow2(n), R = Math.log2(size), order = seedOrder(size);
  const matches = [];
  for (let r = 0; r < R; r++) { const c = size >> (r + 1); for (let i = 0; i < c; i++) matches.push(blank(`r${r}m${i}`, r, i)); }
  for (let i = 0; i < size / 2; i++) {
    matches[i].p1 = players[order[2 * i] - 1] ?? null;
    matches[i].p2 = players[order[2 * i + 1] - 1] ?? null;
  }
  const tp = !!(thirdPlace && R >= 2);
  if (tp) matches.push(blank('p3', 'p3', 0));
  const t = { id: newId(), name, createdAt: Date.now(), finishedAt: null, status: 'running', players: [...players],
    size, rounds: R, thirdPlace: tp, matches, placements: {}, winner: null };
  propagate(t);
  return t;
}

export const getMatch = (t, r, i) => t.matches.find(m => m.round === r && m.idx === i);
export const isPlayable = m => !!(m && m.p1 && m.p2 && !m.bye && !m.na);

export function loser(m) {
  if (!m || !m.winner || m.bye) return null;
  return m.winner === m.p1 ? m.p2 : m.p1;
}

function clear(m) {
  const had = m.winner != null && !m.bye;
  m.s1 = m.s2 = m.pen1 = m.pen2 = null; m.winner = null; m.playedAt = null;
  return had;
}

// Trägt Sieger in die nächste Runde ein. Ändert sich ein früheres Ergebnis,
// werden betroffene Folgespiele zurückgesetzt. Rückgabe: Anzahl zurückgesetzter Spiele.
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
  const pl = {}, R = t.rounds, size = t.size;
  for (let r = 0; r < R - 2; r++)
    for (const m of t.matches.filter(x => x.round === r)) { const l = loser(m); if (l) pl[l] = (size >> (r + 1)) + 1; }
  if (R >= 2) {
    const p3 = t.matches.find(m => m.round === 'p3');
    if (p3 && !p3.na) { if (p3.winner) { pl[p3.winner] = 3; pl[loser(p3)] = 4; } }
    else for (const s of t.matches.filter(x => x.round === R - 2)) { const l = loser(s); if (l) pl[l] = 3; }
  }
  const f = getMatch(t, R - 1, 0);
  if (f.winner) { pl[f.winner] = 1; pl[loser(f)] = 2; }
  return pl;
}

export function finalize(t) {
  const f = getMatch(t, t.rounds - 1, 0), p3 = t.matches.find(m => m.round === 'p3');
  const done = !!f.winner && (!p3 || p3.na || !!p3.winner);
  t.placements = computePlacements(t);
  if (done) { t.status = 'finished'; t.winner = f.winner; if (!t.finishedAt) t.finishedAt = Date.now(); }
  else { t.status = 'running'; t.winner = null; t.finishedAt = null; }
}

export function setResult(t, mid, { s1, s2, pen1, pen2 }) {
  const m = t.matches.find(x => x.id === mid);
  if (!isPlayable(m)) throw new Error('Die Paarung steht noch nicht fest.');
  let w;
  if (s1 > s2) w = m.p1;
  else if (s2 > s1) w = m.p2;
  else {
    if (pen1 == null || pen2 == null || pen1 === pen2) throw new Error('Unentschieden – bitte das Elfmeterschießen eintragen.');
    w = pen1 > pen2 ? m.p1 : m.p2;
  }
  m.s1 = s1; m.s2 = s2;
  m.pen1 = s1 === s2 ? pen1 : null; m.pen2 = s1 === s2 ? pen2 : null;
  m.winner = w;
  if (!m.playedAt) m.playedAt = Date.now();
  return propagate(t);
}

export function clearResult(t, mid) {
  const m = t.matches.find(x => x.id === mid);
  clear(m);
  return propagate(t);
}
