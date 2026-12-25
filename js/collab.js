/* CappyMindMap · „kim jestem” na tym urządzeniu i wspólna praca na żywo bez serwera z danymi.
   Tożsamość (imię, kolor) zostaje tylko w tej przeglądarce. Współpraca: dane idą bezpośrednio między przeglądarkami (WebRTC),
   szyfrowane kluczem z części linku po „#”, której nie dostaje żaden serwer. Do zestawienia połączenia (albo gdy sieć blokuje
   połączenie bezpośrednie) służą publiczne brokery MQTT – widzą tylko zaszyfrowane wiadomości i niczego nie zapisują.
   Ten sam mechanizm co w CappyPlanner, dopasowany do drzewa tematów. */
'use strict';
(function () {
const { t, esc, $, color } = MM;
const CO = MM.collab = { room: null, peers: new Map(), forceRelay: false, synced: false, brokers: ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'], bc: true };
MM.COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#ec4899', '#64748b'];

/* ============ tożsamość na tym urządzeniu ============ */
const rnd = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return a; };
const b64u = a => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
MM.me = () => { const p = MM.prefs; if (!p.me || !p.me.id) { p.me = Object.assign({ id: b64u(rnd(6)), name: '', color: MM.COLORS[Math.floor(Math.random() * MM.COLORS.length)] }, p.me || {}); MM.savePrefs(); } return p.me; };
MM.setMe = (name, color) => { const m = MM.me(); m.name = String(name || '').trim().slice(0, 40); if (color) m.color = color; MM.savePrefs(); CO.presence(); CO.renderPeers(); };
MM.initials = s => { const w = String(s || '?').trim().split(/\s+/).filter(Boolean); return ((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : (w[0] || '')[1] || '')).toUpperCase(); };

/* ============ śledzenie zmian ============ */
// Mapę dzielimy na „encje”: treść każdego tematu, jego rodzica, kolejność podtematów, połączenia, ustawienia arkuszy,
// kolejność arkuszy i tytuł. Każda ma wersję [zegar, urządzenie]; wygrywa nowsza (LWW). Dzięki temu dwie osoby mogą naraz
// dopisywać gałęzie, zmieniać różne tematy, a nawet ten sam temat (tekst u jednej, przeniesienie u drugiej) bez utraty zmian.
// Zwinięcie gałęzi i widok (przybliżenie, bieżący arkusz) są osobiste – nie przeszkadzają innym.
const SEP = '\u0001';
const LOCAL = ['ch', 'fold'];
let ver = new Map(), base = new Map(), clock = 0, fresh = false;
const content = n => { const o = {}; for (const k of Object.keys(n)) if (!LOCAL.includes(k)) o[k] = n[k]; return JSON.stringify(o); };
/** tematy o powtórzonym id (np. z wklejenia starego pliku) dostają nowe id – inaczej nie dałoby się ich śledzić */
function uniq(P) { for (const s of P.sheets) { const seen = new Set(); MM.walk(s.root, n => { if (seen.has(n.id)) n.id = MM.uid('t'); seen.add(n.id); }); } }
function extract(P) {
  const m = new Map();
  for (const s of P.sheets) {
    const sid = s.id; const meta = {};
    for (const k of Object.keys(s)) if (!['root', 'links', 'view'].includes(k)) meta[k] = s[k];
    meta.root = s.root.id; m.set('S:' + sid, JSON.stringify(meta));
    MM.walk(s.root, (n, p) => {
      const k = sid + SEP + n.id; m.set('n:' + k, content(n)); m.set('p:' + k, JSON.stringify(p ? p.id : ''));
      if (n.ch.length) m.set('o:' + k, JSON.stringify(n.ch.map(c => c.id)));
    });
    for (const l of s.links || []) m.set('l:' + sid + SEP + l.id, JSON.stringify(l));
  }
  m.set('o:s', JSON.stringify(P.sheets.map(s => s.id)));
  m.set('m', JSON.stringify({ title: P.title }));
  return m;
}
function rebuild(P, m) {
  const views = new Map(), folds = new Set(); const curId = (P.sheets[P.cur] || P.sheets[0] || {}).id;
  for (const s of P.sheets) { views.set(s.id, s.view); MM.walk(s.root, n => { if (n.fold) folds.add(s.id + SEP + n.id); }); }
  const ids = []; const seenS = new Set();
  for (const id of JSON.parse(m.get('o:s') || '[]')) if (m.has('S:' + id) && !seenS.has(id)) { ids.push(id); seenS.add(id); }
  for (const k of m.keys()) if (k.startsWith('S:') && !seenS.has(k.slice(2))) { ids.push(k.slice(2)); seenS.add(k.slice(2)); }
  const sheets = [];
  for (const sid of ids) {
    const meta = JSON.parse(m.get('S:' + sid)); const pre = sid + SEP;
    const topics = new Map(), kids = new Map();
    for (const [k, v] of m) if (k.startsWith('n:' + pre)) topics.set(k.slice(2 + pre.length), JSON.parse(v));
    for (const id of topics.keys()) { const par = JSON.parse(m.get('p:' + pre + id) || '""'); if (par && par !== id) { if (!kids.has(par)) kids.set(par, []); kids.get(par).push(id); } }
    if (!topics.has(meta.root)) continue;
    const seen = new Set([meta.root]);
    const build = id => {
      const n = Object.assign({}, topics.get(id)); n.id = id; n.ch = [];
      const mine = kids.get(id) || []; const set = new Set(mine);
      const order = JSON.parse(m.get('o:' + pre + id) || '[]').filter(c => set.has(c));
      const rest = mine.filter(c => !order.includes(c)).sort();
      for (const c of [...order, ...rest]) if (!seen.has(c)) { seen.add(c); n.ch.push(build(c)); }
      if (folds.has(pre + id) && n.ch.length) n.fold = true;
      return n;
    };
    const root = build(meta.root); delete meta.root;
    const links = []; for (const [k, v] of m) if (k.startsWith('l:' + pre)) links.push(JSON.parse(v));
    sheets.push(Object.assign(meta, { id: sid, root, links, view: views.get(sid) || null }));
  }
  if (sheets.length) P.sheets = sheets;
  const ci = P.sheets.findIndex(s => s.id === curId); P.cur = ci >= 0 ? ci : Math.min(P.cur | 0, P.sheets.length - 1);
  if (m.has('m')) { const v = JSON.parse(m.get('m')).title; if (typeof v === 'string') P.title = v; }
  return P;
}
const tick = () => (clock = Math.max(clock + 1, Math.floor(Date.now() / 1000)));
const cmp = (a, b) => (a[0] - b[0]) || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0);
/** nowa lub wczytana mapa: wszystko jest „bazą” */
CO.reset = () => { uniq(MM.P); base = extract(MM.P); ver = new Map([...base.keys()].map(k => [k, [0, '']])); fresh = false; };
/** po każdej lokalnej zmianie: podpis autora, nowe wersje, wysłanie zmian (także w trakcie pisania czy przeciągania).
    Zaległe zmiany innych wczytujemy dopiero po wysłaniu własnych – inaczej własna, jeszcze niewysłana zmiana by przepadła. */
CO.scan = () => { sendLocal(); flushQueue(); };
function sendLocal() {
  uniq(MM.P); let cur = extract(MM.P); const items = []; const me = MM.me();
  if (fresh) { base = cur; return; } // czekamy na mapę od reszty pokoju – zastąpi tymczasową
  for (const [k, v] of cur) if (base.get(k) !== v) {
    if (CO.room && me.name && k.startsWith('n:')) {
      const [sid, id] = k.slice(2).split(SEP); const sh = MM.P.sheets.find(s => s.id === sid); const n = sh && MM.get(id, sh);
      if (n) { n.by = { n: me.name, c: me.color, at: new Date().toISOString() }; cur.set(k, content(n)); }
    }
    const vv = [tick(), me.id]; ver.set(k, vv); items.push([k, cur.get(k), vv]);
  }
  for (const k of base.keys()) if (!cur.has(k)) { const vv = [tick(), me.id]; ver.set(k, vv); items.push([k, null, vv]); }
  base = cur;
  if (items.length && CO.room) broadcast({ t: 'ops', items });
}
/** sprawdza pojedynczą zmianę od innych, zanim trafi do mapy i historii: znany rodzaj, bezpieczne identyfikatory (te z klucza), poprawna treść; null = pomiń */
function cleanItem(it) {
  if (!Array.isArray(it) || typeof it[0] !== 'string') return null; const vv = MM.cleanVersion(it[2]); if (!vv) return null; const k = it[0], v = it[1]; let o;
  if (v != null) { if (typeof v !== 'string') return null; try { o = JSON.parse(v); } catch (e) { return null; } }
  const list = L => (Array.isArray(L) ? JSON.stringify(L.map(MM.safeId).filter(Boolean)) : null);
  if (k === 'm') return MM.isObj(o) && typeof o.title === 'string' ? [k, JSON.stringify({ title: o.title }), vv] : null;
  if (k === 'o:s') return list(o) ? [k, list(o), vv] : null;
  const kind = k.slice(0, 2), ids = k.slice(2).split(SEP).map(MM.safeId); if (!/^[Snpol]:$/.test(kind) || ids.length !== (kind === 'S:' ? 1 : 2) || !ids.every(Boolean)) return null;
  const key = kind + ids.join(SEP), id = ids[ids.length - 1]; if (v == null) return [key, null, vv]; let r = null;
  if (kind === 'p:') r = typeof o === 'string' ? MM.safeId(o) : null; else if (kind === 'o:') return list(o) ? [key, list(o), vv] : null;
  else if (MM.isObj(o)) { const x = Object.assign(MM.plain(o), { id }); if (kind === 'S:') r = Object.assign(MM.clean.s(x), { root: MM.safeId(o.root) }); else if (kind === 'l:') r = MM.clean.l(x); else { r = MM.clean.n(x); delete r.fold; } }
  return r === null ? null : [key, JSON.stringify(r), vv];
}
/** zmiany od innych */
function applyItems(items) {
  sendLocal(); // coś zmienione lokalnie, a jeszcze niewysłane – najpierw to
  const acc = [];
  for (const [k, v, vv] of (Array.isArray(items) ? items : []).map(cleanItem).filter(Boolean)) { clock = Math.max(clock, vv[0]); if (cmp(vv, ver.get(k) || [-1, '']) > 0) { ver.set(k, vv); acc.push([k, v]); } }
  if (!acc.length) return false;
  const wasFresh = fresh;
  const patch = P => { const m = fresh ? new Map() : extract(P); for (const [k, v] of acc) { if (v == null) m.delete(k); else m.set(k, v); } return rebuild(P, m); };
  let P;
  try { P = MM.normalize(patch(Object.assign({}, MM.P))); } catch (e) { console.warn(e); return false; }
  MM.P = P;
  if (wasFresh) { fresh = false; MM.clearHist(); MM.ed.sel.clear(); MM.ed.focus = null; }
  else for (const L of [MM.hist.undo, MM.hist.redo]) for (let i = 0; i < L.length; i++) { try { const o = JSON.parse(L[i]); const q = patch({ sheets: o.sheets, cur: o.cur, title: o.title }); L[i] = JSON.stringify({ sheets: q.sheets.map(s => Object.assign({}, s, { view: null })), cur: q.cur, title: q.title }); } catch (e) { } }
  base = extract(MM.P); MM.ui.renderAll(); if (wasFresh) setTimeout(() => MM.ed.fit(), 30);
  MM.app.autosave(); return true;
}
let queue = [];
CO.busy = () => !!(MM.ed && MM.ed.editing) || !!document.querySelector('#stage.dragging');
function flushQueue() { if (!queue.length || CO.busy()) return; const q = queue; queue = []; applyItems(q.flat()); }
setInterval(flushQueue, 400);
const fullState = () => { const out = []; for (const [k, vv] of ver) out.push([k, base.get(k) ?? null, vv]); return out; };

/* ============ szyfrowanie (AES-GCM, klucz z linku) ============ */
const enc = new TextEncoder(), dec = new TextDecoder();
async function seal(obj, key) { const iv = rnd(12); const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)))); const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return out; }
async function open(bytes) { try { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, CO.room.key, bytes.slice(12)); return JSON.parse(dec.decode(pt)); } catch (e) { return null; } }

