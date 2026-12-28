{
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const qs = new URLSearchParams(location.search), PREVIEW = !/github\.io$|^localhost$|^127\.|\.test$/.test(location.hostname), PHONE = 'index.html'; /*PHONE*/
const FLOORS = ['RUQ', 'Ward', 'ICU'], FCOL = ['#6fdc8c', '#e6d35a', '#ff5a4f'];
const store = { get() { try { const s = JSON.parse(localStorage.getItem('ruq.host')); return s || null; } catch { return null; } }, set(s) { try { localStorage.setItem('ruq.host', JSON.stringify(s)); } catch {} } };
const blank = () => ({ room: rid(5), key: rid(14), e: Date.now(), step: 0, players: {}, ans: {}, got: {}, done: {}, hand: {}, seen: {}, rd: {}, start: 0 });
// The room code stays the same on this computer, so old links and QR codes keep working. Names and votes older than an hour are dropped.
const load = () => { const s = PREVIEW ? null : store.get(); if (!s) return blank(); return qs.has('new') || Date.now() - s.saved > 36e5 ? { ...blank(), room: s.room, key: s.key } : { ...blank(), ...s }; };
let S = load(), off = false, here = new Map(), n = Date.now(), y = Date.now() % 1e6, ph = 'idle', endAt = 0, bots = false, timers = [], cur, dirty = 0;
S.e = S.e || Date.now();
const save = () => { if (PREVIEW || bots || off) return; clearTimeout(dirty); dirty = setTimeout(() => { if (!off && !bots) store.set({ ...S, saved: Date.now() }); }, 250); };
const isBot = p => p.startsWith('b-'), P = () => Object.keys(S.players), scored = q => q && !q.free;
// A phone counts while it keeps saying hello (every 25 s). Closed pages drop out.
const live = p => isBot(p) || Date.now() - (here.get(p) || 0) < 8e4, inRoom = () => P().filter(live);
const brokers = PREVIEW ? [] : qs.get('b') ? qs.get('b').split(',') : null;
const bus = new Bus(S.room, ['a', 'c-' + S.key], onMsg, (up, fresh) => { $('link').className = up ? 'on' : ''; if (fresh) { y++; push(); pushNotes(); } }, brokers, true);
bus.onKid = () => { push(); if (S.last) bus.send('r', S.last, true, 'r'); };
const joinURL = () => { const u = new URL('./', location.href); u.search = '?r=' + S.room + (qs.get('b') ? '&b=' + encodeURIComponent(qs.get('b')) : ''); return u.href; };
const qr = t => { const q = qrcode(0, 'M'); q.addData(t); q.make(); const c = q.getModuleCount(); let d = ''; for (let r = 0; r < c; r++) for (let x = 0; x < c; x++) if (q.isDark(r, x)) d += `M${x} ${r}h1v1h-1z`; return `<svg viewBox="-1 -1 ${c + 2} ${c + 2}" shape-rendering="crispEdges"><path fill="#000" d="${d}"/></svg>`; };

let shown = new Set(), showSplit = false;
// ---------- messages ----------
function onMsg(t, o) {
  if (off) return;
  if (t[0] === 'c') return cmd(o.c);
  if (t !== 'a' || typeof o.p !== 'string' || !/^[A-Z0-9]{6}$/.test(o.p)) return;
  if (o.bye) { here.delete(o.p); return joined(); } here.set(o.p, Date.now());
  if (!S.players[o.p]) { if (P().length >= 800) return; S.players[o.p] = {}; }
  const pl = S.players[o.p]; pl.n = String(o.n || 'Guest').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g, '').trim().slice(0, 14) || 'Guest';
  if (o.id && (o.w === undefined || o.w === (S.rd[o.id] || 0))) take(o.p, o.id, o.v); joined(); save();
}
function take(p, id, v) {
  if (!cur.q || cur.id !== id || !(ph === 'open' || ph === 'closed')) return; const k = cur.q.k, int = x => Number.isInteger(x);
  if (k === 'choice' ? !(int(v) && v >= 0 && v < cur.q.o.length) : k === 'tf' ? !(v === 0 || v === 1) : k === 'slider' ? !(int(v) && v >= 0 && v <= 100) : k === 'tap' ? !(Array.isArray(v) && v.length === 2 && v.every(x => typeof x === 'number' && x >= 0 && x <= 1)) : !(Array.isArray(v) && v.length === cur.q.pick && new Set(v).size === v.length && v.every(x => int(x) && x >= 0 && x < cur.q.o.length))) return;
  const A = S.ans[id] = S.ans[id] || {}, same = A[p] && JSON.stringify(A[p].v) === JSON.stringify(v); if (!same) A[p] = { v, t: Math.max(0, Math.min(1, 1 - (endAt - Date.now()) / 1000 / cur.q.dur)) };
  if (id === 'who') S.players[p].g = v; counter();
}
function push() {
  if (!cur || off) return; again.hidden = !(cur.q && ph !== 'open' && ph !== 'clip' && ph !== 'read'); film.hidden = !hasFilm(); const q = cur.q, o = { e: S.e, n: ++n, y, id: cur.id, w: S.rd[cur.id] || 0, ph: q ? (ph === 'clip' ? 'idle' : ph) : cur.kind === 'lobby' ? 'lobby' : cur.kind === 'end' ? 'end' : 'idle' };
  if (q && (ph === 'open' || ph === 'closed')) Object.assign(o, { k: q.k, q: q.q, dur: q.dur, left: Math.max(0, (endAt - Date.now()) / 1000) }, q.o && { o: q.o }, q.pick && { pick: q.pick });
  bus.send('s', o, true, 's');
}
const pushNotes = () => cur && !off && bus.send('n-' + S.key, { i: S.step, ph, c: Object.keys(S.ans[cur.id] || {}).length, j: inRoom().length, start: S.start, sl: slideAt, ev: cur.ev ? 1 : 0, vd: hasFilm() ? 1 : 0, up: bus.up }, true, 'n');
setInterval(() => { if (ph === 'open') push(); pushNotes(); }, 4000);
setInterval(() => { if (ph !== 'open') push(); }, 15000);
setInterval(() => joined(), 5000);

