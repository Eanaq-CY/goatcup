// Bilder in Le-Cup-Nachrichten (Einleitung, Fragen, Antworten).
// Ein Bild ist ein Eintrag { id, p, m, x, w, r, n }:
//   p = Stelle im Text (Zeichen), m = 'l' links / 'r' rechts (Text läuft daneben) / 'b' eigene Zeile, x = Abstand von links in %,
//   w = Breite in %, r = Seitenverhältnis, n = 1: nie Text daneben. Die Bilddaten selbst liegen einzeln in der Sammlung „lecupbilder“.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d) => Number.isFinite(+v) ? +v : d;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MIN_W = 15, OK_SRC = /^data:image\/(jpeg|png|webp|gif);base64,/;

export const liList = a => Array.isArray(a) ? a.filter(i => i && typeof i.id === 'string') : [];
const order = list => liList(list).map((i, k) => [i, k]).sort((a, b) => num(a[0].p, 0) - num(b[0].p, 0) || a[1] - b[1]).map(x => x[0]);
function css(i) {
  const w = clamp(num(i.w, 60), MIN_W, 100), x = clamp(num(i.x, 0), 0, 100 - w), side = i.m === 'l' || i.m === 'r';
  return { cls: `li li-${side ? i.m : 'b'}`, width: w + '%', marginLeft: side ? '' : x + '%' };
}
const figHTML = (i, extra = '') => {
  const c = css(i);
  return `<span class="${c.cls}" data-li="${esc(i.id)}" data-p="${num(i.p, 0)}" style="width:${c.width}${c.marginLeft ? `;margin-left:${c.marginLeft}` : ''}"><img alt="Bild" draggable="false" data-lisrc="${esc(i.id)}" style="aspect-ratio:${clamp(num(i.r, 1.5), .1, 10)}">${extra}</span>`;
};

// Text mit Bildern als HTML; seg = wie ein Textstück ausgegeben wird
export function liHTML(text, list, seg = t => esc(t), extra = '') {
  text = String(text ?? ''); let h = '', at = 0;
  const side = i => i && (i.m === 'l' || i.m === 'r'), all = order(list);
  all.forEach((i, k) => {
    const p = clamp(Math.round(num(i.p, 0)), at, Math.max(at, text.length)), prev = all[k - 1], next = all[k + 1];
    h += seg(text.slice(at, p), at);
    // Beginn einer Bilderreihe: neue Zeile, sonst rutscht das zweite Bild unter die angefangene Textzeile
    if (p && side(i) && side(next) && next.p === i.p && !(side(prev) && prev.p === i.p)) h += '<i class="li-br"></i>';
    h += figHTML({ ...i, p }, extra); at = p;
  });
  return h + seg(text.slice(at), at);
}

// ---------------------------------------------------------------- Bilddaten laden
const cache = new Map(), ready = new Map();   // id → Promise<Daten-URL> / fertig geladene Daten-URL (dann ohne Flackern sofort setzen)
export const liPut = (id, src) => { ready.set(id, src); cache.set(id, Promise.resolve(src)); };
export const liData = id => cache.get(id);
export function liLoad(root, get) {
  root.querySelectorAll('img[data-lisrc]').forEach(img => {
    const id = img.dataset.lisrc; if (img.src) return;
    if (ready.has(id)) { img.src = ready.get(id); img.closest('.li')?.classList.add('ok'); return; }
    if (!cache.has(id)) cache.set(id, Promise.resolve(get(id)).then(d => { if (!OK_SRC.test(d || '')) throw new Error('kein Bild'); ready.set(id, d); return d; }));
    cache.get(id).then(src => { img.src = src; img.closest('.li')?.classList.add('ok'); },
      e => { cache.delete(id); img.closest('.li')?.classList.add('err'); console.warn('Bild nicht ladbar:', e?.code || e); });
  });
}