/* ============ minimalny klient MQTT 3.1.1 przez WebSocket (tylko QoS 0, bez zatrzymywania wiadomości) ============ */
const vlen = n => { const o = []; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; o.push(b); } while (n); return o; };
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const pkt = (h, body) => { const l = vlen(body.length); const a = new Uint8Array(1 + l.length + body.length); a[0] = h; a.set(l, 1); a.set(body, 1 + l.length); return a; };
class Mqtt {
  constructor(url, topic, onMsg, onState) {
    this.url = url; this.topic = topic; this.onMsg = onMsg; this.onState = onState; this.ok = false; this.buf = new Uint8Array(0); this.closed = false; this.tries = 0; this.connect();
  }
  connect() {
    if (this.closed) return; let ws; try { ws = new WebSocket(this.url, 'mqtt'); } catch (e) { return this.retry(); }
    ws.binaryType = 'arraybuffer'; this.ws = ws;
    ws.onopen = () => { const id = 'kmm' + b64u(rnd(8)); ws.send(pkt(0x10, Uint8Array.from([...str('MQTT'), 4, 2, 0, 60, ...str(id)]))); };
    ws.onmessage = e => this.data(new Uint8Array(e.data));
    ws.onclose = () => { this.ok = false; clearInterval(this.ping); this.onState(); this.retry(); };
    ws.onerror = () => { };
  }
  retry() { if (this.closed) return; clearTimeout(this.rt); this.rt = setTimeout(() => this.connect(), Math.min(30000, 1500 * 2 ** this.tries++)); }
  data(chunk) {
    const b = new Uint8Array(this.buf.length + chunk.length); b.set(this.buf); b.set(chunk, this.buf.length); this.buf = b;
    for (;;) {
      const B = this.buf; if (B.length < 2) return; let n = 0, mul = 1, i = 1, c; do { if (i >= B.length) return; c = B[i++]; n += (c & 127) * mul; mul *= 128; } while (c & 128);
      if (B.length < i + n) return; const type = B[0] >> 4, body = B.slice(i, i + n); this.buf = B.slice(i + n);
      if (type === 2) { if (body[1] === 0) { this.ok = true; this.tries = 0; this.ws.send(pkt(0x82, Uint8Array.from([0, 1, ...str(this.topic), 0]))); this.ping = setInterval(() => { try { this.ws.send(Uint8Array.from([0xc0, 0])); } catch (e) { } }, 30000); this.onState(); } }
      else if (type === 3) { const tl = (body[0] << 8) | body[1]; let p = 2 + tl; if ((B[0] >> 1) & 3) p += 2; this.onMsg(body.slice(p)); }
    }
  }
  pub(bytes) { if (!this.ok) return false; try { this.ws.send(pkt(0x30, Uint8Array.from([...str(this.topic), ...bytes]))); return true; } catch (e) { return false; } }
  close() { this.closed = true; clearTimeout(this.rt); clearInterval(this.ping); try { this.ws.send(Uint8Array.from([0xe0, 0])); this.ws.close(); } catch (e) { } }
}
CO.Mqtt = Mqtt;

