// Datenschicht: Firebase (echter Betrieb) oder localStorage (Demo-Modus).
import { firebaseConfig, ADMIN_USERNAME, EMAIL_DOMAIN, PW_SUFFIX } from './config.js';
import { newId } from './bracket.js';

// ?demo in der Adresse erzwingt den Demo-Modus (zum Testen, ohne echte Daten anzufassen)
export const DEMO = !firebaseConfig || new URLSearchParams(location.search).has('demo');
export let db = null;
const LECUP_ID = '_lecup', FF_ID = '_ff';   // Sonder-Dokumente in „tournaments“: Le Cup und Final Four (Votes, turnierunabhängig)

const toEmail = u => `${u.trim().toLowerCase()}@${EMAIL_DOMAIN}`;
const isAdminName = u => (u || '').toLowerCase() === ADMIN_USERNAME.toLowerCase();

function validateReg({ username, password }) {
  if (!/^[a-zA-Z0-9_.-]{2,20}$/.test(username || '')) throw new Error('Benutzername: 2–20 Zeichen, nur Buchstaben, Zahlen, . _ -');
  if (!password || password.length < 4) throw new Error('Passwort: mindestens 4 Zeichen.');
}

export function errMsg(e) {
  const c = e?.code || '';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found') || c.includes('invalid-login'))
    return 'Benutzername oder Passwort falsch.';
  if (c.includes('email-already-in-use')) return 'Dieser Benutzername ist schon vergeben.';
  if (c.includes('permission-denied')) return 'Keine Berechtigung für diese Aktion.';
  if (c.includes('too-many-requests')) return 'Zu viele Versuche – kurz warten.';
  if (c.includes('network')) return 'Keine Internetverbindung.';
  return e?.message || 'Unbekannter Fehler.';
}

export async function initDB(onData, onAuth) {
  db = DEMO ? localBackend() : await firebaseBackend();
  db.start(onData, onAuth);
  return db;
}