// ---------------------------------------------------------------- Datei → verkleinertes Bild (passt in ein Datenbank-Dokument)
const toURL = file => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
export async function liPrepare(file) {
  const url = URL.createObjectURL(file), img = new Image();
  try {
    await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('Dieses Bild kann nicht gelesen werden.')); img.src = url; });
    const W = img.naturalWidth, H = img.naturalHeight; if (!W || !H) throw new Error('Dieses Bild kann nicht gelesen werden.');
    const r = +(W / H).toFixed(4);
    if (file.type === 'image/gif' && file.size < 600000) return { src: await toURL(file), r };   // kleine GIFs bleiben animiert
    const draw = max => {
      const k = Math.min(1, max / Math.max(W, H)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
    };
    let alpha = false;
    if (!/jpe?g/.test(file.type)) { const c = draw(96), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let k = 3; k < d.length && !alpha; k += 4) alpha = d[k] < 250; }
    for (const [max, q] of [[1400, .82], [1200, .78], [1000, .74], [800, .7], [600, .65], [400, .6]]) {
      const c = draw(max); let src;
      if (alpha) { src = c.toDataURL('image/webp', q); if (!src.startsWith('data:image/webp')) src = c.toDataURL('image/png'); } else src = c.toDataURL('image/jpeg', q);
      if (src.length < 400000) return { src, r };
    }
    throw new Error('Dieses Bild ist zu groß.');
  } finally { URL.revokeObjectURL(url); }
}

// ---------------------------------------------------------------- Text ändert sich → Bilder bleiben an ihrer Stelle
export function liShift(list, old, neu) {
  const m = Math.min(old.length, neu.length); let a = 0, b = 0;
  while (a < m && old[a] === neu[a]) a++;
  while (b < m - a && old[old.length - 1 - b] === neu[neu.length - 1 - b]) b++;
  for (const i of list) { if (i.p >= old.length - b) i.p += neu.length - old.length; else if (i.p > a) i.p = a; }
}
// Text trimmen und Bilder sauber fürs Speichern
export function liClean(text, list) {
  text = String(text ?? ''); const t = text.trim(), lead = text.length - text.trimStart().length;
  return { text: t, imgs: order(list).map(i => ({ id: i.id, p: clamp(Math.round(num(i.p, 0)) - lead, 0, t.length), m: ['l', 'r'].includes(i.m) ? i.m : 'b',
    x: +num(i.x, 0).toFixed(1), w: +clamp(num(i.w, 60), MIN_W, 100).toFixed(1), r: num(i.r, 1.5), ...(i.n ? { n: 1 } : {}) })) };
}

// ---------------------------------------------------------------- Anordnen: Bild mit dem Finger/der Maus ziehen, an der Ecke vergrößern
export const LI = { busy: false };
const sel = new Map();   // ausgewähltes Bild je Feld
const words = (t, at) => t.split(/(\s+)/).map(w => { const s = at; at += w.length; return !w ? '' : /^\s/.test(w) ? esc(w) : `<span data-p="${s}">${esc(w)}</span>`; }).join('');
const place = (f, i) => { const c = css(i), keep = ['ok', 'err', 'on'].filter(k => f.classList.contains(k)); f.className = [c.cls, ...keep].join(' '); f.style.width = c.width; f.style.marginLeft = c.marginLeft; };
const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const ICO = {
  l: svg('<rect x="3" y="6" width="9" height="8" rx="1.5"/><path d="M15 7h6M15 11h6M3 18h18"/>'),
  b: svg('<rect x="7" y="7" width="10" height="8" rx="1.5"/><path d="M3 3.5h18M3 19h18"/>'),
  r: svg('<rect x="12" y="6" width="9" height="8" rx="1.5"/><path d="M3 7h6M3 11h6M3 18h18"/>'),
};