// ---------- flow ----------
// ---------- slide count and time taken ----------
const TOTAL = 35, mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); let slideAt = Date.now(), slideId = null;
const clockIn = () => { const t = Date.now(); if (slideId && slideId !== 'lobby') { S.tm = S.tm || {}; S.tm[slideId] = (S.tm[slideId] || 0) + (t - slideAt) / 1000; } slideAt = t; slideId = cur.id; clock(); };
function clock() { const e = S.start ? (Date.now() - S.start) / 1000 : 0; $('tim').innerHTML = S.step && S.start ? `Slide ${S.step} / ${DECK.length - 1}<b class="${e > TOTAL * 60 ? 'over' : ''}">${mmss(e)}</b>` : ''; }
setInterval(clock, 1000);
const later = (f, ms) => timers.push(setTimeout(f, ms));
function go(i) {
  if (off) return;
  timers.forEach(clearTimeout); timers = []; S.step = Math.max(0, Math.min(DECK.length - 1, i)); cur = DECK[S.step];
  if (cur.q && S.done[cur.id] && S.hand[cur.id] === undefined && !Object.keys(S.ans[cur.id] || {}).length) wipe(cur.id); // nobody voted last time: ask again
  if (S.step > 0 && !S.start) S.start = Date.now(); clockIn();
  ph = cur.q ? (S.done[cur.id] ? 'reveal' : 'open') : 'idle'; vitals(cur.v === undefined ? target : cur.v); lift(cur.acu); closeEv(); $('src').innerHTML = (cur.src ? `<span>${esc(cur.src)}</span>` : '') + (cur.ev ? `<button data-ev><em>EBM</em>${cur.ev.map(k => esc(EV[k].c)).join(' · ')}</button>` : ''); $('sec').textContent = cur.sec; $('view').classList.toggle('cover', S.step < 2); $('notes').textContent = cur.notes;
  stopClip(); background(cur.bg);
  if (cur.clip && ph !== 'reveal' && !S.seen[cur.id] && canPlay(cur.clip)) { S.seen[cur.id] = 1; ph = 'clip'; $('main').innerHTML = ''; playClip(cur.clip, cur.cap, () => { ph = cur.q ? 'open' : 'idle'; begin(); }); push(); pushNotes(); save(); return; }
  begin();
}
// Cases with highlights: 5 seconds to read, then the highlights and the vote start together (or on a forward click).
const READ = 5000; let readAt = 0, skipRead = false;
function openVote() { if (ph !== 'read') return; ph = 'open'; const w = document.querySelector('.wait'); if (w) w.classList.remove('wait'); begin(true); }
function begin(drawn) { if (!drawn && ph === 'open' && !skipRead && (cur.html || '').includes('<mark>')) { ph = 'read'; readAt = Date.now() + READ; later(openVote, READ); } skipRead = false; if (!drawn) draw(); if (ph === 'open') { endAt = Date.now() + cur.q.dur * 1000; later(close, cur.q.dur * 1000); botVotes(); counter(); } push(); pushNotes(); save(); }
// ---------- short AI-generated videos: arrivals, and the ending the room voted for ----------
// A video that hasn't loaded or won't play is skipped, so it can never hold up the session.
const VID = {}, NAMES = [...new Set(DECK.flatMap(d => [d.clip, d.bg, ...(d.q && d.q.end || [])]).filter(Boolean))];
NAMES.forEach(n => { const v = VID[n] = document.createElement('video'); v.src = 'clips/' + n + '.mp4'; v.preload = 'auto'; v.playsInline = true; v.load(); });
let clipDone = null, clipOn = null, clipWatch, muted = false;
const canPlay = n => VID[n] && !VID[n].error && VID[n].readyState >= 3;
function start(v, fail) { v.currentTime = 0; v.muted = muted; const p = v.play(); if (p) p.catch(() => { v.muted = true; const q = v.play(); if (q) q.catch(fail); }); }
function playClip(n, cap, done) {
  const v = VID[n], el = $('clip'); stopClip(); clipOn = v; clipDone = done || null; el.replaceChildren(v); const c = document.createElement('p'); c.textContent = cap || ''; const s = document.createElement('small'); s.textContent = 'AI-generated scene'; el.append(c, s); el.classList.add('on');
  let last = -1, still = 0; clipWatch = setInterval(() => { still = v.currentTime === last ? still + 1 : 0; last = v.currentTime; if (still >= 6) endClip(); }, 500);
  v.onended = v.onerror = endClip; start(v, endClip);
}
function stopClip() { clearInterval(clipWatch); if (clipOn) { clipOn.onended = clipOn.onerror = null; clipOn.pause(); } clipOn = clipDone = null; $('clip').classList.remove('on'); }
function endClip() { if (!clipOn) return; const d = clipDone; stopClip(); if (d) d(); }
function background(n) { const b = $('bg'); const old = b.querySelector('video'); if (old) old.pause(); $('stage').classList.toggle('film', !!n && canPlay(n)); if (n && canPlay(n)) { b.replaceChildren(VID[n]); start(VID[n], () => {}); } else b.replaceChildren(); }
const topVote = () => { const q = cur.q, h = S.hand[cur.id], A = S.ans[cur.id] || {}; if (h !== undefined) return h; if (!Object.keys(A).length) return -1; const c = tally(q, A); return c.indexOf(Math.max(...c)); };
function ending() { const t = topVote(), q = cur.q; if (t < 0 || !canPlay(q.end[t])) return; playClip(q.end[t], q.fx[t][0]); }
const watch = () => { if (clipOn) { clipOn.currentTime = 0; return; } if (cur.clip && canPlay(cur.clip) && (ph === 'read' || ph === 'open' || ph === 'closed')) { delete S.seen[cur.id]; wipe(cur.id); return go(S.step); } if (ph === 'open') return; if (cur.clip && canPlay(cur.clip)) playClip(cur.clip, cur.cap); else if (cur.q && cur.q.end && ph === 'reveal') ending(); else if (cur.bg) go(S.step); };
function close() { if (ph !== 'open') return; ph = 'closed'; endAt = Math.min(endAt, Date.now()); counter(); push(); pushNotes(); }
const wipe = id => { for (const k of ['done', 'got', 'ans', 'hand']) delete S[k][id]; S.rd[id] = (S.rd[id] || 0) + 1; };
function fresh() { Object.assign(S, { e: Date.now(), ans: {}, got: {}, done: {}, hand: {}, seen: {}, start: 0, last: null, tm: {} }); slideId = null; for (const p of P()) if (!live(p)) delete S.players[p]; }
function next() { if (off) return; if (clipOn) return endClip(); if (evAt >= 0) return closeEv(); if ($('qrbox').classList.contains('on')) return toggleQR(); if (ph === 'read') return openVote(); if (ph === 'open') return close(); if (ph === 'closed') return reveal(); if (S.step === 0) fresh(); go(S.step + 1); }
const back = () => clipOn && ph === 'reveal' ? endClip() : evAt >= 0 ? closeEv() : go(S.step - 1);
// ---------- EBM: article header and data, one paper at a time ----------
let evAt = -1; const closeEv = () => { evAt = -1; $('ev').classList.remove('on'); };
function evidence() {
  if (!cur.ev || ph === 'read' || ph === 'open' || ph === 'clip' || clipOn || off) return; if (++evAt >= cur.ev.length) return closeEv(); const k = cur.ev[evAt], e = EV[k];
  $('ev').innerHTML = `<div class="hd">${EVPIC.includes(k) ? `<img src="ev/${k}.webp" alt="${esc(e.t)}">` : `<small>${esc(e.j)}</small><b>${esc(e.t)}</b><span>${esc(e.a)} PMID ${e.pm}</span>`}</div><p class="kd"><em>EBM</em><b>${esc(e.k)}.</b> ${esc(e.n)}.</p><div class="st" style="--n:${e.s.length}">${e.s.map(x => `<div><strong>${x[0]}</strong><p>${x[1]}</p></div>`).join('')}</div><p class="us">${e.u}</p><small class="ct">${esc(e.a)} ${esc(e.j)}. ${e.doi ? 'doi.org/' + esc(e.doi) : 'PMID ' + e.pm}${cur.ev.length > 1 ? `<i>${evAt + 1} of ${cur.ev.length}</i>` : ''}</small>`;
  $('ev').classList.add('on');
}
function reopen() { if (!cur.q || off) return; wipe(cur.id); skipRead = true; go(S.step); }
function more() { if (cur.q && (ph === 'open' || ph === 'closed')) { timers.forEach(clearTimeout); timers = []; ph = 'open'; endAt = Math.max(endAt, Date.now()) + 15000; later(close, endAt - Date.now()); push(); counter(); } }
function cmd(c) { const f = { next, back, more, again: reopen, ev: evidence, film: watch }[c]; if (f) f(); }