// ---------------------------------------------------------------- Firebase
async function firebaseBackend() {
  const base = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const [{ initializeApp }, A, F] = await Promise.all([
    import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')]);
  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app);
  const fs = F.getFirestore(app);
  let users = {}, tours = [], bets = [], reactions = null, comments = null, stories = null, gotU = false, gotT = false;

  return {
    start(onData, onAuth) {
      // Le Cup (Interview) liegt als Sonder-Dokument in „tournaments“ – so gelten die bestehenden Regeln (alle lesen, Admin schreibt)
      const split = () => ({ tournaments: tours.filter(t => t.kind !== 'lecup' && t.kind !== 'ff'), lecup: tours.find(t => t.kind === 'lecup') || null, ff: tours.find(t => t.kind === 'ff') || null });
      const emit = () => { if (gotU && gotT) onData({ users, ...split(), bets, reactions, comments, stories }); };
      const fail = e => { console.error(e); onData({ users, ...split(), bets, reactions, comments, stories, error: errMsg(e) }); };
      F.onSnapshot(F.collection(fs, 'users'), s => { users = {}; s.forEach(d => users[d.id] = { ...d.data(), id: d.id }); gotU = true; emit(); }, fail);
      F.onSnapshot(F.collection(fs, 'tournaments'), s => { tours = []; s.forEach(d => tours.push({ ...d.data(), id: d.id })); gotT = true; emit(); }, fail);
      // Wetten: Fehler hier (z. B. Regeln noch nicht veröffentlicht) dürfen den Rest der Seite nicht blockieren
      F.onSnapshot(F.collection(fs, 'bets'), s => { bets = []; s.forEach(d => bets.push({ ...d.data(), id: d.id })); emit(); }, e => console.warn('Wetten nicht lesbar:', e.code || e));
      // Emoji-Reaktionen: ein Dokument pro Spieler. Nicht lesbar (Regeln noch nicht veröffentlicht) → null, dann blendet die Seite sie aus
      F.onSnapshot(F.collection(fs, 'reactions'), s => { reactions = {}; s.forEach(d => reactions[d.id] = d.data().r || {}); emit(); }, e => { reactions = null; emit(); console.warn('Reaktionen nicht lesbar:', e.code || e); });
      // Kommentare (Le Cup): nicht lesbar → null, dann blendet die Seite sie aus
      F.onSnapshot(F.collection(fs, 'lecupkommentare'), s => { comments = []; s.forEach(d => comments.push({ ...d.data(), id: d.id })); emit(); }, e => { comments = null; emit(); console.warn('Kommentare nicht lesbar:', e.code || e); });
      // Storys: nur die noch nicht abgelaufenen laden (24 h); nicht lesbar → null, dann ist die Funktion ausgeblendet
      F.onSnapshot(F.query(F.collection(fs, 'stories'), F.where('exp', '>', Date.now())), s => { stories = []; s.forEach(d => stories.push({ ...d.data(), id: d.id })); emit(); }, e => { stories = null; emit(); console.warn('Storys nicht lesbar:', e.code || e); });
      let swept = false;
      A.onAuthStateChanged(auth, u => {
        // Abgelaufene Storys aufräumen – das darf laut Regeln jeder angemeldete Spieler
        if (u && !swept) { swept = true; setTimeout(async () => { try {
          const old = await F.getDocs(F.query(F.collection(fs, 'stories'), F.where('exp', '<', Date.now()), F.limit(30)));
          for (const x of old.docs) { await F.deleteDoc(F.doc(fs, 'storybilder', x.id)).catch(() => {}); await F.deleteDoc(x.ref).catch(() => {}); }
        } catch (e) { console.warn('Story-Aufräumen:', e.code || e); } }, 4000); }
        const name = u?.email?.split('@')[0];
        onAuth(u ? { uid: u.uid, username: name, isAdmin: isAdminName(name) } : null);
      });
    },
    async register({ username, password, name, birthdate }) {
      validateReg({ username, password });
      const cred = await A.createUserWithEmailAndPassword(auth, toEmail(username), password + PW_SUFFIX);
      await F.setDoc(F.doc(fs, 'users', cred.user.uid), {
        username: username.trim().toLowerCase(), name: (name || username).trim(), birthdate: birthdate || '', photo: '', createdAt: Date.now() });
    },
    async login(username, password) { await A.signInWithEmailAndPassword(auth, toEmail(username), password + PW_SUFFIX); },
    logout: () => A.signOut(auth),
    updateUser: (id, data) => F.updateDoc(F.doc(fs, 'users', id), data),
    async createGuest({ name }) {
      const ref = F.doc(F.collection(fs, 'users'));
      await F.setDoc(ref, { username: '', name, birthdate: '', photo: '', guest: true, createdAt: Date.now() });
      return ref.id;
    },
    deleteUser: id => F.deleteDoc(F.doc(fs, 'users', id)),
    saveTournament: t => F.setDoc(F.doc(fs, 'tournaments', t.id), JSON.parse(JSON.stringify(t))),
    deleteTournament: id => F.deleteDoc(F.doc(fs, 'tournaments', id)),
    saveBet: b => F.setDoc(F.doc(fs, 'bets', `${b.tid}_${b.mid}_${b.uid}`), b),
    deleteBet: (tid, mid, uid) => F.deleteDoc(F.doc(fs, 'bets', `${tid}_${mid}_${uid}`)),
    setReaction: (uid, key, emoji) => F.setDoc(F.doc(fs, 'reactions', uid), { r: { [key]: emoji || F.deleteField() }, at: Date.now() }, { merge: true }),
    // Le-Cup-Bilder: ein Dokument pro Bild, wird erst beim Ansehen einzeln geladen
    async addStory(s, img) {
      const ref = F.doc(F.collection(fs, 'stories'));
      if (img) await F.setDoc(F.doc(fs, 'storybilder', ref.id), { d: img, uid: s.uid, exp: s.exp });
      await F.setDoc(ref, { uid: s.uid, at: s.at, exp: s.exp, t: s.t || '', bg: s.bg || 'g', img: img ? ref.id : '', r: s.r || 1 });
    },
    async delStory(s) { await F.deleteDoc(F.doc(fs, 'stories', s.id)); if (s.img) await F.deleteDoc(F.doc(fs, 'storybilder', s.img)).catch(() => {}); },
    getStoryImg: async id => (await F.getDoc(F.doc(fs, 'storybilder', id))).data()?.d,
    addComment: c => F.setDoc(F.doc(F.collection(fs, 'lecupkommentare')), { iid: c.iid, uid: c.uid, t: c.t, at: c.at }),
    delComment: id => F.deleteDoc(F.doc(fs, 'lecupkommentare', id)),
    getLcImg: async id => (await F.getDoc(F.doc(fs, 'lecupbilder', id))).data()?.d,
    saveLcImg: (id, iid, d) => F.setDoc(F.doc(fs, 'lecupbilder', id), { d, iid, at: Date.now() }),
    delLcImg: id => F.deleteDoc(F.doc(fs, 'lecupbilder', id)),
    saveLeCup: doc => F.setDoc(F.doc(fs, 'tournaments', LECUP_ID), JSON.parse(JSON.stringify({ ...doc, kind: 'lecup' }))),
    saveFF: doc => F.setDoc(F.doc(fs, 'tournaments', FF_ID), JSON.parse(JSON.stringify({ ...doc, kind: 'ff' }))),
  };
}

// ---------------------------------------------------------------- Demo (localStorage)
function localBackend() {
  const KEY = 'goatcup-demo-v1', SK = 'goatcup-demo-session';
  const empty = () => ({ users: {}, tournaments: {}, accounts: {}, bets: {}, reactions: {} });
  let d;
  try { d = JSON.parse(localStorage.getItem(KEY)) || empty(); } catch { d = empty(); }
  let onD = () => {}, onA = () => {};
  const getSession = () => { try { return localStorage.getItem(SK); } catch { return null; } };
  const setSession = v => { try { v ? localStorage.setItem(SK, v) : localStorage.removeItem(SK); } catch {} };
  const emit = () => { const all = Object.values(structuredClone(d.tournaments));
    onD({ users: structuredClone(d.users), tournaments: all.filter(t => t.kind !== 'lecup' && t.kind !== 'ff'), lecup: all.find(t => t.kind === 'lecup') || null, ff: all.find(t => t.kind === 'ff') || null,
      bets: Object.entries(d.bets || {}).map(([id, b]) => ({ ...structuredClone(b), id })), reactions: structuredClone(d.reactions || {}),
      comments: Object.entries(d.comments || {}).map(([id, c]) => ({ ...structuredClone(c), id })),
      stories: Object.entries(d.stories || {}).filter(([, x]) => x.exp > Date.now()).map(([id, x]) => ({ ...structuredClone(x), id })) }); };
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { throw new Error('Gerätespeicher voll (Demo-Modus).'); }
    emit();
  };
  const meOf = uid => {
    const u = uid && d.users[uid];
    return u ? { uid, username: u.username, isAdmin: isAdminName(u.username) } : null;
  };
  return {
    start(a, b) { onD = a; onA = b; emit(); onA(meOf(getSession())); },
    async register({ username, password, name, birthdate }) {
      validateReg({ username, password });
      const k = username.trim().toLowerCase();
      if (d.accounts[k]) throw new Error('Dieser Benutzername ist schon vergeben.');
      const uid = newId();
      d.accounts[k] = { uid, pw: password };
      d.users[uid] = { id: uid, username: k, name: (name || username).trim(), birthdate: birthdate || '', photo: '', createdAt: Date.now() };
      save(); setSession(uid); onA(meOf(uid));
    },
    async login(username, password) {
      const a = d.accounts[(username || '').trim().toLowerCase()];
      if (!a || a.pw !== password) throw new Error('Benutzername oder Passwort falsch.');
      setSession(a.uid); onA(meOf(a.uid));
    },
    async logout() { setSession(null); onA(null); },
    async updateUser(id, data) { Object.assign(d.users[id], data); save(); },
    async createGuest({ name }) {
      const id = newId();
      d.users[id] = { id, username: '', name, birthdate: '', photo: '', guest: true, createdAt: Date.now() };
      save(); return id;
    },
    async deleteUser(id) { delete d.users[id]; save(); },
    async saveTournament(t) { d.tournaments[t.id] = structuredClone(t); save(); },
    async deleteTournament(id) { delete d.tournaments[id]; save(); },
    async saveBet(b) { (d.bets ||= {})[`${b.tid}_${b.mid}_${b.uid}`] = structuredClone(b); save(); },
    async deleteBet(tid, mid, uid) { delete d.bets?.[`${tid}_${mid}_${uid}`]; save(); },
    async setReaction(uid, key, emoji) { const r = ((d.reactions ||= {})[uid] ||= {}); if (emoji) r[key] = emoji; else delete r[key]; save(); },
    async addStory(s, img) { const id = newId(); if (img) (d.storybilder ||= {})[id] = img; (d.stories ||= {})[id] = { uid: s.uid, at: s.at, exp: s.exp, t: s.t || '', bg: s.bg || 'g', img: img ? id : '', r: s.r || 1 }; save(); },
    async delStory(s) { delete d.stories?.[s.id]; delete d.storybilder?.[s.img]; save(); },
    getStoryImg: async id => d.storybilder?.[id],
    async addComment(c) { (d.comments ||= {})[newId()] = { iid: c.iid, uid: c.uid, t: c.t, at: c.at }; save(); },
    async delComment(id) { if (d.comments) delete d.comments[id]; save(); },
    getLcImg: async id => d.lecupbilder?.[id]?.d,
    async saveLcImg(id, iid, src) { (d.lecupbilder ||= {})[id] = { d: src, iid, at: Date.now() }; try { save(); } catch (e) { delete d.lecupbilder[id]; throw e; } },
    async delLcImg(id) { if (d.lecupbilder) delete d.lecupbilder[id]; save(); },
    async saveLeCup(doc) { d.tournaments[LECUP_ID] = { ...structuredClone(doc), id: LECUP_ID, kind: 'lecup' }; save(); },
    async saveFF(doc) { d.tournaments[FF_ID] = { ...structuredClone(doc), id: FF_ID, kind: 'ff' }; save(); },
    async resetAll() { d = empty(); setSession(null); save(); onA(null); },
  };
}