// o = { key, text(), list, get(id), change() } – list wird direkt verändert
export function liStage(box, o) {
  const { list } = o;
  box.hidden = !list.length; if (!list.length) { box.innerHTML = ''; return; }
  if (!list.some(i => i.id === sel.get(o.key))) sel.set(o.key, list[list.length - 1].id);
  const text = o.text(), cur = () => list.find(i => i.id === sel.get(o.key));
  box.innerHTML = `<div class="li-tip">Vorschau: Bild ziehen zum Verschieben, Punkt an der Ecke ziehen für die Größe</div>
    <div class="li-stage">${liHTML(text, list, words, '<i class="li-grip"></i>')}<span data-p="${text.length}">\u200b</span></div>
    <div class="li-tools"><button type="button" data-t="l" aria-label="Links" title="Links">${ICO.l}</button><button type="button" data-t="b" aria-label="Mitte" title="Mitte">${ICO.b}</button><button type="button" data-t="r" aria-label="Rechts" title="Rechts">${ICO.r}</button><button type="button" data-t="n" class="li-wrap">Text daneben</button><button type="button" data-t="-" aria-label="Kleiner" title="Kleiner">−</button><button type="button" data-t="+" aria-label="Größer" title="Größer">＋</button><button type="button" data-t="x" class="del" aria-label="Bild entfernen" title="Entfernen">🗑 Entfernen</button></div>`;
  const stage = box.querySelector('.li-stage'), figs = () => [...stage.querySelectorAll('.li:not(.li-ph)')], itemOf = f => list.find(i => i.id === f.dataset.li);
  liLoad(stage, o.get);
  const mark = () => {
    const c = cur(); figs().forEach(f => f.classList.toggle('on', f.dataset.li === c?.id)); if (!c) return;
    const pos = c.m !== 'b' ? c.m : c.w > 98 ? 'b' : c.x < 1 ? 'l' : c.x + c.w > 99 ? 'r' : 'b';
    for (const t of ['l', 'b', 'r']) box.querySelector(`[data-t="${t}"]`).classList.toggle('on', pos === t);
    const n = box.querySelector('[data-t="n"]'); n.classList.toggle('on', c.m !== 'b'); n.setAttribute('aria-pressed', c.m !== 'b');
  };
  const again = () => { liStage(box, o); o.change?.(); };
  mark();

  box.querySelector('.li-tools').onclick = e => {
    const t = e.target.closest('[data-t]')?.dataset.t, c = cur(); if (!t || !c) return;
    if (t === 'x') { list.splice(list.indexOf(c), 1); return again(); }
    if (t === '-' || t === '+') { const mid = c.x + c.w / 2; c.w = clamp(c.w + (t === '+' ? 10 : -10), MIN_W, 100); if (c.m === 'b') c.x = clamp(mid - c.w / 2, 0, 100 - c.w); }
    if (t === 'b') { c.m = 'b'; c.x = (100 - c.w) / 2; delete c.n; }
    if (t === 'l' || t === 'r') { c.x = t === 'l' ? 0 : 100 - c.w; c.m = c.n ? 'b' : t; }
    if (t === 'n') {
      if (c.m !== 'b') { c.x = c.m === 'l' ? 0 : 100 - c.w; c.m = 'b'; c.n = 1; }
      else { delete c.n; c.m = c.x + c.w / 2 > 50 ? 'r' : 'l'; if (c.w > 70) c.w = 50; }
    }
    again();
  };

  stage.onpointerdown = e => {
    const f = e.target.closest('.li'); if (!f || e.button || LI.busy) return;
    e.preventDefault(); document.activeElement?.blur?.();
    sel.set(o.key, f.dataset.li); 
    const d = itemOf(f), grip = !!e.target.closest('.li-grip'), W = stage.clientWidth, x0 = e.clientX, y0 = e.clientY;
    mark();
    const snap = new Map(list.map(i => [i.id, { ...i }])), fr = f.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const gx0 = fr.left - sr.left, gy0 = fr.top - sr.top, top0 = sr.top;
    const reset = () => { for (const i of list) { const s = snap.get(i.id); if (!s.n) delete i.n; Object.assign(i, s); } };
    let cx = x0, cy = y0, on = false, spots = null, ph = null, raf = 0;
    try { stage.setPointerCapture(e.pointerId); } catch {}
    LI.busy = true;

    // Beim Start einmal ausmessen, wo Wörter und andere Bilder ohne das gezogene Bild liegen – so zappelt beim Ziehen nichts
    const begin = () => {
      on = true; if (grip) return;
      f.classList.add('drag'); f.style.width = fr.width + 'px'; f.style.marginLeft = '0';
      const s = stage.getBoundingClientRect(), rel = r => ({ x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height });
      const ws = [...stage.querySelectorAll(':scope > span[data-p]:not(.li)')].map(el => ({ el, p: +el.dataset.p, ...rel(el.getClientRects()[0] || el.getBoundingClientRect()) }));
      const end = ws[ws.length - 1]; if (ws.length > 1) end.y = Math.max(end.y, ws[ws.length - 2].y + end.h);   // unterhalb der letzten Zeile = ganz ans Ende
      spots = { ws, im: figs().filter(g => g !== f).map(el => ({ el, ...rel(el.getBoundingClientRect()) })) };
      ph = document.createElement('span'); ph.innerHTML = `<b style="aspect-ratio:${d.r}"></b>`; stage.insertBefore(ph, f);
    };
    const move = () => {
      const s = stage.getBoundingClientRect(), dx = cx - x0, dy = cy - y0 - (s.top - top0);
      if (grip) {
        const o0 = snap.get(d.id), max = d.m === 'b' ? 100 - o0.x : 100;
        d.w = clamp(o0.w + (d.m === 'r' ? -1 : 1) * dx / W * 100, MIN_W, max); if (d.w > max - 3) d.w = max;
        return place(f, d);
      }
      const gx = gx0 + dx, gy = gy0 + dy, px = cx - s.left, py = cy - s.top;
      f.style.left = gx + 'px'; f.style.top = gy + 'px';
      reset();
      const hit = spots.im.find(i => px >= i.x && px <= i.x + i.w && py >= i.y && py <= i.y + i.h);
      let before, side = 0;
      if (hit) {   // auf einem anderen Bild: linker/rechter Rand = nebeneinander, oben/unten = davor/dahinter
        const t = itemOf(hit.el), rx = (px - hit.x) / hit.w;
        side = rx < .33 ? -1 : rx > .67 ? 1 : 0;
        if (side) {
          if (t.m === 'b') { t.w = Math.min(t.w, 50); t.m = 'l'; delete t.n; }
          d.m = t.m; delete d.n; d.w = Math.min(d.w, Math.max(MIN_W, 100 - t.w));
          before = (side < 0) === (t.m === 'l') ? hit.el : hit.el.nextSibling;
        } else before = (py - hit.y) / hit.h < .5 ? hit.el : hit.el.nextSibling;
      }
      if (!side) {
        const x = clamp(gx / W * 100, 0, 100 - d.w), rest = 100 - d.w - x;
        d.m = d.n || d.w > 90 ? 'b' : x < 5 ? 'l' : rest < 5 ? 'r' : 'b';
        d.x = Math.abs(x - rest) < 8 ? (100 - d.w) / 2 : x < 3 ? 0 : rest < 3 ? 100 - d.w : x;
      }
      if (!hit) {
        const ws = spots.ws, near = ws.reduce((a, b) => Math.abs(b.y - gy) < Math.abs(a.y - gy) ? b : a), line = ws.filter(w => Math.abs(w.y - near.y) < 6);
        // eigene Zeile: wenn möglich am Satzanfang trennen
        before = (d.m === 'b' && line.find(w => /(^|[.!?…:\n])\s*$/.test(text.slice(0, w.p))) || line[0]).el;
      }
      while (before && (before === f || before === ph)) before = before.nextSibling;
      if (ph.nextSibling !== before && !(ph.nextSibling === f && f.nextSibling === before)) stage.insertBefore(ph, before);
      place(ph, d); ph.classList.add('li-ph');
      figs().forEach(g => { if (g !== f) place(g, itemOf(g)); });
    };
    const loop = () => {   // am Bildschirmrand mitscrollen
      if (on && !grip) { const v = cy < 90 ? cy - 90 : cy > innerHeight - 150 ? cy - innerHeight + 150 : 0; if (v) { const y = scrollY; scrollBy(0, clamp(v / 5, -14, 14)); if (scrollY !== y) move(); } }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const fin = ok => {
      cancelAnimationFrame(raf); LI.busy = false; stage.onpointermove = stage.onpointerup = stage.onpointercancel = null; window.removeEventListener('keydown', onKey, true);
      if (!on) return;
      if (!ok) reset();
      else if (!grip) {   // neue Reihenfolge und Textstelle aus der Vorschau ablesen
        let n = ph.nextSibling; while (n && (n === f || !n.dataset?.p)) n = n.nextSibling;
        d.p = n ? +n.dataset.p : text.length;
        const seq = [...stage.children].filter(c => c === ph || (c !== f && c.matches('.li'))).map(c => c === ph ? d.id : c.dataset.li);
        list.sort((a, b) => seq.indexOf(a.id) - seq.indexOf(b.id));
      }
      again();
    };
    const onKey = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); fin(false); } };
    window.addEventListener('keydown', onKey, true);
    stage.onpointermove = ev => { if (ev.pointerId !== e.pointerId) return; cx = ev.clientX; cy = ev.clientY; if (!on) { if (Math.hypot(cx - x0, cy - y0) < 5) return; begin(); } move(); };
    stage.onpointerup = ev => { if (ev.pointerId === e.pointerId) fin(true); };
    stage.onpointercancel = ev => { if (ev.pointerId === e.pointerId) fin(false); };
  };
}

// ---------------------------------------------------------------- Bild groß ansehen
export function liZoom(src) {
  const el = document.createElement('div'); el.className = 'li-zoom'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Bild');
  el.innerHTML = '<img alt="Bild"><button type="button" aria-label="Schließen">✕</button>'; el.querySelector('img').src = src;
  const close = () => { el.remove(); window.removeEventListener('keydown', key, true); window.removeEventListener('hashchange', close); };
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  el.onclick = close; window.addEventListener('keydown', key, true); window.addEventListener('hashchange', close);
  document.body.appendChild(el); el.querySelector('button').focus();
}