// ---------- scoring ----------
const near = (p, q) => { const x = p[0] * 400, w = p[1] * 480; let m = 1e9; for (let i = 0; i < q.zone.length - 1; i++) { const [a, b] = [q.zone[i], q.zone[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (w - a[1]) * dy) / (dx * dx + dy * dy))); m = Math.min(m, Math.hypot(x - a[0] - t * dx, w - a[1] - t * dy)); } return m <= q.rad; };
const frac = (q, v) => q.k === 'tap' ? +near(v, q) : q.k === 'multi' ? v.filter(x => q.ans.includes(x)).length / q.pick : +(v === q.ans);
const totals = () => { const T = {}; for (const id in S.got) for (const p in S.got[id]) T[p] = (T[p] || 0) + S.got[id][p]; return T; };
function reveal() {
  const q = cur.q, A = S.ans[cur.id] || {}; ph = 'reveal'; S.done[cur.id] = 1; const g = {};
  if (scored(q)) { for (const p in A) { const f = frac(q, A[p].v); g[p] = f ? Math.round((600 + 400 * (1 - A[p].t)) * f) : 0; } S.got[cur.id] = g; }
  const T = totals(), order = P().filter(p => live(p) || T[p]).sort((a, b) => (T[b] || 0) - (T[a] || 0)), s = {}; let rank = 0, prev = -1;
  order.forEach((p, i) => { const t = T[p] || 0; if (t !== prev) { rank = i + 1; prev = t; } if (!isBot(p)) s[p] = [t, rank, order.length, A[p] ? (g[p] || 0) : -1]; });
  S.last = { id: cur.id, free: q.free ? 1 : 0, a: q.right || (q.o && Number.isInteger(q.ans) ? q.o[q.ans] : ''), s }; bus.send('r', S.last, true, 'r'); push(); pushNotes(); draw(true); save(); if (q.end) later(ending, 3200);
}
const tally = (q, A) => { const c = Array(q.k === 'tf' ? 2 : q.o.length).fill(0); for (const p in A) [].concat(A[p].v).forEach(x => c[x]++); return c; };
const right = id => { const q = DECK.find(d => d.id === id).q, A = S.ans[id] || {}, k = Object.keys(A); return k.length ? k.reduce((s, p) => s + frac(q, A[p].v), 0) / k.length : null; };
const pc = (a, b) => b ? Math.round(a / b * 100) : 0;
function split(q, A) { const G = [[1, 2], [3, 4]].map(gs => Object.keys(A).filter(p => gs.includes(S.players[p] && S.players[p].g))); if (G.some(x => x.length < 5)) return ''; const f = x => pc(x.reduce((s, p) => s + (frac(q, A[p].v) === 1), 0), x.length); return `Correct: residents ${f(G[0])}%, specialists and consultants ${f(G[1])}%`; }