/* ============ kanał zestawiania połączeń (MQTT + karty tej samej przeglądarki) ============ */
const seen = new Set(); const chunks = new Map(); const MAXC = 12000;
async function relayOut(env) {
  const room = CO.room; if (!room) return;
  // duże wiadomości dzielimy na kawałki
  const s = JSON.stringify(env); const parts = s.length > MAXC ? Math.ceil(s.length / MAXC) : 1; const L = [];
  if (parts === 1) L.push(env); else { const id = b64u(rnd(6)); for (let k = 0; k < parts; k++) L.push({ i: b64u(rnd(6)), f: env.f, to: env.to, t: 'ck', id, n: parts, k, d: s.slice(k * MAXC, (k + 1) * MAXC) }); }
  for (const e of L) { const bytes = await seal(e, room.key); let sent = false; CO.stats.tx++; for (const m of room.mq) sent = m.pub(bytes) || sent; if (room.bc) { try { room.bc.postMessage(bytes); } catch (er) { } } if (!sent && room.mq.length && CO.room === room && room.pending.length < 300) room.pending.push(e); }
}
CO.stats = { tx: 0, rx: 0, bad: 0 };
async function relayIn(bytes) { if (!CO.room) return; CO.stats.rx++; const env = await open(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)); if (env) receive(env, 'relay'); else CO.stats.bad++; }
function receive(env, via) {
  if (!MM.isObj(env) || !MM.goodId(env.i) || !MM.goodId(env.f) || seen.has(env.i) || env.f === MM.me().id) return; seen.add(env.i); if (seen.size > 5000) seen.clear();
  if (env.to && env.to !== MM.me().id) return;
  if (env.t === 'ck') { if (!MM.goodId(env.id) || typeof env.d !== 'string' || !Number.isInteger(env.n) || env.n < 1 || env.n > 5000 || !Number.isInteger(env.k) || env.k < 0 || env.k >= env.n) return; if (chunks.size > 200) chunks.clear(); let c = chunks.get(env.id); if (!c) { c = []; chunks.set(env.id, c); } c[env.k] = env.d; if (c.filter(x => x != null).length === env.n) { chunks.delete(env.id); try { receive(JSON.parse(c.join('')), via); } catch (e) { } } return; }
  handle(env, via);
}

