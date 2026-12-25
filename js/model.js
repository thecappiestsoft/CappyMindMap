/* CappyMindMap · model: projekt, arkusze, tematy (drzewo), połączenia, historia zmian, konspekt, szablony */
'use strict';
(function () {
const { t, uid, deep, plain, isObj, text, oneOf, safeId, color, uniqueIds } = MM;
MM.FORMAT = 'KapiMindMap'; MM.VERSION = 1; MM.EXT = '.CappyMindMap';

/** temat: { id, text, ch: [], fold, color, icons: [], note, link, task, side, shape, bold, italic } */
MM.topic = (text, ch = [], extra = {}) => Object.assign({ id: uid('t'), text: String(text == null ? '' : text), ch }, extra);
MM.newSheet = (name, root) => ({ id: uid('s'), name: name || t('Arkusz 1', 'Sheet 1'), root: root || MM.topic(t('Główny temat', 'Central topic')), links: [], layout: 'map', theme: 'kolor', line: 'curve', gap: 1, rainbow: true, view: null });
MM.newProject = (sheet) => ({ format: MM.FORMAT, version: MM.VERSION, title: sheet ? sheet.root.text : t('Nowa mapa myśli', 'New mind map'), sheets: [sheet || MM.newSheet()], cur: 0 });
MM.sheet = () => MM.P.sheets[MM.P.cur] || MM.P.sheets[0];

/* ---------- przechodzenie po drzewie ---------- */
MM.walk = (n, fn, parent = null, depth = 0, idx = 0) => { if (fn(n, parent, depth, idx) === false) return; (n.ch || []).forEach((c, i) => MM.walk(c, fn, n, depth + 1, i)); };
MM.index = (sh = MM.sheet()) => { const m = new Map(); MM.walk(sh.root, (n, p, d, i) => { m.set(n.id, { n, p, d, i }); }); return m; };
MM.get = (id, sh = MM.sheet()) => { const r = MM.index(sh).get(id); return r ? r.n : null; };
MM.parentOf = (id, sh = MM.sheet()) => { const r = MM.index(sh).get(id); return r ? r.p : null; };
MM.count = n => { let k = 0; MM.walk(n, () => { k++; }); return k; };
MM.isAncestor = (a, b) => { let f = false; MM.walk(a, x => { if (x === b) { f = true; return false; } }); return f; };
MM.pathTo = (id, sh = MM.sheet()) => { const idx = MM.index(sh); const out = []; let r = idx.get(id); while (r) { out.unshift(r.n); r = r.p ? idx.get(r.p.id) : null; } return out; };
MM.reId = n => { MM.walk(n, x => { x.id = uid('t'); }); return n; };

/* ---------- normalizacja wczytanych danych ---------- */
// Każde wejście (plik, import, wklejenie, pamięć przeglądarki, zmiany od współpracujących osób) przechodzi przez te same funkcje.
const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const num = (v, a, b) => (typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : null);
const flags = (x, ...keys) => { for (const k of keys) if (x[k] != null) x[k] = !!x[k]; };
const pick = (x, k, f) => { if (x[k] == null) return; const v = f(x[k]); if (v == null || v === '') delete x[k]; else x[k] = v; };
const CL = MM.clean = {
  /** treść tematu, bez podtematów */
  n: v => {
    const { ch, ...rest } = isObj(v) ? v : { text: text(v) }; void ch; const x = plain(rest);
    x.id = safeId(x.id) || uid('t'); x.text = text(x.text); flags(x, 'fold', 'bold', 'italic');
    x.icons = (Array.isArray(x.icons) ? x.icons : x.icons ? [x.icons] : []).map(i => text(i)).filter(Boolean);
    if (x.task != null) x.task = x.task !== '' && +x.task >= 0 && +x.task <= 100 ? +x.task : null;
    pick(x, 'color', c => color(c)); pick(x, 'side', s => oneOf(s, ['L', 'R'], '')); pick(x, 'shape', s => (own(MM.SHAPES, s) ? s : ''));
    for (const k of ['note', 'link']) if (x[k] != null) x[k] = text(x[k]);
    pick(x, 'by', b => (isObj(b) ? { n: text(b.n), c: color(b.c), at: text(b.at) } : null));
    return x;
  },
  /** temat z całą gałęzią */
  topic: v => { const x = CL.n(v); x.ch = isObj(v) && Array.isArray(v.ch) ? v.ch.map(CL.topic) : []; return x; },
  /** połączenie między tematami */
  l: v => { const x = plain(v); if (!isObj(x) || !(x.a = safeId(x.a)) || !(x.b = safeId(x.b))) return null; x.id = safeId(x.id) || uid('l'); x.text = text(x.text); pick(x, 'color', c => color(c)); pick(x, 'arrow', a => oneOf(a, ['none', 'end', 'both'], '')); flags(x, 'solid'); if ('bend' in x) x.bend = num(x.bend, -5, 5); return x; },
  /** ustawienia arkusza, bez tematów i połączeń */
  s: v => {
    const { root, links, view, ...rest } = v; void root; void links; void view; const x = plain(rest); x.id = safeId(x.id) || uid('s'); x.name = text(x.name) || t('Arkusz 1', 'Sheet 1');
    x.layout = own(MM.LAYOUTS, x.layout) ? x.layout : 'map'; x.theme = own(MM.THEMES, x.theme) ? x.theme : 'kolor'; x.line = oneOf(x.line, ['curve', 'elbow', 'straight'], 'curve'); x.gap = num(x.gap, 0.2, 5) || 1; x.rainbow = x.rainbow !== false; return x;
  },
  sheet: v => {
    const x = CL.s(v), w = isObj(v.view) ? v.view : {}; x.root = CL.topic(v.root);
    const all = []; MM.walk(x.root, n => { all.push(n); }); uniqueIds(all); const ids = new Set(all.map(n => n.id));
    x.links = uniqueIds((Array.isArray(v.links) ? v.links : []).map(CL.l).filter(l => l && l.a !== l.b && ids.has(l.a) && ids.has(l.b))); // bez połączeń do nieistniejących tematów
    x.view = [w.x, w.y, w.z].every(n => typeof n === 'number' && isFinite(n)) && w.z > 0 ? { x: w.x, y: w.y, z: w.z } : null; return x;
  },
};
/** zwraca sprawdzoną kopię projektu */
MM.normalize = P => {
  if (!P || P.format !== MM.FORMAT || !Array.isArray(P.sheets) || !P.sheets.some(isObj)) throw new Error(t('To nie jest plik CappyMindMap.', 'This is not a CappyMindMap file.'));
  const { sheets, ...rest } = P; const o = plain(rest); o.version = +o.version || MM.VERSION; o.sheets = uniqueIds(sheets.filter(isObj).map(CL.sheet));
  o.cur = Math.max(0, Math.min(o.sheets.length - 1, o.cur | 0)); o.title = text(o.title) || o.sheets[0].root.text || 'CappyMindMap';
  if ('room' in o && !/^[\w-]{1,64}$/.test(text(o.room))) delete o.room; return o;
};

/* ---------- historia (cofnij / ponów) ---------- */
MM.hist = { undo: [], redo: [] };
const snap = () => JSON.stringify({ sheets: MM.P.sheets.map(s => Object.assign({}, s, { view: null })), cur: MM.P.cur, title: MM.P.title });
MM.pushHist = () => { MM.hist.undo.push(snap()); if (MM.hist.undo.length > 150) MM.hist.undo.shift(); MM.hist.redo = []; };
MM.clearHist = () => { MM.hist.undo = []; MM.hist.redo = []; };
function restore(s) { const o = MM.normalize(Object.assign(JSON.parse(s), { format: MM.FORMAT })); const views = new Map(MM.P.sheets.map(x => [x.id, x.view])); MM.P.sheets = o.sheets.map(x => Object.assign(x, { view: views.get(x.id) || null })); MM.P.cur = Math.min(o.cur, MM.P.sheets.length - 1); MM.P.title = o.title; }
MM.undo = () => { if (!MM.hist.undo.length) return false; MM.hist.redo.push(snap()); restore(MM.hist.undo.pop()); return true; };
MM.redo = () => { if (!MM.hist.redo.length) return false; MM.hist.undo.push(snap()); restore(MM.hist.redo.pop()); return true; };
/** zmiana z zapisem w historii; opts.merge – łącz kolejne zmiany o tym samym kluczu (np. pisanie w polu) */
let lastKey = '', lastAt = 0;
MM.change = (fn, opts = {}) => {
  const now = Date.now();
  if (!(opts.merge && opts.merge === lastKey && now - lastAt < 1500)) MM.pushHist();
  lastKey = opts.merge || ''; lastAt = now;
  fn(); MM.dirty(); MM.render();
};
MM.dirty = () => { MM.collab && MM.collab.scan(); MM.app && MM.app.autosave(); };

/* ---------- operacje na drzewie ---------- */
MM.addChild = (parent, text = '', at = -1) => { const n = MM.topic(text); if (at < 0 || at > parent.ch.length) parent.ch.push(n); else parent.ch.splice(at, 0, n); parent.fold = false; return n; };
MM.remove = (ids, sh = MM.sheet()) => {
  const idx = MM.index(sh); const gone = new Set();
  for (const id of ids) { const r = idx.get(id); if (!r || !r.p) continue; const i = r.p.ch.indexOf(r.n); if (i >= 0) { r.p.ch.splice(i, 1); MM.walk(r.n, x => { gone.add(x.id); }); } }
  sh.links = sh.links.filter(l => !gone.has(l.a) && !gone.has(l.b)); return gone;
};
MM.move = (n, newParent, at = -1, sh = MM.sheet()) => {
  if (n === newParent || MM.isAncestor(n, newParent)) return false;
  const p = MM.parentOf(n.id, sh); if (!p) return false;
  const i = p.ch.indexOf(n); p.ch.splice(i, 1);
  if (p === newParent && at > i) at--;
  if (at < 0 || at > newParent.ch.length) newParent.ch.push(n); else newParent.ch.splice(at, 0, n);
  newParent.fold = false; if (newParent !== sh.root) delete n.side; return true;
};
MM.setFoldLevel = (sh, lvl) => MM.walk(sh.root, (n, p, d) => { if (n.ch.length) n.fold = lvl != null && d >= lvl; });

/* ---------- konspekt tekstowy (wcięcia) ---------- */
MM.toOutline = (root, o = {}) => {
  const L = []; const ind = o.indent || '  ';
  MM.walk(root, (n, p, d) => { L.push(ind.repeat(d) + (o.bullets && d ? '- ' : '') + String(n.text).replace(/\n/g, ' ')); });
  return L.join('\n');
};
/** tekst z wcięciami / punktorami / nagłówkami Markdown → drzewo; zwraca korzeń (jeśli jest kilka korzeni – wspólny temat) */
MM.fromOutline = (text, rootName) => {
  const lines = String(text).replace(/\r/g, '').split('\n');
  const items = [];
  for (const raw of lines) {
    if (!raw.trim()) continue;
    const exp = raw.replace(/\t/g, '    ');
    let m = /^(\s*)(#{1,6})\s+(.*)$/.exec(exp); let lvl, txt;
    if (m) { lvl = (m[2].length - 1) * 100; txt = m[3]; }
    else { m = /^(\s*)(?:[-*+•◦▪]|\d+[.)])?\s*(.*)$/.exec(exp); lvl = 1000 + m[1].length; txt = m[2]; }
    txt = txt.replace(/^\[( |x|X)\]\s*/, (_, c) => (c.trim() ? '✓ ' : '')).trim();
    if (txt) items.push({ lvl, txt, raw: txt });
  }
  if (!items.length) return MM.topic(rootName || t('Główny temat', 'Central topic'));
  // normalizacja poziomów: stos
  const root = { lvl: -1, n: null, ch: [] }; const stack = [root]; const tops = [];
  for (const it of items) {
    while (stack.length > 1 && stack[stack.length - 1].lvl >= it.lvl) stack.pop();
    const n = MM.topic(it.txt); const par = stack[stack.length - 1];
    if (par.n) par.n.ch.push(n); else tops.push(n);
    stack.push({ lvl: it.lvl, n });
  }
  if (tops.length === 1) return tops[0];
  return MM.topic(rootName || t('Główny temat', 'Central topic'), tops);
};
/** zastosowanie konspektu do istniejącej mapy – zachowuje ikony, kolory, notatki tematów o tym samym tekście */
MM.applyOutline = (sh, text) => {
  const old = new Map(); MM.walk(sh.root, n => { const k = n.text.trim().toLowerCase(); if (!old.has(k)) old.set(k, []); old.get(k).push(n); });
  const nr = MM.fromOutline(text, sh.root.text);
  MM.walk(nr, n => { const L = old.get(n.text.trim().toLowerCase()); if (L && L.length) { const o = L.shift(); for (const k of ['id', 'fold', 'color', 'icons', 'note', 'link', 'task', 'side', 'shape', 'bold', 'italic']) if (o[k] != null) n[k] = deep(o[k]); } });
  sh.root = nr; const idx = MM.index(sh); sh.links = sh.links.filter(l => idx.has(l.a) && idx.has(l.b));
};

/* ---------- szablony ---------- */
const T = (text, ch = [], ex = {}) => MM.topic(text, ch, ex);
MM.TEMPLATES = [
  { id: 'brain', icon: '💡', name: () => t('Burza mózgów', 'Brainstorm'), make: () => { const s = MM.newSheet(t('Pomysły', 'Ideas'), T(t('Pomysł na projekt klasowy', 'Class project idea'), [
    T(t('Co chcemy osiągnąć?', 'What do we want?'), [T(t('pomóc szkole', 'help the school')), T(t('nauczyć się czegoś nowego', 'learn something new')), T(t('dobra zabawa', 'have fun'))], { icons: ['🎯'] }),
    T(t('Pomysły', 'Ideas'), [T(t('gazetka online', 'online newsletter'), [], { icons: ['⭐'] }), T(t('aplikacja z planem lekcji', 'timetable app'), [], { icons: ['💡'] }), T(t('kącik z grami planszowymi', 'board game corner')), T(t('ogródek na dachu', 'rooftop garden'))]),
    T(t('Kto pomoże?', 'Who can help?'), [T(t('wychowawca', 'form tutor')), T(t('samorząd', 'student council')), T(t('rodzice', 'parents'))], { icons: ['👤'] }),
    T(t('Czego potrzebujemy?', 'What do we need?'), [T(t('czas: 2 miesiące', 'time: 2 months'), [], { icons: ['⏰'] }), T(t('budżet', 'budget'), [], { icons: ['💰'] }), T(t('sala', 'a room'))]),
    T(t('Ryzyka', 'Risks'), [T(t('za mało chętnych', 'not enough volunteers'), [], { icons: ['❗'] }), T(t('brak zgody dyrekcji', 'no approval'))]),
  ])); return s; } },
  { id: 'study', icon: '📚', name: () => t('Plan nauki do sprawdzianu', 'Exam study plan'), make: () => { const s = MM.newSheet(t('Nauka', 'Study'), T(t('Sprawdzian z biologii', 'Biology test'), [
    T(t('Komórka', 'The cell'), [T(t('budowa', 'structure'), [], { task: 100 }), T(t('organelle', 'organelles'), [], { task: 75 }), T(t('podział komórki', 'cell division'), [], { task: 25 })], { icons: ['1️⃣'] }),
    T(t('Fotosynteza', 'Photosynthesis'), [T(t('równanie reakcji', 'the equation'), [], { task: 50, note: t('6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂ (w obecności światła)', '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂ (with light)') }), T(t('faza jasna i ciemna', 'light and dark stages'), [], { task: 0 })], { icons: ['2️⃣'] }),
    T(t('Oddychanie', 'Respiration'), [T(t('tlenowe', 'aerobic'), [], { task: 0 }), T(t('beztlenowe', 'anaerobic'), [], { task: 0 })], { icons: ['3️⃣'] }),
    T(t('Powtórki', 'Revision'), [T(t('pon – fiszki', 'Mon – flashcards'), [], { icons: ['📅'] }), T(t('śr – zadania z podręcznika', 'Wed – textbook tasks'), [], { icons: ['📅'] }), T(t('pt – test próbny', 'Fri – mock test'), [], { icons: ['📅', '🎯'] })]),
    T(t('Materiały', 'Materials'), [T(t('podręcznik, rozdz. 3–4', 'textbook ch. 3–4'), [], { icons: ['📚'] }), T(t('notatki z lekcji', 'lesson notes')), T(t('film o fotosyntezie', 'photosynthesis video'), [], { link: 'https://pl.wikipedia.org/wiki/Fotosynteza' })]),
  ])); return s; } },
  { id: 'lesson', icon: '📝', name: () => t('Notatka z lekcji', 'Lesson notes'), make: () => { const s = MM.newSheet(t('Notatka', 'Notes'), T(t('Układ Słoneczny', 'The Solar System'), [
    T(t('Słońce', 'The Sun'), [T(t('gwiazda', 'a star')), T(t('99,8% masy układu', '99.8% of the mass'))], { icons: ['🔥'] }),
    T(t('Planety skaliste', 'Rocky planets'), [T(t('Merkury', 'Mercury')), T(t('Wenus', 'Venus')), T(t('Ziemia', 'Earth'), [], { icons: ['🏠'] }), T(t('Mars', 'Mars'))]),
    T(t('Gazowe olbrzymy', 'Gas giants'), [T(t('Jowisz', 'Jupiter'), [], { note: t('Największa planeta – zmieściłoby się w nim ponad 1300 Ziem.', 'The largest planet – over 1300 Earths would fit inside.') }), T(t('Saturn', 'Saturn')), T(t('Uran', 'Uranus')), T(t('Neptun', 'Neptune'))]),
    T(t('Małe ciała', 'Small bodies'), [T(t('planety karłowate (Pluton)', 'dwarf planets (Pluto)')), T(t('planetoidy', 'asteroids')), T(t('komety', 'comets'))]),
    T(t('Do zapamiętania', 'Remember'), [T(t('8 planet', '8 planets'), [], { icons: ['❗'] }), T(t('kolejność: „Mój Wielki Ziemski Mars…”', 'order: “My Very Educated Mother…”'), [], { icons: ['💡'] })]),
  ])); s.links.push({ id: uid('l'), a: s.root.ch[2].ch[0].id, b: s.root.ch[0].id, text: t('najbliżej masą', 'closest in mass') }); return s; } },
  { id: 'project', icon: '🚀', name: () => t('Plan projektu', 'Project plan'), make: () => { const s = MM.newSheet(t('Projekt', 'Project'), T(t('Strona internetowa klasy', 'Class website'), [
    T(t('Cel', 'Goal'), [T(t('informacje dla uczniów i rodziców', 'info for students and parents'))], { icons: ['🎯'] }),
    T(t('Zespół', 'Team'), [T(t('Ola – grafika', 'Ola – graphics')), T(t('Kuba – HTML/CSS', 'Kuba – HTML/CSS')), T(t('Zosia – teksty', 'Zosia – texts'))], { icons: ['👤'] }),
    T(t('Etapy', 'Stages'), [T(t('projekt makiety', 'mockup'), [], { task: 100 }), T(t('kodowanie', 'coding'), [], { task: 50 }), T(t('testy', 'testing'), [], { task: 0 }), T(t('publikacja', 'launch'), [], { task: 0, icons: ['🚩'] })]),
    T(t('Narzędzia', 'Tools'), [T('VS Code'), T('GitHub Pages'), T('CappyMockup')]),
    T(t('Ryzyka', 'Risks'), [T(t('brak czasu przed świętami', 'no time before holidays'), [], { icons: ['❗'] })]),
  ])); return s; } },
  { id: 'game', icon: '🎮', name: () => t('Pomysł na grę', 'Game concept'), make: () => { const s = MM.newSheet(t('Gra', 'Game'), T(t('Kapibara w kosmosie', 'Capybara in space'), [
    T(t('Gatunek', 'Genre'), [T(t('platformówka 2D', '2D platformer')), T(t('zagadki logiczne', 'logic puzzles'))]),
    T(t('Bohater', 'Hero'), [T(t('Kapi – odważna kapibara', 'Kapi – a brave capybara')), T(t('umie: skok, plecak odrzutowy', 'can: jump, jetpack'))], { icons: ['❤️'] }),
    T(t('Mechaniki', 'Mechanics'), [T(t('zbieranie gwiazdek', 'collecting stars'), [], { icons: ['⭐'] }), T(t('niska grawitacja', 'low gravity')), T(t('portale', 'portals'))]),
    T(t('Poziomy', 'Levels'), [T(t('Księżyc', 'The Moon')), T(t('pas planetoid', 'asteroid belt')), T(t('stacja kosmiczna', 'space station'))]),
    T(t('Grafika i dźwięk', 'Art & sound'), [T('pixel art 32×32'), T(t('muzyka chiptune', 'chiptune music'))]),
    T(t('Testy z graczami', 'Playtests'), [T(t('czy sterowanie jest wygodne?', 'are controls comfy?'), [], { icons: ['❓'] })]),
  ])); s.layout = 'right'; s.theme = 'ciemny'; return s; } },
  { id: 'swot', icon: '⚖️', name: () => t('Analiza SWOT', 'SWOT analysis'), make: () => { const s = MM.newSheet('SWOT', T(t('Szkolny sklepik', 'School shop'), [
    T(t('Mocne strony (S)', 'Strengths (S)'), [T(t('dobra lokalizacja', 'great location')), T(t('zdrowe przekąski', 'healthy snacks'))], { color: '#16a34a', icons: ['👍'] }),
    T(t('Słabe strony (W)', 'Weaknesses (W)'), [T(t('krótkie godziny otwarcia', 'short opening hours')), T(t('mały wybór', 'small choice'))], { color: '#dc2626', icons: ['👎'] }),
    T(t('Szanse (O)', 'Opportunities (O)'), [T(t('płatności telefonem', 'phone payments')), T(t('zamówienia przez aplikację', 'app pre-orders'))], { color: '#2563eb', icons: ['💡'] }),
    T(t('Zagrożenia (T)', 'Threats (T)'), [T(t('automat z napojami obok', 'vending machine nearby')), T(t('rosnące ceny', 'rising prices'))], { color: '#ea580c', icons: ['❗'] }),
  ])); s.root.ch[0].side = 'L'; s.root.ch[1].side = 'L'; s.root.ch[2].side = 'R'; s.root.ch[3].side = 'R'; s.theme = 'biznes'; return s; } },
  { id: 'book', icon: '📖', name: () => t('Lektura – analiza', 'Book analysis'), make: () => { const s = MM.newSheet(t('Lektura', 'Book'), T(t('„Mały Książę”', '“The Little Prince”'), [
    T(t('Autor', 'Author'), [T('Antoine de Saint-Exupéry'), T(t('pilot, 1943', 'a pilot, 1943'))]),
    T(t('Bohaterowie', 'Characters'), [T(t('Mały Książę', 'The Little Prince')), T(t('narrator – pilot', 'narrator – pilot')), T(t('Róża', 'The Rose'), [], { icons: ['❤️'] }), T(t('Lis', 'The Fox'))]),
    T(t('Miejsca', 'Places'), [T(t('planetoida B-612', 'asteroid B-612')), T(t('sześć planet', 'six planets')), T(t('Sahara', 'The Sahara'))]),
    T(t('Motywy', 'Themes'), [T(t('przyjaźń i odpowiedzialność', 'friendship and responsibility')), T(t('świat dorosłych', 'the grown-up world')), T(t('samotność', 'loneliness'))]),
    T(t('Cytat', 'Quote'), [T(t('„Dobrze widzi się tylko sercem.”', '“One sees clearly only with the heart.”'), [], { icons: ['⭐'] })]),
  ])); s.theme = 'pastel'; s.links.push({ id: uid('l'), a: s.root.ch[1].ch[3].id, b: s.root.ch[4].ch[0].id, text: t('mówi', 'says') }); return s; } },
];
MM.template = id => MM.TEMPLATES.find(x => x.id === id);
})();