// ---------- drawing ----------
const nb = s => s.replace(/(\d) (?=(mg|g|L|h|s|mm|cm|µmol|mmol|days)\b)/g, '$1\u00a0').replace(/(\d)–(?=\d)/g, '$1\u2060–\u2060');
DECK.forEach(d => { if (d.html) d.html = nb(d.html); });
const foot = () => `<div class="foot"><div class="tb"><b id="tb"></b></div><div class="cnt"><span><b id="cn">0</b> <span id="of"></span></span><span id="clk"></span></div></div>`;
function draw(fresh) {
  const m = $('main'), q = cur.q, A = S.ans[cur.id] || {}, N = Object.keys(A).length, R = ph === 'reveal';
  if (cur.kind === 'lobby') { m.innerHTML = `<div class="lobby"><div class="qr">${PREVIEW ? '<div style="color:#071114;font-size:42px;font-weight:700;line-height:1.2;height:100%;display:grid;place-items:center;text-align:center">The QR code appears here once the site is live</div>' : qr(joinURL())}</div><div><h1>Scan. Nickname. Go.</h1><p class="u">${PREVIEW ? 'Rehearsal with simulated doctors' : `Or open ${esc(joinURL().replace(/^https?:\/\//, '').replace(/\?.*/, ''))}<br>and enter <b>${S.room}</b>`}</p><p class="n"><b id="jn">0</b>in the room</p><div class="chips" id="chips"></div></div><p class="one">One <i>Pulse</i> Across Every Center.</p></div>`; shown = new Set(); return joined(); }
  if (cur.kind === 'open') { const c = inRoom().length; m.innerHTML = `<div class="open"><p>It is 02:00. RUQ pain.</p><p>Three patients. ${c > 1 ? c + ' doctors.' : 'One room.'}</p><p>You decide what happens next.</p><div><h1>RUQ to <em>ICU</em></h1><span>Hepatobiliary emergencies, decided by the room</span><span>Dr. Musawi Al Taha, Emergency Medicine Resident (R3), Eastern Health Cluster</span></div></div><p class="one">One <i>Pulse</i> Across Every Center.</p>`; return; }
  if (cur.kind === 'myth') { const c = tally(q, A), a = pc(c[0], N); m.innerHTML = `<div class="mythq"><h1>${q.q}</h1>${R ? `<div class="verd ${q.ans ? 'f' : 'm'}">${q.ans ? 'Fact' : 'Myth'}</div><p class="why">${q.why}</p>${N ? `<div class="vs"><div style="flex-basis:${Math.max(20, Math.min(80, a))}%">Myth ${a}%</div><div style="flex:1">Fact ${100 - a}%</div></div>` : ''}` : foot()}</div>`; if (!R) counter(); return; }
  if (cur.kind === 'report') return report(m); if (cur.kind === 'podium') return podium(m);
  if (!q) { m.innerHTML = cur.html; return; }
  let r = ''; const six = q.k === 'multi' ? ' six' : '';
  if (q.k === 'choice' || q.k === 'multi') {
    const c = tally(q, A), hand = S.hand[cur.id]; let idx = q.o.map((_, i) => i); if (R && q.rank) idx.sort((a, b) => c[b] - c[a]);
    const top = hand !== undefined ? hand : N ? c.indexOf(Math.max(...c)) : -1, yes = i => [].concat(q.ans === undefined ? [] : q.ans).includes(i);
    r = `<h2>${q.q}</h2><div class="${six}">` + idx.map((i, j) => `<div class="opt${R && yes(i) ? ' yes' : R && q.ans !== undefined ? ' no' : R && q.rank && !j && N ? ' yes' : ''}"><u data-w="${R ? c[i] / Math.max(1, N) : 0}"></u><i>${'ABCDEF'[i]}</i><span>${q.o[i]}</span>${R && N ? `<b>${pc(c[i], N)}%</b>` : ''}</div>`).join('') + '</div>';
    if (R && q.guide) { r += `<div class="gd"><h3><em>EBM</em>What the guidelines say${top >= 0 ? `<small>Highlighted: supports ${'ABCDEF'[top]}</small>` : ''}</h3>${q.guide.map(g => `<div class="${g[2].includes(top) ? 'on' : ''}"><b>${g[0]}</b><p>${g[1]}</p></div>`).join('')}</div>`; } else if (R && q.fx) {
      let f, ok, lead; if (q.k === 'multi') { const t3 = c.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, q.pick).map(x => x[1]); ok = N && t3.every(yes); if (N) f = q.fx[ok ? 0 : 1]; lead = 'Top three orders'; } else if (top >= 0) { f = q.fx[top]; ok = yes(top) || (q.open ? 2 : 0); lead = 'The room chose ' + 'ABCDEF'[top]; }
      if (f) { r += `<div class="fx${ok === 2 ? ' op' : ok ? ' ok' : ''}"><b>${lead}. ${f[0]}.</b><p>${f[1]}</p><small>${(showSplit && split(q, A)) || (q.open ? 'No single right answer: the guidelines disagree' : 'Teaching scenario')}</small></div>`; later(() => { vitals(f[2]); lift(f[3]); }, fresh ? 900 : 0); }
    }
  } else if (q.k === 'slider') r = `<h2>${q.q}</h2>` + (R ? hist(q, A) : `<div class="big" style="margin:auto 0"><p style="font-size:38px">Drag the circle on your phone from 0 to 100%.</p></div>`);
  else if (q.k === 'tap') r = `<h2>${R ? q.th : q.q}</h2><div class="maps"><div class="map" id="map">${treeSVG()}${R ? `<svg viewBox="0 0 400 480" style="position:absolute;inset:0;width:100%;height:100%;z-index:2"><ellipse cx="${q.stone[0]}" cy="${q.stone[1]}" rx="${q.stone[2]}" ry="${q.stone[3]}" fill="#2b1a10" stroke="#fff" stroke-width="3"/></svg>` : ''}</div><div class="stack" style="justify-content:center">${R ? big(N ? pc(Object.values(A).filter(a => near(a.v, q)).length, N) + '%' : q.right, N ? q.tl : '') + `<p style="font-size:30px">${q.tp}</p>` : '<p style="font-size:36px">Tap the same picture on your phone.</p>'}</div></div>`;
  m.innerHTML = `<div class="poll${ph === 'read' ? ' wait' : ''}">${cur.html}<div class="q">${r}${R ? '' : foot()}</div></div>`;
  if (R && q.k === 'tap') heat(A, q, fresh); requestAnimationFrame(() => requestAnimationFrame(() => m.querySelectorAll('.opt u').forEach(u => u.style.transform = `scaleX(${u.dataset.w})`))); if (!R) counter();
}
const med = a => { a = [...a].sort((x, z) => x - z); return a.length ? a[Math.floor(a.length / 2)] : null; };
function hist(q, A) {
  const vals = o => Object.values(o || {}).map(a => a.v), now = vals(A), old = q.prev ? vals(S.ans[q.prev]) : [], bin = v => { const b = Array(11).fill(0); v.forEach(x => b[Math.round(x / 10)]++); return b.map(x => x / Math.max(1, v.length)); };
  if (!now.length) return '<p style="font-size:36px">No votes came in. Ask the room for a number out loud.</p>'; const a = bin(now), b = old.length ? bin(old) : null, mx = Math.max(...a, ...(b || [])), X = i => 45 + i * 80, H = 400;
  const col = (v, i, w, c, o) => `<rect x="${X(i) - w / 2}" y="${60 + H - v / mx * H}" width="${w}" height="${v / mx * H}" rx="7" fill="${c}" opacity="${o}"/>`;
  return `<svg viewBox="0 0 900 530" style="width:100%;flex:1;min-height:0" font-family="Archivo,sans-serif">${b ? b.map((v, i) => col(v, i, 72, '#4d6d77', .75)).join('') : ''}${a.map((v, i) => col(v, i, b ? 44 : 66, b ? '#ffb454' : '#4fd6c0', 1)).join('')}<path d="M0 461H900" stroke="#45626b" stroke-width="3"/>${[0, 2, 4, 6, 8, 10].map(i => `<text x="${X(i)}" y="500" fill="#a6babb" font-size="27" text-anchor="middle">${i * 10}%</text>`).join('')}${q.mark ? `<path d="M${45 + q.mark[0] * 8} 46V460" stroke="#fff" stroke-width="4" stroke-dasharray="10 9"/><text x="${45 + q.mark[0] * 8 + 8}" y="34" fill="#fff" font-size="28" font-weight="700" text-anchor="end">Textbook ${q.mark[1]}</text>` : ''}</svg><p class="line" style="margin-top:6px">${b ? `Before the scan the room said <b style="color:#9db9c2">${med(old)}%</b>. Now it says <b style="color:var(--am)">${med(now)}%</b>.` : `The middle of the room says <b style="color:var(--teal)">${med(now)}%</b>. The range is ${Math.min(...now)} to ${Math.max(...now)}%.`}</p>`;
}
function heat(A, q, fresh) { const c = document.createElement('canvas'); c.width = 500; c.height = 600; $('map').append(c); const g = c.getContext('2d'), v = Object.values(A); let i = 0; const step = () => { if (!c.isConnected) return; for (let k = 0; k < (fresh ? Math.ceil(v.length / 45) : v.length) && i < v.length; k++, i++) { const [x, w] = v[i].v, ok = near(v[i].v, q); g.beginPath(); g.arc(x * 500, w * 600, 13, 0, 7); g.fillStyle = ok ? '#6fdc8c99' : '#ff5a4f99'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff9'; g.stroke(); } if (i < v.length) requestAnimationFrame(step); }; step(); }
function report(m) {
  const ids = DECK.filter(d => scored(d.q)).map(d => [d.t.replace(/^Patient \d: /, '').replace(/^./, c => c.toUpperCase()), d, right(d.id)]).filter(x => x[2] !== null);
  if (!ids.length) { m.innerHTML = '<h1>The room’s results appear here after the votes</h1>'; return; } const lo = Math.min(...ids.map(x => x[2]));
  m.innerHTML = `<h1 style="margin-bottom:22px!important">${`Most of the room was right on ${ids.filter(x => x[2] > .5).length} of ${ids.length}`}</h1><div class="rep">${ids.map(([t, d, r]) => `<div class="${r === lo ? 'lo' : ''}"><span>${d.kind === 'myth' ? 'Myth: ' + d.lab : t}</span><i><u style="width:${r * 100}%"></u></i><b>${Math.round(r * 100)}%</b></div>`).join('')}</div>`;
}
function podium(m) { const T = totals(), top = P().filter(p => T[p] && !S.players[p].hid).sort((a, b) => T[b] - T[a]).slice(0, 5); m.innerHTML = `<h1>Top of the room</h1><div class="pod">${top.map((p, i) => `<div class="${i ? '' : 'g'}" style="animation-delay:${(top.length - 1 - i) * .7}s"><i>${i + 1}</i><span><button data-hide="${p}">${esc(S.players[p].n)}</button></span><b>${T[p].toLocaleString('en')}</b></div>`).join('') || '<p>No scores yet.</p>'}</div>`; }
function joined() {
  const c = inRoom().length; $('join').textContent = c ? c + ' joined' : ''; if (cur && cur.kind === 'lobby') { $('jn').textContent = c; const box = $('chips'); for (const b of [...box.children]) if (!live(b.dataset.hide)) { shown.delete(b.dataset.hide); b.remove(); } for (const p of inRoom()) if (!shown.has(p) && !S.players[p].hid) { shown.add(p); const b = document.createElement('button'); b.className = 'new'; b.dataset.hide = p; b.textContent = S.players[p].n; box.prepend(b); while (box.children.length > 42) box.lastChild.remove(); } else for (const b of box.children) if (b.dataset.hide === p && b.textContent !== S.players[p].n) b.textContent = S.players[p].n; } counter();
}
function counter() { const c = $('cn'); if (!c) return; const a = Object.keys(S.ans[cur.id] || {}).length, j = Math.max(a, inRoom().length); c.textContent = a; $('of').textContent = j ? 'of ' + j + ' answered' : 'answered'; c.style.color = j && a >= j ? 'var(--gr)' : ''; if (ph === 'closed') $('clk').textContent = 'Time is up'; }
document.addEventListener('click', e => { if (e.target.closest('#src [data-ev], #ev')) { e.target.closest('button')?.blur(); return evidence(); } const h = e.target.dataset && e.target.dataset.hide; if (h) { S.players[h].hid = 1; e.target.closest('.pod') ? draw() : e.target.remove(); save(); } });

// ---------- monitor ----------
let now = null, target = null, from = null, t0 = 0; const g = $('ecg').getContext('2d');
$('vit').innerHTML = [['HR', 'v1'], ['BP', 'v2'], ['SpO₂', 'v3'], ['Temp °C', 'v4']].map(x => `<div><span>${x[0]}</span><b id="${x[1]}"></b></div>`).join('');
function vitals(v) { $('mon').classList.toggle('vt', !!v); if (!v) { target = now = null; $('vit').style.opacity = 0; return; } from = now || v; target = v; t0 = performance.now(); $('vit').style.opacity = 1; }
function lift(a) { const n = Math.min(a, 2), c = $('lift').querySelector('i'); c.style.transform = `translateY(${n * 776 / 3}px)`; c.style.background = FCOL[n]; $('stage').className = 'a' + a; $('lift').querySelectorAll('div').forEach((d, i) => d.className = i === n ? 'on' : ''); }
FLOORS.forEach((f, i) => { const d = document.createElement('div'); d.style.top = i * 100 / 3 + '%'; d.textContent = f; $('lift').append(d); });
let px = 0, beat = 0, last = performance.now(), ly = 90, sound = false, ac;
const G = (p, m, s, a) => a * Math.exp(-((p - m) ** 2) / (2 * s * s)), wave = p => G(p, .18, .025, 9) - G(p, .27, .008, 9) + G(p, .295, .009, 78) - G(p, .32, .01, 18) + G(p, .53, .045, 15);
function frame(t) {
  const dt = Math.min(.05, (t - last) / 1000); last = t;
  if (target) { const k = Math.min(1, (t - t0) / 2600), e = k * k * (3 - 2 * k), L = (a, b) => a + (b - a) * e; now = { hr: L(from.hr, target.hr), bp: [L(from.bp[0], target.bp[0]), L(from.bp[1], target.bp[1])], sp: L(from.sp, target.sp), tc: L(from.tc, target.tc) }; const set = (i, x, bad) => { const el = $(i); if (el.textContent !== x) el.textContent = x; el.style.color = bad ? 'var(--red)' : ['var(--gr)', '#fff', 'var(--teal)', 'var(--am)'][i[1] - 1]; }; set('v1', String(Math.round(now.hr)), now.hr > 120); set('v2', Math.round(now.bp[0]) + '/' + Math.round(now.bp[1]), now.bp[0] < 90); set('v3', String(Math.round(now.sp)), now.sp < 92); set('v4', now.tc.toFixed(1), now.tc >= 39); }
  const W = target ? 950 : 1390, hr = now ? now.hr : 72, bad = now && (now.hr > 120 || now.bp[0] < 90), steps = Math.max(1, Math.round(dt * 260));
  g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = bad ? '#ff5a4f' : target ? '#6fdc8c' : '#2f7f74';
  for (let i = 0; i < steps; i++) { const nx = px + 1, b0 = beat; beat = (beat + 1 / 260 * hr / 60) % 1; if (b0 < .29 && beat >= .29 && sound && target) beep(bad); const w = 112 - wave(beat) * (target ? 1 : .55); if (nx > W) { px = 0; ly = w; g.clearRect(0, 0, 40, 160); continue; } g.clearRect(nx, 0, 46, 160); g.beginPath(); g.moveTo(px, ly); g.lineTo(nx, w); g.stroke(); px = nx; ly = w; }
  if (ph === 'read') { const c = $('clk'), s = 'Voting opens in ' + Math.max(1, Math.ceil((readAt - Date.now()) / 1000)) + ' s'; if (c && c.textContent !== s) c.textContent = s; }
  if (ph === 'open') { const l = Math.max(0, (endAt - Date.now()) / 1000), b = $('tb'); if (b) { b.style.transform = `scaleX(${Math.min(1, l / cur.q.dur)})`; const s = Math.ceil(l) + ' s'; if ($('clk').textContent !== s) $('clk').textContent = s; } }
  requestAnimationFrame(frame);
}
let wasLive = false; setInterval(() => { if (!!target !== wasLive) { wasLive = !!target; g.clearRect(0, 0, 1920, 160); px = 0; } }, 200);
function beep(b) { try { ac = ac || new AudioContext(); const o = ac.createOscillator(), v = ac.createGain(); o.frequency.value = b ? 760 : 620; v.gain.setValueAtTime(.06, ac.currentTime); v.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + .09); o.connect(v).connect(ac.destination); o.start(); o.stop(ac.currentTime + .1); } catch {} }

// ---------- rehearsal: simulated doctors, never sent anywhere ----------
const BN = 'Abu Ali,Noura,ERCP Eric,Dr. Bile,Hassan,Murphy,Sara,Fahad,Reynolds,Lama,Kupffer,Yousef,Charcot,Reem,Oddi,Khalid,Huda,Stone Cold,Maha,Omar,Vater,Zahra,Majed,Asma,Rigler,Faisal,Night shift,Dana,Saleh,Amal'.split(',');
function rehearse() {
  bots = !bots; $('badge').textContent = bots ? 'Rehearsal: simulated votes' : '';
  if (!bots) { P().filter(isBot).forEach(p => { delete S.players[p]; for (const k of ['ans', 'got']) for (const id in S[k]) delete S[k][id][p]; }); for (const id in S.done) if (!Object.keys(S.ans[id] || {}).length) delete S.done[id]; go(S.step); joined(); return; }
  for (let i = 0; i < 118; i++) setTimeout(() => { if (!bots) return; S.players['b-' + i] = { n: BN[i % BN.length] + (i >= BN.length ? ' ' + (1 + Math.floor(i / BN.length)) : ''), g: pickW(DECK[2].q.w) }; joined(); }, cur && cur.kind === 'lobby' ? i * 35 : 0); setTimeout(() => ph === 'open' && botVotes(), 60);
}
const pickW = w => { let r = Math.random() * w.reduce((a, b) => a + b), i = 0; while ((r -= w[i]) > 0) i++; return Math.min(i, w.length - 1); }, gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += Math.random(); return (s - 3) / .7; };
function botVotes() {
  if (!bots) return; const q = cur.q, id = cur.id; P().filter(isBot).forEach(p => later(() => {
    let v; if (q.k === 'slider') v = Math.max(0, Math.min(100, Math.round((q.w[0] + gauss() * q.w[1]) / 5) * 5)); else if (q.k === 'tap') { const ok = Math.random() < q.hit, z = q.zone[Math.floor(Math.random() * q.zone.length)], c = ok ? z : q.miss[Math.floor(Math.random() * q.miss.length)]; v = [(c[0] + gauss() * 8) / 400, (c[1] + gauss() * 10) / 480]; } else if (q.k === 'multi') { const w = q.w.map((x, i) => [Math.random() ** (1 / x), i]).sort((a, b) => b[0] - a[0]); v = w.slice(0, q.pick).map(x => x[1]); } else v = id === 'who' ? S.players[p].g : pickW(q.w); take(p, id, v);
  }, 600 + Math.random() ** 1.6 * q.dur * 640));
}

// ---------- controls ----------
const toggleQR = () => { const b = $('qrbox'); b.classList.toggle('on'); if (b.classList.contains('on')) b.innerHTML = PREVIEW ? '<p>The QR code appears here once the site is live.</p>' : `<div><div class="qr">${qr(joinURL())}</div>Scan to join. Code <b>${S.room}</b></div>`; };
const remote = () => { const u = new URL('notes.html', location.href); u.search = '?r=' + S.room + '&k=' + S.key + (qs.get('b') ? '&b=' + encodeURIComponent(qs.get('b')) : ''); const b = $('qrbox'); b.classList.toggle('on'); b.innerHTML = PREVIEW ? '<p>Your private notes and remote open here once the site is live.</p>' : `<div><div class="qr">${qr(u.href)}</div>For the presenter only: notes and remote control</div>`; };
const phone = () => { document.body.classList.toggle('phone'); $('side').innerHTML = document.body.classList.contains('phone') ? `<iframe src="${PHONE}" title="What the audience sees on a phone"></iframe>` : ''; fit(); };
const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
const notes = () => $('notes').classList.toggle('on');
function jump() { const j = $('jump'); j.classList.toggle('on'); if (!j.classList.contains('on')) return; let s = '', h = '<button data-clk="1">Restart the talk clock (or press 0)</button><button data-new="1">Start a new session (clears names and votes)</button>'; DECK.forEach((d, i) => { if (d.sec !== s) h += `<p>${s = d.sec}</p>`; h += `<button data-go="${i}" class="${i === S.step ? 'cur' : ''}">${d.nw && PREVIEW ? '<b style="color:#ffb454">NEW </b>' : ''}${esc(d.t)}${d.skip ? ' (skip if late)' : ''}${d.q ? S.done[d.id] ? ' · voted' : ' · vote' : ''}${(S.tm || {})[d.id] ? `<span>${mmss(S.tm[d.id])} of ${mmss(d.secs)}</span>` : ''}</button>`; }); j.innerHTML = h + '<p>Keys: → next, ← back, T 15 more seconds, Q show code, R vote again, 1–6 show of hands, N notes, P phone remote, V audience phone, D rehearsal, S monitor sound, W play the video again, 0 restart the clock, M mute videos, E show the EBM article and its data, C hide or show the slide count and clock, G show or hide the residents and consultants split, F full screen, J this list</p>'; }
$('jump').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.clk) { reclock(); return jump(); } if (b.dataset.new) { if (b.dataset.sure) { off = true; store.set({ ...blank(), room: S.room, key: S.key, saved: Date.now() }); location.reload(); } else { b.dataset.sure = 1; b.textContent = 'Tap again to clear everything'; } return; } jump(); go(+b.dataset.go); };
const hand = i => { if (!cur.q || cur.q.k !== 'choice' || i >= cur.q.o.length || ph === 'reveal' || ph === 'clip') return; S.hand[cur.id] = i; ph = 'closed'; reveal(); };
const hasFilm = () => cur.clip ? canPlay(cur.clip) : cur.bg ? canPlay(cur.bg) : !!(cur.q && cur.q.end && ph === 'reveal' && topVote() >= 0);
const mute = () => { muted = !muted; if (clipOn) clipOn.muted = muted; NAMES.forEach(n => VID[n].muted = muted); };
const K = { ArrowRight: next, PageDown: next, ' ': next, Enter: next, ArrowDown: next, ArrowLeft: back, PageUp: back, ArrowUp: back, q: toggleQR, n: notes, v: phone, d: rehearse, r: reopen, t: more, f: full, j: jump, p: remote, e: evidence, w: watch, 0: () => reclock(), m: mute, c: () => $('tim').classList.toggle('off'), s: () => sound = !sound, g: () => { showSplit = !showSplit; draw(); }, Escape: () => { $('qrbox').classList.remove('on'); $('jump').classList.remove('on'); closeEv(); } };
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; const f = K[e.key.length > 1 ? e.key : e.key.toLowerCase()]; if (f) { e.preventDefault(); f(); } else if (/^[1-6]$/.test(e.key)) hand(e.key - 1); });
[['Back', back], ['Next', next, 'go'], ['+15 s', more], ['EBM', evidence], ['Code', toggleQR], ['Notes', notes], ['Phone', phone], ['Slides', jump], ['Rehearsal', rehearse], ['Full screen', full]].forEach(([t, f, c]) => { const b = document.createElement('button'); b.textContent = t; if (c) b.className = c; b.onclick = e => { f(); e.currentTarget.blur(); }; $('ctl').append(b); });
if (PREVIEW) {
  const at = id => DECK.findIndex(d => d.id === id), add = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.style.cssText = 'background:#ffb454;color:#2a1700'; b.onclick = f; return b; }, see = id => () => { delete S.seen[id]; go(at(id)); };
  const end = v => () => { S.seen.c2g = 1; wipe('c2g'); go(at('c2g')); timers.forEach(clearTimeout); timers = []; const A = S.ans.c2g = {}; P().forEach((p, i) => A[p] = { v: i % 5 < 3 ? v : (v + 1 + i % 3) % 4, t: .5 }); ph = 'closed'; reveal(); };
  $('ctl').prepend(add('▶ Opening', see('open')), add('▶ Patient 1', see('c1')), add('▶ Patient 2', see('c2')), add('▶ Patient 3', see('c3')), add('▶ Good ending', end(1)), add('▶ Bad ending', end(0)), ...DECK.filter(d => d.nw).map((d, i) => add('New: ' + d.nw, () => { S.seen[d.id] = 1; go(DECK.indexOf(d)); })));
}
const film = document.createElement('button'); film.textContent = 'Replay video'; film.hidden = true; film.onclick = () => { watch(); film.blur(); };
const reclock = () => { S.start = S.step ? Date.now() : 0; S.tm = {}; slideAt = Date.now(); clock(); pushNotes(); save(); };
const again = document.createElement('button'); again.textContent = 'Vote again'; again.hidden = true; again.onclick = () => { reopen(); again.blur(); }; $('ctl').querySelector('.go').after(again, film);
// Only one big screen at a time: the newest tab takes over, older ones step aside.
if (!PREVIEW && window.BroadcastChannel) {
  const ch = new BroadcastChannel('ruq-host'); ch.onmessage = () => { if (off) return; off = true; stopClip(); background(); clearTimeout(dirty); timers.forEach(clearTimeout); ph = 'idle'; const d = document.createElement('button'); d.id = 'dup'; d.innerHTML = '<b>The big screen is open in another tab</b>Close this tab, or click here to use this one instead.'; d.onclick = () => location.reload(); document.body.append(d); };
  ch.postMessage(1);
}
let hide; const wake = () => { $('ctl').classList.add('on'); document.body.style.cursor = ''; clearTimeout(hide); hide = setTimeout(() => { $('ctl').classList.remove('on'); document.body.style.cursor = 'none'; }, 2500); }; addEventListener('pointermove', wake); addEventListener('pointerdown', wake);
function fit() { const v = $('view'), port = innerHeight > innerWidth, w = v.clientWidth, h = v.clientHeight - (port ? 64 : 0), s = Math.min(w / 1920, h / 1080); $('stage').style.transform = `translate(${(w - 1920 * s) / 2}px,${(h - 1080 * s) / 2}px) scale(${s})`; }
new ResizeObserver(fit).observe($('view')); fit(); go(S.step); requestAnimationFrame(frame); joined();
if (PREVIEW) { rehearse(); phone(); } else if (qs.has('demo')) rehearse();
window.__ruq = { get S() { return S; }, get ph() { return ph; }, next, back, go, bus };
}