/* ============ uczestnicy i WebRTC ============ */
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const peerOf = id => { let p = CO.peers.get(id); if (!p) { p = { id, name: '?', color: '#94a3b8', sel: null, sh: null, seen: Date.now(), via: 'relay' }; CO.peers.set(id, p); p.isNew = true; } p.seen = Date.now(); return p; };
const mySel = () => ({ s: (MM.ed && MM.ed.focus) || null, sh: MM.P && MM.sheet() ? MM.sheet().id : null });
function handle(env, via) {
  const me = MM.me(); if (env.t === 'hello' && env.j && CO.peers.has(env.f) && !CO.peers.get(env.f).isNew) { const o = CO.peers.get(env.f); try { o.pc && o.pc.close(); } catch (e) { } CO.peers.delete(env.f); } // ktoś wrócił po odświeżeniu
  const p = peerOf(env.f);
  if (env.n !== undefined) Object.assign(p, { name: String(env.n || '?').slice(0, 40), color: /^#[0-9a-f]{3,8}$/i.test(env.c) ? env.c : '#94a3b8', sel: MM.safeId(env.s) || null, sh: MM.safeId(env.sh) || null });
  if (p.isNew) { p.isNew = false; send(p, Object.assign({ t: 'hello', n: me.name, c: me.color }, mySel())); send(p, { t: 'ops', items: fullState(), full: 1 }); if (!CO.forceRelay && me.id < p.id) startRtc(p, true); MM.ui.toast('👋 ' + t(`${p.name} dołącza do mapy`, `${p.name} joined the map`)); }
  if (env.t === 'ops') { const it = Array.isArray(env.items) ? env.items : []; if (CO.busy()) queue.push(it); else applyItems(it); if (env.full) CO.synced = true; }
  if (env.t === 'sdp') rtcSdp(p, env.d); if (env.t === 'ice') { if (p.pc) p.pc.addIceCandidate(env.c).catch(() => { }); }
  if (env.t === 'bye') { drop(p); }
  CO.renderPeers();
}
function startRtc(p, offerer) {
  if (p.pc || typeof RTCPeerConnection === 'undefined') return;
  const pc = p.pc = new RTCPeerConnection({ iceServers: ICE });
  pc.onicecandidate = e => { if (e.candidate) send(p, { t: 'ice', c: e.candidate.toJSON() }, true); };
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { try { pc.close(); } catch (e) { } p.pc = null; p.dc = null; p.via = 'relay'; CO.renderPeers(); } };
  const setup = dc => { p.dc = dc; dc.onopen = () => { p.via = 'p2p'; CO.renderPeers(); }; dc.onclose = () => { p.via = 'relay'; p.dc = null; CO.renderPeers(); }; dc.onmessage = e => { try { receive(JSON.parse(e.data), 'p2p'); } catch (er) { } }; };
  if (offerer) { setup(pc.createDataChannel('kmm', { ordered: true })); pc.createOffer().then(o => pc.setLocalDescription(o)).then(() => send(p, { t: 'sdp', d: pc.localDescription.toJSON() }, true)).catch(() => { }); }
  else pc.ondatachannel = e => setup(e.channel);
}
async function rtcSdp(p, d) {
  if (CO.forceRelay || !MM.isObj(d)) return;
  if (d.type === 'offer') { if (p.pc) { try { p.pc.close(); } catch (e) { } p.pc = null; } startRtc(p, false); await p.pc.setRemoteDescription(d); const a = await p.pc.createAnswer(); await p.pc.setLocalDescription(a); send(p, { t: 'sdp', d: p.pc.localDescription.toJSON() }, true); }
  else if (p.pc) await p.pc.setRemoteDescription(d).catch(() => { });
}
function drop(p) { try { p.pc && p.pc.close(); } catch (e) { } CO.peers.delete(p.id); MM.ui.toast('🚪 ' + t(`${p.name} wychodzi`, `${p.name} left`)); CO.renderPeers(); }
const envOf = (o, to) => Object.assign({ i: b64u(rnd(8)), f: MM.me().id }, to ? { to } : {}, o);
/** do jednej osoby: bezpośrednio, a gdy się nie da – przez przekaźnik */
function send(p, o, viaRelay) { const env = envOf(o, p.id); if (!viaRelay && p.dc && p.dc.readyState === 'open') { const s = JSON.stringify(env); if (s.length < 60000) { p.dc.send(s); return; } } relayOut(env); }
/** do wszystkich: bezpośrednio do połączonych, jedną wiadomością przez przekaźnik do reszty */
function broadcast(o) {
  if (!CO.room) return; const env = envOf(o); const s = JSON.stringify(env); let relay = !CO.peers.size;
  for (const p of CO.peers.values()) { if (p.dc && p.dc.readyState === 'open' && s.length < 60000) p.dc.send(s); else relay = true; }
  if (relay) relayOut(env);
}

/* ============ pokój: utworzenie, dołączenie, wyjście ============ */
const linkOf = r => location.href.split('#')[0] + '#kmm=' + r.id + '.' + r.k;
CO.link = () => (CO.room ? linkOf(CO.room) : '');
async function enter(id, k) {
  const key = await crypto.subtle.importKey('raw', unb64u(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('kapimindmap:' + id))); const topic = 'kapimindmap/v1/' + [...h.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join('');
  const custom = (MM.prefs.brokers || []).filter(Boolean); if (custom.length) CO.brokers = custom;
  const room = CO.room = { id, k, key, topic, mq: [], bc: null, pending: [] }; MM.P.room = id; MM.app.autosave();
  room.mq = CO.brokers.map(u => new Mqtt(u, topic, relayIn, () => { flushPending(); CO.renderPeers(); }));
  if (CO.bc && typeof BroadcastChannel !== 'undefined') { room.bc = new BroadcastChannel('kmm-' + topic); room.bc.onmessage = e => relayIn(new Uint8Array(e.data)); }
  history.replaceState(null, '', linkOf(room)); CO.presence(true, true);
  clearInterval(CO.hb); CO.hb = setInterval(() => { CO.presence(true); const now = Date.now(); for (const p of [...CO.peers.values()]) if (now - p.seen > 50000) drop(p); }, 15000);
  CO.renderPeers();
}
function flushPending() { if (!CO.room || !CO.room.pending.length) return; const L = CO.room.pending; CO.room.pending = []; L.forEach(relayOut); }
/** obecność: imię, kolor, zaznaczony temat i arkusz */
let presT = 0;
CO.presence = (now, j) => { if (!CO.room) return; clearTimeout(presT); const go = () => { const me = MM.me(); broadcast(Object.assign({ t: 'hello', n: me.name, c: me.color }, mySel(), j ? { j: 1 } : {})); }; if (now) go(); else presT = setTimeout(go, 150); };
CO.create = async () => { if (!MM.me().name) return false; if (MM.ed.editing) MM.ed.commitEdit(); CO.reset(); CO.synced = true; await enter(b64u(rnd(9)), b64u(rnd(16))); return true; };
CO.join = async (hash) => {
  const m = /kmm=([\w-]+)\.([\w-]+)/.exec(hash || location.hash); if (!m) return false; if (CO.room && CO.room.id === m[1]) return true; if (CO.room) CO.leave(true);
  if (MM.ed.editing) MM.ed.commitEdit();
  if (MM.P.room === m[1]) { CO.reset(); CO.synced = false; } // ta sama mapa po odświeżeniu strony – łączymy z resztą
  else {
    MM.app.addRecent(); const sh = MM.newSheet(t('Mapa', 'Map'), MM.topic(t('Łączę ze wspólną mapą…', 'Connecting to the shared map…'))); MM.P = MM.newProject(sh); MM.P.title = t('Wspólna mapa…', 'Shared map…');
    MM.clearHist(); MM.ed.sel.clear(); MM.ed.focus = null; ver = new Map(); base = extract(MM.P); fresh = true; CO.synced = false; MM.ui.renderAll(); setTimeout(() => MM.ed.fit(), 30);
  }
  await enter(m[1], m[2]); return true;
};
CO.leave = (quiet) => {
  if (!CO.room) return; broadcast({ t: 'bye' }); const r = CO.room; setTimeout(() => { r.mq.forEach(m => m.close()); r.bc && r.bc.close(); }, 300);
  for (const p of CO.peers.values()) { try { p.pc && p.pc.close(); } catch (e) { } } CO.peers.clear(); CO.room = null; delete MM.P.room; MM.app.autosave(); clearInterval(CO.hb); fresh = false; queue = [];
  history.replaceState(null, '', location.href.split('#')[0]); CO.renderPeers(); MM.render(); if (!quiet) MM.ui.toast('🚪 ' + t('Opuszczono pokój. Mapa została na tym urządzeniu.', 'You left the room. The map stays on this device.'));
};
CO.status = () => { if (!CO.room) return 'off'; const brokers = CO.room.mq.filter(m => m.ok).length; return { brokers, peers: CO.peers.size, p2p: [...CO.peers.values()].filter(p => p.via === 'p2p').length }; };
window.addEventListener('hashchange', () => { if (/kmm=/.test(location.hash) && (!CO.room || !location.hash.includes(CO.room.id))) MM.ui.joinFlow(); });
window.addEventListener('beforeunload', () => { if (CO.room) broadcast({ t: 'bye' }); });

/* ============ widok: uczestnicy w pasku i ich zaznaczenia na mapie ============ */
CO.renderPeers = () => {
  const box = $('#peers'); if (!box) return; const me = MM.me();
  const live = !!CO.room; document.body.classList.toggle('co-live', live); $('#collabBtn') && $('#collabBtn').classList.toggle('live', live);
  if (!live) { box.innerHTML = ''; box.style.display = 'none'; if ($('#collabBtn')) $('#collabBtn').title = t('Wspólna praca na żywo', 'Work together live'); MM.ui.status && MM.ui.status(); return; }
  const st = CO.status(); box.style.display = ''; const all = [{ name: me.name, color: me.color, via: 'me' }, ...CO.peers.values()]; const shown = all.slice(0, 3);
  box.innerHTML = shown.map(p => `<span class="pe ${p.via}" style="background:${color(p.color, '#94a3b8')}">${esc(MM.initials(p.name))}</span>`).join('') + (all.length > 3 ? `<span class="pe more">+${all.length - 3}</span>` : '') + `<span class="pe-st${st.brokers || CO.room.bc ? '' : ' bad'}">${st.brokers ? '●' : '○'}</span>`;
  $('#collabBtn').title = t('Wspólna praca na żywo', 'Work together live') + ' – ' + all.map(p => p.name + (p.via === 'me' ? ' (' + t('ty', 'you') + ')' : p.via === 'p2p' ? ' · ' + t('bezpośrednio', 'direct') : ' · ' + t('przez przekaźnik', 'via relay'))).join(', ') + ` · 📡 ${st.brokers}/${CO.room.mq.length}`;
  CO.marks(); MM.ui.status && MM.ui.status();
};
/** ramki wokół tematów zaznaczonych przez inne osoby (na tym samym arkuszu) */
CO.marks = () => {
  const w = $('#world'); if (!w) return; const old = w.querySelector('.peer-marks'); if (old) old.remove();
  if (!CO.room || !MM.ed.lay) return; const sid = MM.sheet().id; let s = '';
  for (const p of CO.peers.values()) {
    if (!p.sel || p.sh !== sid) continue; const L = MM.ed.lay.by.get(p.sel); if (!L) continue;
    const lw = Math.max(26, MM.measure(p.name, 10, true) + 12);
    s += `<g class="peer-mark" data-peer="${esc(p.id)}" data-id="${esc(p.sel)}"><rect x="${L.x - 5}" y="${L.y - 5}" width="${L.w + 10}" height="${L.h + 10}" rx="10" fill="none" stroke="${color(p.color, '#94a3b8')}" stroke-width="2.5" stroke-dasharray="6 3"/><rect x="${L.x + L.w + 5 - lw}" y="${L.y - 15}" width="${lw}" height="16" rx="8" fill="${color(p.color, '#94a3b8')}"/><text x="${L.x + L.w + 5 - lw / 2}" y="${L.y - 3.5}" font-size="10" font-weight="700" fill="#fff" text-anchor="middle" font-family="${esc(MM.FONT)}">${esc(p.name)}</text></g>`;
  }
  if (s) w.insertAdjacentHTML('beforeend', `<g class="peer-marks" pointer-events="none">${s}</g>`);
};
/** wywoływane po każdym rysowaniu: ramki innych osób i wysłanie własnego zaznaczenia, gdy się zmieniło */
let lastSel = '';
CO.afterRender = () => { CO.marks(); const s = mySel(); const k = s.s + '|' + s.sh; if (k !== lastSel) { lastSel = k; CO.presence(); } };
})();
