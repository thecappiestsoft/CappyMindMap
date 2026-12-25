/* CappyMindMap · interfejs: menu, panel boczny, arkusze, okna dialogowe, ekran startowy, prezentacja, wyszukiwanie */
'use strict';
(function () {
const { t, esc, $, $$, color: col } = MM;
const UI = MM.ui = {};
const ED = () => MM.ed;

/* ---------- preferencje ---------- */
MM.prefs = (() => { try { return MM.cleanPrefs(JSON.parse(localStorage.getItem('kapimindmap.prefs'))); } catch (e) { return {}; } })();
MM.savePrefs = () => { try { localStorage.setItem('kapimindmap.prefs', JSON.stringify(MM.prefs)); } catch (e) { } };

/* ---------- powiadomienia, menu, okna ---------- */
UI.toast = (msg, kind = '') => { const box = $('#toasts'); const d = document.createElement('div'); d.className = 'toast ' + kind; d.textContent = msg; box.appendChild(d); setTimeout(() => d.classList.add('out'), kind === 'err' ? 5200 : 2600); setTimeout(() => d.remove(), kind === 'err' ? 5700 : 3100); };
UI.copy = txt => { navigator.clipboard.writeText(txt).then(() => UI.toast('📋 ' + t('Skopiowano', 'Copied'))).catch(() => UI.toast('⛔ ' + t('Nie udało się skopiować', 'Copy failed'), 'err')); };
UI.banner = msg => { const b = $('#banner'); b.style.display = msg ? 'flex' : 'none'; b.textContent = msg || ''; };
UI.closeMenus = () => { $$('.menu').forEach(m => m.remove()); $$('.tb-menu.open').forEach(b => b.classList.remove('open')); };
UI.menuAt = (x, y, items) => {
  UI.closeMenus(); const m = document.createElement('div'); m.className = 'menu'; m.setAttribute('role', 'menu');
  m.innerHTML = items.map((it, i) => it === '-' ? '<div class="m-sep"></div>' : it.head ? `<div class="m-head">${esc(it.head)}</div>` : `<button class="m-it${it.danger ? ' danger' : ''}" data-i="${i}" role="menuitem"${it.disabled ? ' disabled' : ''}><span class="m-ic">${it.icon || ''}</span><span class="m-l">${esc(it.label)}</span>${it.key ? `<span class="m-k">${esc(it.key)}</span>` : ''}</button>`).join('');
  document.body.appendChild(m);
  const r = m.getBoundingClientRect(); m.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 6)) + 'px'; m.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 6)) + 'px';
  m.addEventListener('click', ev => { const b = ev.target.closest('[data-i]'); if (!b) return; const it = items[+b.dataset.i]; UI.closeMenus(); if (it && typeof it.on === 'function') it.on(); });
  return m;
};
document.addEventListener('pointerdown', ev => { if (!ev.target.closest('.menu') && !ev.target.closest('.tb-menu')) UI.closeMenus(); }, true);
UI.modal = (html, cls = '') => {
  UI.closeModal(); const w = document.createElement('div'); w.className = 'modal-wrap'; w.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div>`; document.body.appendChild(w);
  w.addEventListener('pointerdown', ev => { if (ev.target === w && !cls.includes('sticky')) UI.closeModal(); });
  w.addEventListener('click', ev => { if (ev.target.closest('[data-close]')) UI.closeModal(); });
  return w.firstElementChild;
};
UI.closeModal = () => { $$('.modal-wrap').forEach(m => m.remove()); };
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && $('.modal-wrap')) { UI.closeModal(); ev.stopPropagation(); } }, true);
UI.ask = (title, val, cb, multi) => {
  const m = UI.modal(`<div class="mh">${esc(title)}</div><div class="mb">${multi ? `<textarea class="big" rows="6">${esc(val)}</textarea>` : `<input class="big" value="${esc(val)}">`}</div><div class="mf"><button class="btn" data-close>${t('Anuluj', 'Cancel')}</button><button class="btn pri" data-ok>OK</button></div>`, 'small');
  const i = m.querySelector('input,textarea'); i.focus(); i.select && i.select();
  const ok = () => { const v = i.value; UI.closeModal(); cb(v); };
  m.querySelector('[data-ok]').onclick = ok; i.addEventListener('keydown', e => { if (e.key === 'Enter' && (!multi || e.ctrlKey)) { e.preventDefault(); ok(); } });
};
UI.confirm = (title, msg, cb, okLbl) => { const m = UI.modal(`<div class="mh">${esc(title)}</div><div class="mb"><p>${msg}</p></div><div class="mf"><button class="btn" data-close>${t('Anuluj', 'Cancel')}</button><button class="btn pri danger" data-ok>${esc(okLbl || 'OK')}</button></div>`, 'small'); m.querySelector('[data-ok]').onclick = () => { UI.closeModal(); cb(); }; };

/* ---------- pasek górny i menu ---------- */
UI.renderTop = () => {
  $('#title').value = MM.P.title; $('#title').style.width = Math.max(140, Math.min(280, MM.measure(MM.P.title, 15, true) + 30)) + 'px';
  $('#langBtn').textContent = MM.lang.toUpperCase(); $('#collabBtn .co-l').textContent = ' ' + t('Razem', 'Together');
  $$('[data-l]').forEach(el => { const [pl, en] = el.dataset.l.split('|'); if (el.dataset.lt === 'title') el.title = t(pl, en); else if (el.dataset.lt === 'ph') el.placeholder = t(pl, en); else el.textContent = t(pl, en); });
  $('#undoBtn').disabled = !MM.hist.undo.length; $('#redoBtn').disabled = !MM.hist.redo.length;
  document.title = `${MM.P.title} – CappyMindMap`;
};
UI.undo = () => { if (MM.undo()) { MM.render(); UI.renderAll(); MM.dirty(); } };
UI.redo = () => { if (MM.redo()) { MM.render(); UI.renderAll(); MM.dirty(); } };
const MENUS = {
  file: () => [
    { icon: '🆕', label: t('Nowa mapa…', 'New map…'), on: () => UI.start() }, { icon: '📂', label: t('Otwórz…', 'Open…'), key: 'Ctrl+O', on: () => MM.app.open() },
    { icon: '💾', label: t('Zapisz', 'Save'), key: 'Ctrl+S', on: () => MM.app.save() }, { icon: '📑', label: t('Zapisz jako…', 'Save as…'), key: 'Ctrl+Shift+S', on: () => MM.app.save(true) },
    '-', { icon: '📥', label: t('Importuj…', 'Import…'), on: () => UI.importDlg() }, { icon: '📤', label: t('Eksportuj…', 'Export…'), key: 'Ctrl+E', on: () => UI.exportDlg() },
    { icon: '🖨️', label: t('Drukuj…', 'Print…'), key: 'Ctrl+P', on: () => UI.printDlg() }, { icon: '📋', label: t('Kopiuj obraz mapy', 'Copy map image'), on: () => MM.io.copyImage() },
    '-', { icon: '👥', label: t('Wspólna praca na żywo…', 'Work together live…'), on: () => UI.collabDlg() }, { icon: '🙂', label: t('Kim jestem…', 'Who am I…'), on: () => UI.meDlg() },
  ],
  edit: () => [
    { icon: '↶', label: t('Cofnij', 'Undo'), key: 'Ctrl+Z', on: UI.undo }, { icon: '↷', label: t('Ponów', 'Redo'), key: 'Ctrl+Y', on: UI.redo }, '-',
    { icon: '✂️', label: t('Wytnij', 'Cut'), key: 'Ctrl+X', on: () => ED().copy(true) }, { icon: '📄', label: t('Kopiuj', 'Copy'), key: 'Ctrl+C', on: () => ED().copy() }, { icon: '📋', label: t('Wklej', 'Paste'), key: 'Ctrl+V', on: () => ED().paste('') }, { icon: '⧉', label: t('Duplikuj', 'Duplicate'), key: 'Ctrl+D', on: () => ED().duplicate() },
    { icon: '🗑', label: t('Usuń', 'Delete'), key: 'Del', on: () => ED().remove() }, '-', { icon: '🔎', label: t('Znajdź…', 'Find…'), key: 'Ctrl+F', on: UI.focusSearch },
  ],
  insert: () => [
    { icon: '↳', label: t('Temat podrzędny', 'Subtopic'), key: 'Tab', on: () => ED().addChild() }, { icon: '↓', label: t('Temat równorzędny', 'Sibling topic'), key: 'Enter', on: () => ED().addSibling() }, { icon: '↥', label: t('Temat nadrzędny', 'Parent topic'), on: () => ED().addParent() },
    '-', { icon: '🔗', label: t('Połączenie z innym tematem', 'Connection to another topic'), key: 'Ctrl+L', on: () => ED().startLink() }, { icon: '📝', label: t('Notatka…', 'Note…'), on: () => UI.editNote() }, { icon: '🌐', label: t('Odnośnik (adres WWW)…', 'Hyperlink…'), key: 'Ctrl+K', on: () => UI.editLink() },
    '-', { icon: '📄', label: t('Nowy arkusz', 'New sheet'), on: () => UI.addSheet() }, { icon: '🧩', label: t('Gałąź jako nowy arkusz', 'Branch as new sheet'), on: () => ED().branchSheet() },
  ],
  view: () => [
    { icon: '🔍', label: t('Dopasuj do okna', 'Fit to window'), key: 'Ctrl+0', on: () => ED().fit(true) }, { icon: '➕', label: t('Powiększ', 'Zoom in'), key: 'Ctrl++', on: () => ED().zoomAt(ED().view().z * 1.2) }, { icon: '➖', label: t('Pomniejsz', 'Zoom out'), key: 'Ctrl+-', on: () => ED().zoomAt(ED().view().z / 1.2) }, { icon: '1:1', label: '100%', on: () => ED().zoomAt(1) },
    '-', { head: t('Zwiń / rozwiń', 'Collapse / expand') }, { icon: '1', label: t('Pokaż tylko główne gałęzie', 'Main branches only'), on: () => ED().foldAll(1) }, { icon: '2', label: t('Pokaż 2 poziomy', 'Show 2 levels'), on: () => ED().foldAll(2) }, { icon: '3', label: t('Pokaż 3 poziomy', 'Show 3 levels'), on: () => ED().foldAll(3) }, { icon: '⇲', label: t('Rozwiń wszystko', 'Expand all'), on: () => ED().foldAll(null) },
    '-', { icon: '🎤', label: t('Prezentacja', 'Presentation'), key: 'F5', on: () => UI.present() },
    { icon: document.body.classList.contains('dark') ? '☀️' : '🌙', label: document.body.classList.contains('dark') ? t('Jasny interfejs', 'Light interface') : t('Ciemny interfejs', 'Dark interface'), on: () => MM.app.theme() },
    { icon: MM.prefs.panels === false ? '⬜' : '✅', label: t('Panel boczny', 'Side panel'), on: () => { MM.prefs.panels = MM.prefs.panels === false; MM.savePrefs(); document.body.classList.toggle('noside', MM.prefs.panels === false); } },
  ],
  help: () => [{ icon: '⌨️', label: t('Skróty i wskazówki', 'Shortcuts & tips'), key: 'F1', on: UI.help }, { icon: '🦫', label: t('Ekran startowy', 'Start screen'), on: () => UI.start() }, { icon: 'ℹ️', label: t('O programie', 'About'), on: UI.about }],
};
UI.contextMenu = (x, y, onNode, onLink) => {
  const n = ED().sel1(); const root = MM.sheet().root;
  if (onLink) return UI.menuAt(x, y, [{ icon: '✏️', label: t('Opis połączenia…', 'Connection label…'), on: () => { const l = MM.sheet().links.find(z => z.id === ED().selLink); UI.ask(t('Opis połączenia', 'Connection label'), l.text || '', v => MM.change(() => { l.text = v; })); } }, { icon: '🗑', label: t('Usuń połączenie', 'Delete connection'), danger: true, on: () => ED().remove() }]);
  if (!onNode || !n) return UI.menuAt(x, y, [{ icon: '➕', label: t('Nowa główna gałąź', 'New main branch'), on: () => { ED().select(root.id); ED().addChild(); } }, { icon: '📋', label: t('Wklej', 'Paste'), on: () => ED().paste('') }, '-', { icon: '🔍', label: t('Dopasuj do okna', 'Fit to window'), on: () => ED().fit(true) }, { icon: '🎨', label: t('Motyw i układ…', 'Theme & layout…'), on: () => UI.showTab('style') }]);
  UI.menuAt(x, y, [
    { icon: '↳', label: t('Dodaj temat podrzędny', 'Add subtopic'), key: 'Tab', on: () => ED().addChild() }, { icon: '↓', label: t('Dodaj temat równorzędny', 'Add sibling'), key: 'Enter', on: () => ED().addSibling(), disabled: n === root },
    { icon: '✏️', label: t('Edytuj tekst', 'Edit text'), key: 'F2', on: () => ED().edit(n.id) }, '-',
    { icon: n.fold ? '⊕' : '⊖', label: n.fold ? t('Rozwiń', 'Expand') : t('Zwiń', 'Collapse'), key: t('Spacja', 'Space'), on: () => ED().toggleFold(), disabled: !n.ch.length },
    { icon: '🔗', label: t('Połącz z…', 'Connect to…'), on: () => ED().startLink() }, { icon: '📝', label: t('Notatka…', 'Note…'), on: () => UI.editNote() }, { icon: '🎨', label: t('Kolor, ikony, kształt…', 'Colour, icons, shape…'), on: () => UI.showTab('topic') },
    '-', { icon: '📄', label: t('Kopiuj', 'Copy'), on: () => ED().copy() }, { icon: '⧉', label: t('Duplikuj', 'Duplicate'), on: () => ED().duplicate(), disabled: n === root }, { icon: '🧩', label: t('Gałąź jako nowy arkusz', 'Branch as new sheet'), on: () => ED().branchSheet(), disabled: n === root },
    { icon: '🗑', label: t('Usuń', 'Delete'), key: 'Del', danger: true, on: () => ED().remove(), disabled: n === root },
  ]);
};
UI.editNote = () => { const n = ED().sel1(); if (!n) return; UI.ask(t('Notatka do tematu', 'Topic note') + ': ' + n.text, n.note || '', v => ED().setProp('note', v.trim() || null, [n]), true); };
UI.editLink = () => { const n = ED().sel1(); if (!n) return; UI.ask(t('Adres strony (np. https://…)', 'Web address (e.g. https://…)'), n.link || 'https://', v => { v = v.trim(); if (v === 'https://') v = ''; if (v && !/^[a-z]+:/i.test(v)) v = 'https://' + v; ED().setProp('link', v || null, [n]); }); };

/* ---------- panel boczny ---------- */
UI.tab = MM.prefs.tab || 'topic';
UI.showTab = id => { UI.tab = id; MM.prefs.tab = id; MM.savePrefs(); if (MM.prefs.panels === false) { MM.prefs.panels = true; document.body.classList.remove('noside'); } UI.renderSide(); };
const TABS = () => [['topic', '✏️', t('Temat', 'Topic')], ['style', '🎨', t('Wygląd', 'Style')], ['outline', '📋', t('Konspekt', 'Outline')]];
const SW = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#ec4899', '#64748b', '#1e293b'];
UI.renderSide = () => {
  $('#sideTabs').innerHTML = TABS().map(([id, ic, nm]) => `<button class="${UI.tab === id ? 'on' : ''}" data-tab="${id}">${ic} ${esc(nm)}</button>`).join('');
  const el = $('#insp'); const sh = MM.sheet();
  if (UI.tab === 'style') el.innerHTML = styleTab(sh);
  else if (UI.tab === 'outline') { el.innerHTML = `<div class="hint">${t('Pisz konspekt: każdy wiersz to temat, a wcięcie (2 spacje lub Tab) robi z niego temat podrzędny. Ikony, kolory i notatki tematów o tym samym tekście zostaną zachowane.', 'Write an outline: each line is a topic, and indenting it (2 spaces or Tab) makes it a subtopic. Icons, colours and notes of topics with the same text are kept.')}</div><textarea id="olTa" class="outline mono" spellcheck="false"></textarea><div class="row"><button class="btn pri" data-act="olApply">✔ ${t('Zastosuj', 'Apply')} <small>Ctrl+Enter</small></button><button class="btn" data-act="olCopy">📋 ${t('Kopiuj', 'Copy')}</button><button class="btn" data-act="olMd">📝 Markdown</button></div>`; $('#olTa').value = MM.toOutline(sh.root); }
  else el.innerHTML = topicTab(sh);
};
function stat(sh) { let n = 0, notes = 0, tasks = 0, done = 0, lvl = 0; MM.walk(sh.root, (x, p, d) => { n++; if (x.note) notes++; if (x.task != null) { tasks++; if (x.task >= 100) done++; } lvl = Math.max(lvl, d); }); return { n, notes, tasks, done, lvl }; }
function topicTab(sh) {
  const ed = ED(); const lk = ed.selLink && sh.links.find(l => l.id === ed.selLink);
  if (lk) { const idx = MM.index(sh); return `<div class="ins-title"><span class="big-ic">🔗</span><b>${t('Połączenie', 'Connection')}</b></div><div class="ins-sec"><div class="rel-sum">${esc(idx.get(lk.a).n.text)} <b>→</b> ${esc(idx.get(lk.b).n.text)}</div><label class="fld">${t('Opis', 'Label')}<input data-lk="text" value="${esc(lk.text || '')}" placeholder="${t('np. wpływa na', 'e.g. affects')}"></label><div class="fld"><span>${t('Kolor', 'Colour')}</span><div class="colors"><button class="sw none${!lk.color ? ' on' : ''}" data-lkc="" title="auto"></button>${SW.map(c => `<button class="sw${lk.color === c ? ' on' : ''}" style="background:${c}" data-lkc="${c}"></button>`).join('')}</div></div><div class="fld"><span>${t('Linia i groty', 'Line and arrows')}</span><div class="seg">${[['dash', t('przerywana', 'dashed')], ['solid', t('ciągła', 'solid')]].map(([v, l]) => `<button class="${(lk.solid ? 'solid' : 'dash') === v ? 'on' : ''}" data-lks="${v}">${l}</button>`).join('')}</div> <div class="seg">${[['end', '→'], ['both', '↔'], ['none', '—']].map(([v, l]) => `<button class="${(lk.arrow || 'end') === v ? 'on' : ''}" data-lka="${v}">${l}</button>`).join('')}</div></div><label class="fld">${t('Wygięcie', 'Bend')}<input type="range" min="-0.8" max="0.8" step="0.05" data-lk="bend" value="${lk.bend == null ? 0.28 : +lk.bend || 0}"></label><div class="row"><button class="btn sm" data-act="lkSwap">⇄ ${t('Odwróć', 'Reverse')}</button><button class="btn sm danger" data-act="del">🗑 ${t('Usuń', 'Delete')}</button></div></div>`; }
  const ns = ed.selNodes();
  if (!ns.length) { const s = stat(sh); return `<div class="ins-title"><span class="big-ic">🧠</span><b>${esc(sh.name)}</b></div><div class="ins-sec"><div class="stats">${t('Tematy', 'Topics')}: <b>${s.n}</b> · ${t('poziomy', 'levels')}: <b>${s.lvl + 1}</b> · ${t('notatki', 'notes')}: <b>${s.notes}</b>${s.tasks ? ` · ${t('zadania', 'tasks')}: <b>${s.done}/${s.tasks}</b>` : ''}</div>${s.tasks ? `<div class="prog"><i style="width:${Math.round(s.done / s.tasks * 100)}%"></i></div>` : ''}</div><div class="ins-sec tips"><div class="ins-h">💡 ${t('Jak pracować', 'How to work')}</div><ul><li>${t('Kliknij temat i naciśnij <kbd>Tab</kbd> – dodasz temat podrzędny, <kbd>Enter</kbd> – równorzędny.', 'Click a topic and press <kbd>Tab</kbd> for a subtopic, <kbd>Enter</kbd> for a sibling.')}</li><li>${t('Po prostu zacznij pisać, aby zmienić tekst zaznaczonego tematu.', 'Just start typing to replace the selected topic text.')}</li><li>${t('Przeciągnij temat na inny, aby go przenieść. Upuść go po drugiej stronie środka mapy, by zmienić stronę.', 'Drag a topic onto another to move it. Drop it on the other side of the centre to switch sides.')}</li><li>${t('<kbd>Spacja</kbd> zwija i rozwija gałąź, strzałki przenoszą zaznaczenie.', '<kbd>Space</kbd> collapses a branch, arrows move the selection.')}</li><li>${t('Kliknij dwukrotnie puste miejsce – nowa główna gałąź.', 'Double-click an empty spot – new main branch.')}</li></ul></div>`; }
  const n = ns[0]; const root = sh.root; const multi = ns.length > 1; const L = ed.lay && ed.lay.by.get(n.id);
  const ic = n.icons || []; const isL1 = !multi && MM.parentOf(n.id) === root;
  return `<div class="ins-title"><span class="big-ic" style="background:${L ? L.col : '#6366f1'}">${n === root ? '🧠' : L && L.d === 1 ? '🌿' : '🍃'}</span><b>${multi ? t('Zaznaczone tematy', 'Selected topics') + ': ' + ns.length : n === root ? t('Temat główny', 'Central topic') : L ? t('Temat – poziom', 'Topic – level') + ' ' + L.d : t('Temat', 'Topic')}</b></div>
${multi ? '' : `<div class="ins-sec"><label class="fld">${t('Tekst', 'Text')}<textarea data-k="text" rows="2">${esc(n.text)}</textarea></label>${n.by && n.by.n ? `<p class="hint ed"><span class="av" style="background:${col(n.by.c, '#94a3b8')}">${esc(MM.initials(n.by.n))}</span> ${t('ostatnio zmienił(a)', 'last changed by')} <b>${esc(n.by.n)}</b>${n.by.at ? ' · ' + esc(new Date(n.by.at).toLocaleString(MM.lang === 'en' ? 'en-GB' : 'pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) : ''}</p>` : ''}</div>`}
<div class="ins-sec"><div class="ins-h">🎨 ${t('Kolor gałęzi', 'Branch colour')}</div><div class="colors"><button class="sw none${!n.color ? ' on' : ''}" data-color="" title="${t('automatyczny', 'automatic')}"></button>${SW.map(c => `<button class="sw${n.color === c ? ' on' : ''}" style="background:${c}" data-color="${c}" title="${c}"></button>`).join('')}<label class="sw pick" title="${t('inny kolor', 'custom colour')}"><input type="color" data-k="color" value="${col(n.color, '#6366f1')}"></label></div>
<div class="ins-h">${t('Kształt', 'Shape')}</div><div class="seg">${Object.entries(MM.SHAPES).map(([k, f]) => `<button class="${(n.shape || 'auto') === k ? 'on' : ''}" data-shape="${k}">${esc(f())}</button>`).join('')}</div>
<div class="row"><div class="seg"><button class="${n.bold ? 'on' : ''}" data-tog="bold"><b>B</b></button><button class="${n.italic ? 'on' : ''}" data-tog="italic"><i>I</i></button></div>${isL1 && sh.layout === 'map' ? `<span class="fld inl">${t('Strona', 'Side')}</span><div class="seg">${[['', t('auto', 'auto')], ['L', '⬅'], ['R', '➡']].map(([v, l]) => `<button class="${(n.side || '') === v ? 'on' : ''}" data-side="${v}">${l}</button>`).join('')}</div>` : ''}</div></div>
<div class="ins-sec"><div class="ins-h">😀 ${t('Ikony', 'Icons')} <small>${t('(Ctrl+1…3 – priorytet)', '(Ctrl+1…3 – priority)')}</small></div><div class="icons">${MM.ICONS.map(x => `<button class="${ic.includes(x) ? 'on' : ''}" data-icon="${x}">${x}</button>`).join('')}</div>
<div class="ins-h">✅ ${t('Postęp zadania', 'Task progress')}</div><div class="seg">${[[null, t('brak', 'none')], [0, '0%'], [25, '25%'], [50, '50%'], [75, '75%'], [100, '✔ 100%']].map(([v, l]) => `<button class="${(n.task == null ? null : n.task) === v ? 'on' : ''}" data-task="${v == null ? '' : v}">${l}</button>`).join('')}</div></div>
${multi ? '' : `<div class="ins-sec"><div class="ins-h">📝 ${t('Notatka', 'Note')}</div><textarea class="note-ta" data-k="note" rows="4" placeholder="${t('Dodatkowe wyjaśnienia, definicje, przykłady…', 'Extra explanations, definitions, examples…')}">${esc(n.note || '')}</textarea>
<div class="ins-h">🌐 ${t('Odnośnik', 'Hyperlink')}</div><div class="row2"><input data-k="link" class="link-in" value="${esc(n.link || '')}" placeholder="https://…">${MM.safeUrl(n.link) ? `<a class="btn sm" href="${esc(MM.safeUrl(n.link))}" target="_blank" rel="noopener">↗</a>` : ''}</div></div>`}
<div class="ins-sec"><div class="row act-row"><button class="btn sm" data-act="child">↳ ${t('Podrzędny', 'Subtopic')}</button>${n !== root ? `<button class="btn sm" data-act="sib">↓ ${t('Równorzędny', 'Sibling')}</button>` : ''}<button class="btn sm" data-act="link">🔗 ${t('Połącz z…', 'Connect…')}</button>${n.ch.length ? `<button class="btn sm" data-act="fold">${n.fold ? '⊕ ' + t('Rozwiń', 'Expand') : '⊖ ' + t('Zwiń', 'Collapse')}</button>` : ''}${n !== root && !multi ? `<button class="btn sm" data-act="branch">🧩 ${t('Nowy arkusz z gałęzi', 'Branch → new sheet')}</button>` : ''}${n !== root ? `<button class="btn sm danger" data-act="del">🗑 ${t('Usuń', 'Delete')}</button>` : ''}</div>${!multi && n.ch.length ? `<div class="stats">${t('Tematów w gałęzi', 'Topics in branch')}: <b>${MM.count(n) - 1}</b></div>` : ''}</div>`;
}
const THUMB = {};
UI.themeThumb = id => {
  if (THUMB[id + MM.lang]) return THUMB[id + MM.lang];
  const sh = MM.newSheet('x', MM.topic('Aa', [MM.topic('1', [MM.topic('a'), MM.topic('b')]), MM.topic('2'), MM.topic('3', [MM.topic('c')]), MM.topic('4')])); sh.theme = id;
  return (THUMB[id + MM.lang] = MM.sheetSVG(sh, { pad: 6 }).replace(/width="[\d.]+" height="[\d.]+"/, 'width="100%" height="64" preserveAspectRatio="xMidYMid meet"'));
};
const LAY_IC = { map: '<svg viewBox="0 0 40 24"><rect x="15" y="9" width="10" height="6" rx="3"/><path d="M15 12C10 12 10 4 4 4M15 12C10 12 10 20 4 20M25 12C30 12 30 4 36 4M25 12C30 12 30 20 36 20"/></svg>', right: '<svg viewBox="0 0 40 24"><rect x="2" y="9" width="10" height="6" rx="3"/><path d="M12 12C20 12 18 3 28 3M12 12H28M12 12C20 12 18 21 28 21"/><path d="M28 3h8M28 12h8M28 21h8"/></svg>', left: '<svg viewBox="0 0 40 24"><rect x="28" y="9" width="10" height="6" rx="3"/><path d="M28 12C20 12 22 3 12 3M28 12H12M28 12C20 12 22 21 12 21"/><path d="M4 3h8M4 12h8M4 21h8"/></svg>', down: '<svg viewBox="0 0 40 24"><rect x="15" y="1" width="10" height="6" rx="3"/><path d="M20 7V11M6 11H34M6 11V15M20 11V15M34 11V15"/><rect x="2" y="15" width="8" height="5" rx="2"/><rect x="16" y="15" width="8" height="5" rx="2"/><rect x="30" y="15" width="8" height="5" rx="2"/></svg>', radial: '<svg viewBox="0 0 40 24"><circle cx="20" cy="12" r="4"/><path d="M20 8V2M20 16V22M16 12H6M24 12H34M17 9L11 4M23 9L29 4M17 15L11 20M23 15L29 20"/></svg>' };
function styleTab(sh) {
  return `<div class="ins-sec"><div class="ins-h">🎨 ${t('Motyw', 'Theme')}</div><div class="themes">${Object.entries(MM.THEMES).filter(([, v]) => !v.hidden).map(([id, th]) => `<button class="th-card${sh.theme === id ? ' on' : ''}" data-theme="${id}" style="background:${th.bg}">${UI.themeThumb(id)}<span>${esc(th.name())}</span></button>`).join('')}</div>
<label class="chk"><input type="checkbox" data-sh="rainbow"${sh.rainbow !== false ? ' checked' : ''}> ${t('każda gałąź w innym kolorze', 'each branch in its own colour')}</label></div>
<div class="ins-sec"><div class="ins-h">🧭 ${t('Układ', 'Layout')}</div><div class="lays">${Object.entries(MM.LAYOUTS).map(([id, f]) => `<button class="lay${sh.layout === id ? ' on' : ''}" data-layout="${id}">${LAY_IC[id]}<span>${esc(f())}</span></button>`).join('')}</div>
<div class="ins-h">${t('Linie', 'Lines')}</div><div class="seg">${[['curve', t('krzywe', 'curved')], ['elbow', t('łamane', 'elbow')], ['straight', t('proste', 'straight')]].map(([v, l]) => `<button class="${(sh.line || 'curve') === v ? 'on' : ''}" data-line="${v}">${l}</button>`).join('')}</div>
<label class="fld">${t('Odstępy', 'Spacing')}<input type="range" min="0.6" max="1.8" step="0.1" data-sh="gap" value="${+sh.gap || 1}"></label></div>
<div class="ins-sec"><div class="ins-h">📄 ${t('Arkusz', 'Sheet')}</div><label class="fld">${t('Nazwa arkusza', 'Sheet name')}<input data-sh="name" value="${esc(sh.name)}"></label><div class="row"><button class="btn sm" data-act="fold1">${t('Tylko główne gałęzie', 'Main branches only')}</button><button class="btn sm" data-act="unfold">${t('Rozwiń wszystko', 'Expand all')}</button></div></div>`;
}
function sideEvents() {
  const el = $('#insp');
  el.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return; const sh = MM.sheet(); const d = b.dataset; const ed = ED();
    if (d.color != null) return ed.setProp('color', d.color || null);
    if (d.shape) return ed.setProp('shape', d.shape === 'auto' ? null : d.shape);
    if (d.tog) { const n = ed.sel1(); return ed.setProp(d.tog, n && !n[d.tog] || null); }
    if (d.side != null) return ed.setProp('side', d.side || null);
    if (d.icon) return ed.toggleIcon(d.icon);
    if (d.task != null) return ed.setProp('task', d.task === '' ? null : +d.task);
    if (d.theme) return MM.change(() => { sh.theme = d.theme; });
    if (d.layout) { MM.change(() => { sh.layout = d.layout; }); return setTimeout(() => ed.fit(true), 10); }
    if (d.line) return MM.change(() => { sh.line = d.line; });
    const lk = ed.selLink && sh.links.find(l => l.id === ed.selLink);
    if (lk && d.lkc != null) return MM.change(() => { if (d.lkc) lk.color = d.lkc; else delete lk.color; });
    if (lk && d.lks) return MM.change(() => { if (d.lks === 'solid') lk.solid = true; else delete lk.solid; });
    if (lk && d.lka) return MM.change(() => { if (d.lka === 'end') delete lk.arrow; else lk.arrow = d.lka; });
    const a = d.act; if (!a) return;
    if (a === 'child') ed.addChild(); if (a === 'sib') ed.addSibling(); if (a === 'link') ed.startLink(); if (a === 'fold') ed.toggleFold(); if (a === 'branch') ed.branchSheet(); if (a === 'del') ed.remove();
    if (a === 'lkSwap' && lk) MM.change(() => { [lk.a, lk.b] = [lk.b, lk.a]; });
    if (a === 'fold1') ed.foldAll(1); if (a === 'unfold') ed.foldAll(null);
    if (a === 'olApply') applyOutline(); if (a === 'olCopy') UI.copy($('#olTa').value); if (a === 'olMd') UI.copy(MM.io.toMarkdown([sh]));
  });
  el.addEventListener('input', ev => {
    const i = ev.target; const sh = MM.sheet(); const ed = ED();
    if (i.dataset.k) { const k = i.dataset.k; const v = i.value; const ns = k === 'color' ? ed.selNodes() : [ed.sel1()].filter(Boolean); if (!ns.length) return; MM.change(() => ns.forEach(n => { if (v === '' && k !== 'text') delete n[k]; else n[k] = v; }), { merge: 'in' + k + ns[0].id }); if (k === 'text' && ns[0] === sh.root && MM.P.sheets.length === 1) { MM.P.title = v.split('\n')[0]; UI.renderTop(); } }
    if (i.dataset.sh) { const k = i.dataset.sh; const v = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value; MM.change(() => { sh[k] = v; }, { merge: 'sh' + k }); if (k === 'name') UI.renderSheets(); }
    if (i.dataset.lk) { const lk = sh.links.find(l => l.id === ed.selLink); if (lk) MM.change(() => { lk[i.dataset.lk] = i.type === 'range' ? +i.value : i.value; }, { merge: 'lk' + i.dataset.lk }); }
  });
  el.addEventListener('keydown', ev => { if (ev.target.id === 'olTa' && ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); applyOutline(); } if (ev.target.id === 'olTa' && ev.key === 'Tab') { ev.preventDefault(); const ta = ev.target; const s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); } });
  $('#sideTabs').addEventListener('click', ev => { const b = ev.target.closest('[data-tab]'); if (b) UI.showTab(b.dataset.tab); });
}
function applyOutline() { const v = $('#olTa').value; if (!v.trim()) return; MM.change(() => MM.applyOutline(MM.sheet(), v)); UI.toast('✔ ' + t('Mapa zaktualizowana z konspektu', 'Map updated from the outline')); setTimeout(() => ED().fit(true), 10); }

/* ---------- arkusze ---------- */
UI.renderSheets = () => {
  $('#sheetTabs').innerHTML = MM.P.sheets.map((s, i) => `<button class="pg${i === MM.P.cur ? ' on' : ''}" data-sheet="${i}" title="${t('Kliknij dwukrotnie, aby zmienić nazwę', 'Double-click to rename')}"><span class="pg-dot" style="background:${MM.th(s).root[0]}"></span><span class="pg-n">${esc(s.name)}</span></button>`).join('') + `<button class="pg add" data-sheet="add" title="${t('Nowy arkusz', 'New sheet')}">＋</button>`;
};
UI.switchSheet = i => { if (ED().editing) ED().commitEdit(); MM.P.cur = i; const nf = !MM.sheet().view; ED().sel.clear(); ED().selLink = null; MM.ui.clearSearch(true); UI.renderAll(); if (nf) ED().fit(); MM.app.saveView(); };
UI.addSheet = (sheet) => { const s = sheet || MM.newSheet(t('Arkusz', 'Sheet') + ' ' + (MM.P.sheets.length + 1)); if (!sheet) { s.theme = MM.sheet().theme; } MM.change(() => { MM.P.sheets.push(s); MM.P.cur = MM.P.sheets.length - 1; }); UI.renderAll(); ED().fit(); };
function sheetEvents() {
  const el = $('#sheetTabs');
  el.addEventListener('click', ev => { const b = ev.target.closest('[data-sheet]'); if (!b) return; if (b.dataset.sheet === 'add') return UI.menuAt(b.getBoundingClientRect().left, b.getBoundingClientRect().top - 10 - 40 * (MM.TEMPLATES.length + 2), [{ icon: '📄', label: t('Pusty arkusz', 'Blank sheet'), on: () => UI.addSheet() }, '-', ...MM.TEMPLATES.map(tp => ({ icon: tp.icon, label: tp.name(), on: () => UI.addSheet(tp.make()) }))]); UI.switchSheet(+b.dataset.sheet); });
  el.addEventListener('dblclick', ev => { const b = ev.target.closest('[data-sheet]'); if (!b || b.dataset.sheet === 'add') return; const s = MM.P.sheets[+b.dataset.sheet]; UI.ask(t('Nazwa arkusza', 'Sheet name'), s.name, v => { if (v.trim()) MM.change(() => { s.name = v.trim(); }); UI.renderSheets(); }); });
  el.addEventListener('contextmenu', ev => { const b = ev.target.closest('[data-sheet]'); if (!b || b.dataset.sheet === 'add') return; ev.preventDefault(); const i = +b.dataset.sheet; const s = MM.P.sheets[i];
    UI.menuAt(ev.clientX, ev.clientY - 160, [{ icon: '✏️', label: t('Zmień nazwę', 'Rename'), on: () => UI.ask(t('Nazwa arkusza', 'Sheet name'), s.name, v => { if (v.trim()) MM.change(() => { s.name = v.trim(); }); UI.renderSheets(); }) },
      { icon: '⧉', label: t('Duplikuj', 'Duplicate'), on: () => { const c = JSON.parse(JSON.stringify(s)); c.id = MM.uid('s'); c.name += ' (2)'; UI.addSheet(c); } },
      { icon: '◀', label: t('Przesuń w lewo', 'Move left'), disabled: !i, on: () => MM.change(() => { MM.P.sheets.splice(i - 1, 0, MM.P.sheets.splice(i, 1)[0]); MM.P.cur = i - 1; }) || UI.renderSheets() },
      { icon: '▶', label: t('Przesuń w prawo', 'Move right'), disabled: i >= MM.P.sheets.length - 1, on: () => MM.change(() => { MM.P.sheets.splice(i + 1, 0, MM.P.sheets.splice(i, 1)[0]); MM.P.cur = i + 1; }) || UI.renderSheets() },
      { icon: '🗑', label: t('Usuń arkusz', 'Delete sheet'), danger: true, disabled: MM.P.sheets.length < 2, on: () => UI.confirm(t('Usunąć arkusz?', 'Delete sheet?'), esc(s.name), () => { MM.change(() => { MM.P.sheets.splice(i, 1); MM.P.cur = Math.max(0, Math.min(MM.P.cur, MM.P.sheets.length - 1)); }); UI.renderAll(); }, t('Usuń', 'Delete')) }]); });
}

/* ---------- wyszukiwanie ---------- */
let hitList = [], hitI = -1;
UI.focusSearch = () => { const q = $('#q'); q.focus(); q.select(); };
UI.search = (q, step) => {
  const ed = ED(); ed.hits.clear(); hitList = [];
  q = (q || '').trim().toLowerCase();
  if (q) MM.walk(MM.sheet().root, n => { if (n.text.toLowerCase().includes(q) || (n.note || '').toLowerCase().includes(q)) { hitList.push(n); ed.hits.add(n.id); } });
  $('#qn').textContent = q ? `${hitList.length ? (Math.max(0, hitI) % hitList.length) + 1 : 0}/${hitList.length}` : '';
  if (step && hitList.length) { hitI = (hitI + step + hitList.length) % hitList.length; const n = hitList[hitI]; ed.reveal(n.id); ed.sel.clear(); ed.sel.add(n.id); ed.focus = n.id; MM.render(); ed.center(n.id); $('#qn').textContent = `${hitI + 1}/${hitList.length}`; }
  else { hitI = -1; MM.render(); }
};
UI.clearSearch = (silent) => { $('#q').value = ''; ED().hits.clear(); $('#qn').textContent = ''; if (!silent) MM.render(); };

/* ---------- status ---------- */
UI.status = () => {
  const sh = MM.sheet(); const s = stat(sh);
  $('#stLeft').innerHTML = `<span>🧠 ${t('tematy', 'topics')}: <b>${s.n}</b></span><span>${esc(MM.LAYOUTS[sh.layout] ? MM.LAYOUTS[sh.layout]() : '')}</span><span>${esc(MM.th(sh).name())}</span>${s.tasks ? `<span>✅ ${s.done}/${s.tasks}</span>` : ''}${MM.collab.room ? `<span class="st-co">👥 ${t('na żywo', 'live')}: ${MM.collab.peers.size + 1} ${t('os.', 'ppl')}</span>` : ''}<span class="st-save">${esc(MM.app.savedLabel())}</span>`;
};
UI.afterRender = () => {
  UI.renderTop(); UI.status(); MM.collab && MM.collab.afterRender();
  const ae = document.activeElement; const inSide = ae && $('#insp').contains(ae) && (ae.tagName === 'TEXTAREA' || ae.tagName === 'INPUT');
  if (!inSide) UI.renderSide();
  const ol = $('#olTa'); if (ol && document.activeElement !== ol) ol.value = MM.toOutline(MM.sheet().root);
};
UI.renderAll = () => { UI.renderTop(); UI.renderSheets(); MM.render(); UI.renderSide(); };

/* ---------- eksport ---------- */
function optsHtml(op, o) {
  const seg = (k, list) => `<div class="seg">${list.map(([v, l]) => `<button class="${o[k] === v ? 'on' : ''}" data-o="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
  return (op.includes('scale') ? `<div class="fld"><span>${t('Rozdzielczość', 'Resolution')}</span>${seg('scale', [[1, '1×'], [2, '2×'], [3, '3×'], [4, '4×']])}</div>` : '') +
    (op.includes('quality') ? `<label class="fld">${t('Jakość', 'Quality')} ${Math.round((+o.quality || 0.92) * 100)}%<input type="range" min="0.5" max="1" step="0.02" value="${+o.quality || 0.92}" data-o="quality"></label>` : '') +
    (op.includes('mono') ? `<div class="fld"><span>${t('Kolory', 'Colours')}</span>${seg('mono', [[false, '🎨 ' + t('kolorowo', 'colour')], [true, '🖤 ' + t('oszczędzanie tuszu', 'ink saver')]])}</div>` : '') +
    (op.includes('paper') ? `<div class="fld"><span>${t('Papier', 'Paper')}</span>${seg('paper', [['a4', 'A4'], ['a3', 'A3'], ['letter', 'Letter'], ['fit', t('dopasuj', 'fit')]])}</div><div class="fld"><span>${t('Orientacja', 'Orientation')}</span>${seg('orient', [['auto', t('auto', 'auto')], ['portrait', t('pionowa', 'portrait')], ['landscape', t('pozioma', 'landscape')]])}</div>` : '') +
    (op.includes('transparent') ? `<label class="chk"><input type="checkbox" data-o="transparent"${o.transparent ? ' checked' : ''}> ${t('przezroczyste tło', 'transparent background')}</label><br>` : '') +
    (op.includes('title') ? `<label class="chk"><input type="checkbox" data-o="title"${o.title ? ' checked' : ''}> ${t('dodaj nazwę arkusza', 'add sheet name')}</label><br>` : '') +
    (op.includes('all') && MM.P.sheets.length > 1 ? `<label class="chk"><input type="checkbox" data-o="all"${o.all ? ' checked' : ''}> ${t('wszystkie arkusze', 'all sheets')} (${MM.P.sheets.length})</label>` : '');
}
const HINT = () => ({ kmm: t('Plik projektu ze wszystkimi arkuszami – otworzysz go ponownie w CappyMindMap.', 'Project file with all sheets – reopen it in CappyMindMap.'), png: t('Obraz bezstratny – idealny do notatek i prezentacji.', 'Lossless image – great for notes and slides.'), jpg: t('Mniejszy plik, pełne tło.', 'Smaller file, solid background.'), webp: t('Nowoczesny format do stron WWW.', 'Modern web format.'), bmp: t('Dla starszych programów (np. Paint).', 'For older programs (e.g. Paint).'), svg: t('Grafika wektorowa – ostra przy każdym powiększeniu.', 'Vector graphics – sharp at any zoom.'), pdf: t('Dokument do druku lub wysłania.', 'A document to print or send.'), docx: t('Word: obraz mapy i konspekt z nagłówkami, punktami i notatkami.', 'Word: map image plus an outline with headings, bullets and notes.'), pptx: t('Prezentacja: slajd z całą mapą i osobny slajd dla każdej głównej gałęzi.', 'Slides: the whole map, then one slide per main branch.'), html: t('Jedna strona z mapą (przybliżanie) i rozwijanym konspektem.', 'A single page with the map (zoomable) and a collapsible outline.'), xmind: t('Otworzysz i dalej edytujesz w XMind.', 'Open and keep editing in XMind.'), mm: t('Dla FreeMind, Freeplane i wielu innych programów.', 'For FreeMind, Freeplane and many other apps.'), opml: t('Konspekt dla Workflowy, Dynalist, OmniOutliner i czytników.', 'Outline for Workflowy, Dynalist, OmniOutliner and readers.'), mmd: t('Tekstowa mapa Mermaid – wyświetli się na GitHubie i w Notion.', 'Mermaid text map – renders on GitHub and Notion.'), puml: t('Tekstowa mapa PlantUML.', 'PlantUML text map.'), md: t('Notatka w Markdown: nagłówki, listy, cytaty z notatkami.', 'Markdown notes: headings, lists, quoted notes.'), txt: t('Zwykły tekst z wcięciami tabulatorem.', 'Plain text indented with tabs.') });
UI.exportDlg = (sel) => {
  const F = MM.io.formats(); const G = MM.io.groups(); let cur = F.find(f => f.id === (sel || MM.prefs.lastExport)) || F[1];
  const o = Object.assign({ scale: 2, transparent: false, quality: 0.92, paper: 'a4', orient: 'auto', all: MM.P.sheets.length > 1, title: false, mono: false }, MM.prefs.expOpts || {});
  const m = UI.modal(`<div class="mh">📤 ${t('Eksportuj', 'Export')}<button class="btn xs ghost" data-close>✕</button></div><div class="mb exp"><div class="exp-list"></div><div class="exp-r"><div class="exp-prev"></div><div class="exp-opts"></div></div></div><div class="mf"><span class="hint">${t('Wszystko powstaje w przeglądarce – nic nie jest wysyłane.', 'Everything is made in your browser – nothing is uploaded.')}</span><span class="sp"></span><button class="btn" data-close>${t('Anuluj', 'Cancel')}</button><button class="btn pri" data-act="go">${t('Eksportuj', 'Export')}</button></div>`, 'wide');
  const list = m.querySelector('.exp-list');
  list.innerHTML = Object.entries(G).map(([g, gn]) => `<div class="exp-g">${esc(gn)}</div>` + F.filter(f => f.grp === g).map(f => `<button class="exp-it" data-f="${f.id}"><span class="ei">${f.icon}</span><span>${esc(f.name)}</span><small>${esc(f.ext)}</small></button>`).join('')).join('');
  const draw = () => {
    list.querySelectorAll('.exp-it').forEach(b => b.classList.toggle('on', b.dataset.f === cur.id));
    const prev = m.querySelector('.exp-prev');
    if (cur.text) prev.innerHTML = `<pre class="code small">${esc(String(cur.text()).split('\n').slice(0, 50).join('\n'))}</pre><button class="btn xs" data-act="copytxt">📋 ${t('Kopiuj tekst', 'Copy text')}</button>`;
    else prev.innerHTML = `<div class="thumb">${MM.sheetSVG(MM.sheet(), { bg: o.transparent && /png|webp|svg/.test(cur.id) ? '' : undefined, title: o.title ? MM.sheet().name : '', mono: (cur.opts || []).includes('mono') && o.mono })}</div>`;
    m.querySelector('.exp-opts').innerHTML = optsHtml(cur.opts || [], o) + `<div class="hint">${esc(HINT()[cur.id] || '')}</div>`;
  };
  m.addEventListener('click', async ev => {
    const f = ev.target.closest('[data-f]'); if (f) { cur = F.find(x => x.id === f.dataset.f); draw(); return; }
    const ob = ev.target.closest('[data-o][data-v]'); if (ob) { const v = ob.dataset.v; o[ob.dataset.o] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v; draw(); return; }
    const a = ev.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'copytxt') UI.copy(cur.text());
    if (a.dataset.act === 'go') { a.disabled = true; a.textContent = '⏳ ' + t('Przygotowuję…', 'Preparing…'); MM.prefs.lastExport = cur.id; MM.prefs.expOpts = o; MM.savePrefs(); try { await cur.run(o); if (cur.id !== 'kmm') UI.toast('✅ ' + t('Wyeksportowano', 'Exported') + ': ' + cur.name); UI.closeModal(); } catch (e) { console.error(e); UI.toast('⛔ ' + e.message, 'err'); a.disabled = false; a.textContent = t('Eksportuj', 'Export'); } }
  });
  m.addEventListener('change', ev => { const el = ev.target; if (!el.dataset.o) return; o[el.dataset.o] = el.type === 'checkbox' ? el.checked : +el.value; draw(); });
  draw();
};

/* ---------- druk ---------- */
UI.printDlg = () => {
  const o = Object.assign({ all: false, paper: 'a4', orient: 'auto', title: true, mono: false, outline: false }, MM.prefs.printOpts || {});
  const m = UI.modal(`<div class="mh">🖨️ ${t('Drukuj', 'Print')}<button class="btn xs ghost" data-close>✕</button></div><div class="mb exp pr"><div class="exp-prev"><div class="thumb"></div></div><div class="exp-opts"></div></div><div class="mf"><span class="hint">${t('W oknie drukowania możesz też wybrać „Zapisz jako PDF”.', 'In the print window you can also choose “Save as PDF”.')}</span><span class="sp"></span><button class="btn" data-close>${t('Anuluj', 'Cancel')}</button><button class="btn pri" data-act="go">🖨️ ${t('Drukuj', 'Print')}</button></div>`, 'wide');
  const draw = () => {
    m.querySelector('.thumb').innerHTML = MM.sheetSVG(MM.sheet(), { bg: '#ffffff', title: o.title ? MM.P.title : '', mono: o.mono });
    const seg = (k, list) => `<div class="seg">${list.map(([v, l]) => `<button class="${o[k] === v ? 'on' : ''}" data-o="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
    m.querySelector('.exp-opts').innerHTML = (MM.P.sheets.length > 1 ? `<div class="fld"><span>${t('Co drukować', 'What to print')}</span>${seg('all', [[false, t('bieżący arkusz', 'current sheet')], [true, t('wszystkie arkusze', 'all sheets') + ` (${MM.P.sheets.length})`]])}</div>` : '') +
      `<div class="fld"><span>${t('Kolory', 'Colours')}</span>${seg('mono', [[false, '🎨 ' + t('kolorowo', 'colour')], [true, '🖤 ' + t('oszczędzanie tuszu', 'ink saver')]])}<small class="hint">${o.mono ? t('Czarne linie i teksty, białe tło i białe tematy w czarnych ramkach – bez cieni i kolorowych wypełnień.', 'Black lines and text, white background and white topics in black frames – no shadows or coloured fills.') : t('Mapa w kolorach motywu (z jego tłem).', 'The map in its theme colours (with background).')}</small></div>` +
      `<div class="fld"><span>${t('Papier', 'Paper')}</span>${seg('paper', [['a4', 'A4'], ['a3', 'A3'], ['letter', 'Letter']])}</div><div class="fld"><span>${t('Orientacja', 'Orientation')}</span>${seg('orient', [['auto', t('automatyczna', 'automatic')], ['portrait', t('pionowa', 'portrait')], ['landscape', t('pozioma', 'landscape')]])}</div>` +
      `<label class="chk"><input type="checkbox" data-o="title"${o.title ? ' checked' : ''}> ${t('tytuł na górze strony', 'title at the top')}</label><br><label class="chk"><input type="checkbox" data-o="outline"${o.outline ? ' checked' : ''}> ${t('dołącz konspekt z notatkami (osobna strona)', 'add the outline with notes (separate page)')}</label>`;
  };
  m.addEventListener('click', ev => {
    const b = ev.target.closest('[data-o][data-v]'); if (b) { const v = b.dataset.v; o[b.dataset.o] = v === 'true' ? true : v === 'false' ? false : v; draw(); return; }
    if (ev.target.closest('[data-act="go"]')) { MM.prefs.printOpts = o; MM.savePrefs(); UI.closeModal(); MM.io.print(o); }
  });
  m.addEventListener('change', ev => { const el = ev.target; if (el.dataset.o) { o[el.dataset.o] = el.checked; draw(); } });
  draw();
};

/* ---------- import ---------- */
UI.importDlg = () => {
  const m = UI.modal(`<div class="mh">📥 ${t('Importuj', 'Import')}<button class="btn xs ghost" data-close>✕</button></div><div class="mb imp"><label class="drop"><input type="file" accept="${MM.io.accept}" multiple hidden><div class="drop-ic">📂</div><b>${t('Upuść plik tutaj albo kliknij, aby wybrać', 'Drop a file here or click to choose')}</b><span>${t('Zaimportowana mapa trafi na nowy arkusz.', 'The imported map goes to a new sheet.')}</span></label><div class="fmts">${MM.io.importFormats().map(([e, n]) => `<div><code>${esc(e)}</code> ${esc(n)}</div>`).join('')}</div><label class="fld">${t('…albo wklej tekst (konspekt z wcięciami, Markdown, Mermaid, PlantUML, OPML, FreeMind):', '…or paste text (indented outline, Markdown, Mermaid, PlantUML, OPML, FreeMind):')}<textarea class="mono" rows="8" spellcheck="false" placeholder="${t('Wakacje\n  Gdzie?\n    morze\n    góry\n  Z kim?\n  Budżet', 'Holidays\n  Where?\n    seaside\n    mountains\n  Who with?\n  Budget')}"></textarea></label></div><div class="mf"><button class="btn" data-close>${t('Anuluj', 'Cancel')}</button><button class="btn pri" data-ok>${t('Importuj tekst', 'Import text')}</button></div>`, 'wide');
  const inp = m.querySelector('input[type=file]'); inp.onchange = () => { UI.closeModal(); [...inp.files].forEach(f => MM.io.openFile(f)); };
  const drop = m.querySelector('.drop'); drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); }); drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); UI.closeModal(); [...e.dataTransfer.files].forEach(f => MM.io.openFile(f)); });
  m.querySelector('[data-ok]').onclick = () => { const v = m.querySelector('textarea').value; if (!v.trim()) return; UI.closeModal(); if (!MM.io.pasteText(v)) UI.toast('⛔ ' + t('Nie rozpoznano formatu tekstu.', 'Unrecognised text format.'), 'err'); };
};

/* ---------- ekran startowy ---------- */
UI.start = (first) => {
  const recent = MM.app.recent();
  const thumbs = MM.TEMPLATES.map(tp => { const s = tp.make(); return MM.sheetSVG(s, { pad: 8 }).replace(/width="[\d.]+" height="[\d.]+"/, 'width="100%" height="100%" preserveAspectRatio="xMidYMid meet"'); });
  const m = UI.modal(`<div class="start"><div class="st-hero"><div class="st-logo">${MM.LOGO(64)}</div><div><h1>CappyMindMap</h1><p>${t('Mapy myśli do nauki, notatek i planowania – pisz, a mapa układa się sama. Tab dodaje gałąź, Enter kolejny pomysł.', 'Mind maps for learning, notes and planning – just type and the map arranges itself. Tab adds a branch, Enter the next idea.')}</p></div>${first ? '' : '<button class="btn xs ghost st-x" data-close>✕</button>'}</div>
<div class="st-sec">${t('Zacznij od pustej mapy albo gotowego przykładu', 'Start with a blank map or a ready example')}</div>
<div class="st-grid"><button class="st-card blank" data-new="1"><div class="st-th"><span>＋</span></div><b>${t('Pusta mapa', 'Blank map')}</b><em>${t('jeden temat na środku', 'one central topic')}</em></button>${MM.TEMPLATES.map((tp, i) => `<button class="st-card" data-tpl="${tp.id}"><div class="st-th" style="background:${MM.THEMES[tp.make().theme].bg}">${thumbs[i]}</div><b>${tp.icon} ${esc(tp.name())}</b></button>`).join('')}</div>
<div class="st-row"><button class="btn" data-act="open">📂 ${t('Otwórz plik…', 'Open file…')}</button><button class="btn" data-act="import">📥 ${t('Importuj (XMind, FreeMind, Markdown…)', 'Import (XMind, FreeMind, Markdown…)')}</button>${MM.app.hasAutosave() && first ? `<button class="btn pri" data-act="continue">↩ ${t('Wróć do ostatniej pracy', 'Continue last work')}</button>` : ''}</div>
${recent.length ? `<div class="st-sec">${t('Ostatnie mapy', 'Recent maps')}</div><div class="st-recent">${recent.map((r, i) => `<button data-recent="${i}"><b>${esc(r.title)}</b><span>${esc(new Date(r.at).toLocaleString(MM.lang === 'en' ? 'en-GB' : 'pl-PL'))} · ${+r.sheets || 0} ${t('ark.', 'sh.')}</span></button>`).join('')}</div>` : ''}
<div class="st-foot">© 2026 CappySoft.pl</div></div>`, 'startm' + (first ? ' sticky' : ''));
  m.addEventListener('click', ev => {
    if (ev.target.closest('[data-new]')) { UI.closeModal(); MM.app.newProject(); return; }
    const tp = ev.target.closest('[data-tpl]'); if (tp) { UI.closeModal(); MM.app.newProject(MM.template(tp.dataset.tpl)); return; }
    const r = ev.target.closest('[data-recent]'); if (r) { UI.closeModal(); MM.app.openRecent(+r.dataset.recent); return; }
    const a = ev.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'open') { UI.closeModal(); MM.app.open(); } if (a.dataset.act === 'import') { UI.closeModal(); UI.importDlg(); } if (a.dataset.act === 'continue') UI.closeModal();
  });
};
UI.help = () => {
  const K = [['Tab / Insert', t('nowy temat podrzędny', 'new subtopic')], ['Enter', t('nowy temat równorzędny (Shift – przed)', 'new sibling (Shift – before)')], [t('pisanie', 'typing'), t('zastępuje tekst zaznaczonego tematu', 'replaces the selected topic text')], ['F2', t('edytuj tekst (Shift+Enter – nowa linia)', 'edit text (Shift+Enter – new line)')], ['Del', t('usuń temat z gałęzią', 'delete topic and branch')], [t('strzałki', 'arrows'), t('przejdź do sąsiedniego tematu', 'move to a neighbouring topic')], ['Alt+↑ / ↓', t('przesuń temat wyżej / niżej', 'move topic up / down')], [t('Spacja', 'Space'), t('zwiń / rozwiń gałąź', 'collapse / expand')], ['Ctrl+1…3', t('priorytet 1–3', 'priority 1–3')], ['Ctrl+L', t('połącz z innym tematem', 'connect to another topic')], ['Ctrl+K', t('odnośnik WWW', 'hyperlink')], ['Ctrl+B / I', t('pogrubienie / kursywa', 'bold / italic')], ['Ctrl+C / X / V / D', t('kopiuj / wytnij / wklej / duplikuj', 'copy / cut / paste / duplicate')], ['Ctrl+Z / Y', t('cofnij / ponów', 'undo / redo')], ['Ctrl+F', t('szukaj', 'find')], ['Ctrl+0', t('dopasuj widok', 'fit view')], ['Ctrl + ' + t('kółko', 'wheel'), t('powiększenie', 'zoom')], ['F5', t('prezentacja', 'presentation')], ['Ctrl+S / O / E / P', t('zapisz / otwórz / eksportuj / drukuj', 'save / open / export / print')]];
  UI.modal(`<div class="mh">⌨️ ${t('Skróty i wskazówki', 'Shortcuts & tips')}<button class="btn xs ghost" data-close>✕</button></div><div class="mb help"><table>${K.map(([k, v]) => `<tr><td><kbd>${esc(k)}</kbd></td><td>${esc(v)}</td></tr>`).join('')}</table><ul><li>${t('Przeciągnij temat na inny – stanie się jego tematem podrzędnym. Upuść przy górnej lub dolnej krawędzi – trafi przed lub za niego.', 'Drag a topic onto another to make it a subtopic. Drop near the top or bottom edge to place it before or after.')}</li><li>${t('Wklej (Ctrl+V) listę z wcięciami, notatkę Markdown lub mapę Mermaid – powstaną z niej gałęzie.', 'Paste (Ctrl+V) an indented list, Markdown or a Mermaid map – it becomes branches.')}</li><li>${t('Zakładka „Konspekt” pozwala pisać mapę jak zwykłą listę.', 'The “Outline” tab lets you write the map as a plain list.')}</li><li>${t('Prezentacja pokazuje po kolei każdą główną gałąź (← → lub kliknięcie).', 'Presentation shows each main branch in turn (← → or click).')}</li><li>${t('<b>👥 Razem</b> – wspólna praca na żywo: wyślij link z okna współpracy, a każda zmiana od razu pojawi się u wszystkich. Nic nie jest przechowywane na serwerze.', '<b>👥 Together</b> – live teamwork: send the link from the collaboration window and every change appears for everyone at once. Nothing is stored on a server.')}</li></ul></div>`, 'wide');
};
UI.about = () => UI.modal(`<div class="mh">ℹ️ ${t('O programie', 'About')}<button class="btn xs ghost" data-close>✕</button></div><div class="mb about"><div class="st-logo">${MM.LOGO(72)}</div><h2>CappyMindMap 1.0</h2><p>${t('Program do tworzenia map myśli w przeglądarce. Działa bez instalacji i bez internetu, a pliki zostają na Twoim komputerze.', 'A mind-mapping app in your browser. No install, works offline, your files stay on your computer.')}</p><p>${t('Formaty', 'Formats')}: .CappyMindMap, XMind, FreeMind/Freeplane, OPML, Markdown, Mermaid, PlantUML, PNG, JPG, WebP, BMP, SVG, PDF, DOCX, PPTX, HTML, TXT.</p><p>${t('Licencja', 'Licence')}: MIT · © 2026 <a href="https://cappysoft.pl" target="_blank" rel="noopener">CappySoft.pl</a></p></div>`, 'small');

/* ---------- prezentacja ---------- */
UI.presenting = false; let steps = [], si = 0;
UI.present = () => {
  if (ED().editing) ED().commitEdit(); const sh = MM.sheet(); if (!sh.root.ch.length) { UI.toast('ℹ️ ' + t('Dodaj najpierw kilka gałęzi.', 'Add some branches first.')); return; }
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); $('#stage').focus({ preventScroll: true });
  UI.presenting = true; UI.prevView = Object.assign({}, ED().view()); document.body.classList.add('present'); try { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => { }); } catch (e) { }
  ED().sel.clear(); ED().selLink = null;
  steps = [null, ...MM.layout(sh).root.kids.slice().sort((a, b) => (a.side === b.side ? a.y - b.y : a.side === 'R' ? -1 : 1)).map(L => L.n.id)]; si = 0; showStep();
};
function showStep() {
  const sh = MM.sheet(); const id = steps[si]; const ed = ED();
  if (id) { const n = MM.get(id); n.fold = false; const f = new Set([sh.root.id]); MM.walk(n, x => { f.add(x.id); }); ed.presentFocus = f; } else ed.presentFocus = null;
  MM.render(); const lay = ed.lay; let b;
  if (id) { const ids = ed.presentFocus; b = MM.bboxOf(lay.list.filter(L => ids.has(L.n.id) && L.n !== sh.root)); } else b = lay.bounds;
  ed.animateTo(ed.fitRect(b, { pad: 70, max: 1.8 }), 450);
  const lbl = `${si + 1} / ${steps.length} · ${id ? MM.get(id).text : sh.root.text}`;
  $('#presBar').innerHTML = `<button data-p="-1" title="${t('Poprzedni (←)', 'Previous (←)')}">◀</button><span title="${esc(lbl)}">${esc(lbl)}</span><button data-p="1" title="${t('Następny (→)', 'Next (→)')}">▶</button><button data-p="x" title="${t('Zakończ prezentację (Esc)', 'End presentation (Esc)')}">✕</button>`;
}
UI.presentKey = ev => {
  const k = ev.key; ev.preventDefault();
  if (k === 'Escape' || k === 'q') return UI.endPresent();
  if (k === 'ArrowRight' || k === 'ArrowDown' || k === ' ' || k === 'PageDown' || k === 'Enter') { if (si < steps.length - 1) { si++; showStep(); } else UI.endPresent(); }
  if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp' || k === 'Backspace') { if (si > 0) { si--; showStep(); } }
  if (k === 'Home') { si = 0; showStep(); }
};
document.addEventListener('fullscreenchange', () => { if (UI.presenting) setTimeout(showStep, 80); });
window.addEventListener('resize', () => { if (UI.presenting) { clearTimeout(UI._rz); UI._rz = setTimeout(showStep, 120); } });
UI.endPresent = () => { UI.presenting = false; document.body.classList.remove('present'); ED().presentFocus = null; try { document.fullscreenElement && document.exitFullscreen(); } catch (e) { } MM.render(); if (UI.prevView) ED().animateTo(UI.prevView, 300); };

/* ---------- start interfejsu ---------- */
/* ---------- kim jestem ---------- */
UI.meDlg = (cb, sticky) => {
  const me = MM.me(); let color = me.color;
  const m = UI.modal(`<div class="mh">🙂 ${t('Kim jesteś?', 'Who are you?')}${sticky ? '' : '<button class="btn xs ghost" data-close>✕</button>'}</div><div class="mb">
<p class="hint">${t('Imię i kolor zapisują się <b>tylko w tej przeglądarce</b>, nie ma kont ani haseł. Przy wspólnej pracy inni widzą, kto jest w pokoju, który temat ma zaznaczony i kto ostatnio go zmienił.', 'Your name and colour are saved <b>only in this browser</b>, with no accounts or passwords. When working together, others see who is in the room, which topic they have selected and who changed it last.')}</p>
<label class="fld"><span>${t('Imię', 'Name')}</span><input class="big" data-me="name" value="${esc(me.name)}" maxlength="40" placeholder="${t('np. Ola', 'e.g. Ola')}"></label>
<div class="fld"><span>${t('Kolor', 'Colour')}</span><div class="swatches">${MM.COLORS.map(c => `<button class="sw${c === color ? ' on' : ''}" data-mc="${c}" style="background:${c}"></button>`).join('')}</div></div></div>
<div class="mf">${sticky ? '' : `<button class="btn" data-close>${t('Anuluj', 'Cancel')}</button>`}<button class="btn pri" data-ok>OK</button></div>`, 'small' + (sticky ? ' sticky' : ''));
  const inp = m.querySelector('[data-me="name"]'); setTimeout(() => inp.focus(), 30);
  m.addEventListener('click', ev => { const c = ev.target.closest('[data-mc]'); if (c) { color = c.dataset.mc; m.querySelectorAll('[data-mc]').forEach(b => b.classList.toggle('on', b === c)); } });
  const ok = () => { const v = inp.value.trim(); if (!v) { inp.focus(); inp.classList.add('err'); return; } UI.closeModal(); MM.setMe(v, color); MM.render(); UI.toast('🙂 ' + t('Cześć', 'Hi') + ', ' + v + '!'); cb && cb(); };
  m.querySelector('[data-ok]').onclick = ok; inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') ok(); });
};

/* ---------- wspólna praca ---------- */
UI.collabDlg = () => {
  const CO = MM.collab; if (!MM.me().name) return UI.meDlg(() => UI.collabDlg());
  const draw = m => {
    const st = CO.status(); const me = MM.me();
    m.querySelector('.mb').innerHTML = !CO.room ? `<div class="co-hero">👥</div><p>${t('Twórzcie tę mapę myśli razem i na żywo, np. podczas burzy mózgów w grupie. Każdy nowy temat, zmiana tekstu, koloru czy połączenia od razu pojawia się u wszystkich.', 'Build this mind map together, live – e.g. in a group brainstorm. Every new topic and every change of text, colour or connection appears for everyone at once.')}</p>
<ul class="co-list"><li>🔒 ${t('<b>Nic nie jest przechowywane na serwerze.</b> Dane idą bezpośrednio między waszymi przeglądarkami, zaszyfrowane kluczem z linku.', '<b>Nothing is stored on a server.</b> Data goes straight between your browsers, encrypted with a key from the link.')}</li><li>📡 ${t('Do zestawienia połączenia (albo gdy szkolna sieć blokuje połączenie bezpośrednie) służy publiczny przekaźnik. Widzi tylko zaszyfrowane wiadomości i ich nie zapisuje.', 'A public relay is used to set up the connection (or when a school network blocks direct connections). It sees only encrypted messages and does not save them.')}</li><li>🌿 ${t('Każdy zwija i przybliża mapę po swojemu – to nie przeszkadza innym.', 'Everyone collapses and zooms the map their own way – it does not disturb others.')}</li><li>💾 ${t('Mapa zostaje na urządzeniach uczestników. Zapisz ją też do pliku 💾.', 'The map stays on the participants’ devices. Save it to a file 💾 as well.')}</li></ul>
<div class="row2"><button class="btn pri" data-co="create">🔗 ${t('Utwórz pokój dla tej mapy', 'Create a room for this map')}</button></div>
<div class="fld"><span>${t('…albo dołącz: wpisz kod lub wklej link', '…or join: type a code or paste a link')}</span><div class="row2"><input data-co="link" placeholder="K7MX-4QTR"><button class="btn" data-co="join">${t('Dołącz', 'Join')}</button></div></div>
<p class="hint">${t('Dołączenie zastąpi otwartą mapę wspólną. Obecna trafi na listę ostatnich map.', 'Joining replaces the open map with the shared one. The current one goes to recent maps.')}</p>`
      : `<p>${t('Wyślij ten link osobom, z którymi pracujesz (np. w Teams lub e-dzienniku). <b>Kto ma link, może edytować mapę.</b>', 'Send this link to the people you work with (e.g. in Teams or a class chat). <b>Anyone with the link can edit the map.</b>')}</p>
<div class="row2 co-link"><input readonly value="${esc(CO.link())}"><button class="btn pri" data-co="copy">📋 ${t('Kopiuj', 'Copy')}</button></div>
${CO.code.html()}
<div class="ins-h">${t('W pokoju', 'In the room')}</div><div class="co-peers"><div class="co-p"><span class="av" style="background:${col(me.color, '#64748b')}">${esc(MM.initials(me.name))}</span><b>${esc(me.name)}</b><small>${t('ty', 'you')}</small></div>${[...CO.peers.values()].map(p => `<div class="co-p"><span class="av" style="background:${col(p.color, '#94a3b8')}">${esc(MM.initials(p.name))}</span><b>${esc(p.name)}</b><small>${p.via === 'p2p' ? '🔒 ' + t('bezpośrednio', 'direct') : '🔒 ' + t('przez przekaźnik', 'via relay')}</small></div>`).join('') || `<p class="hint">${t('Czekam, aż ktoś dołączy…', 'Waiting for someone to join…')}</p>`}</div>
<p class="hint">📡 ${t('Przekaźniki', 'Relays')}: ${st.brokers}/${CO.room.mq.length} ${st.brokers ? '✔' : t('– łączenie… (wspólna praca w kartach tej przeglądarki działa i bez nich)', '– connecting… (tabs in this browser work without them)')}</p>
<div class="row2"><button class="btn" data-co="me">🙂 ${t('Zmień imię lub kolor', 'Change name or colour')}</button><button class="btn danger" data-co="leave">🚪 ${t('Opuść pokój', 'Leave the room')}</button></div>`;
  };
  const m = UI.modal(`<div class="mh">👥 ${t('Wspólna praca', 'Work together')}<button class="btn xs ghost" data-close>✕</button></div><div class="mb co"></div>`, '');
  draw(m); const iv = setInterval(() => { if (!document.body.contains(m)) return clearInterval(iv); if (!m.querySelector('[data-co="link"]:focus')) draw(m); }, 1500);
  m.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-co]'); if (!b || b.tagName === 'INPUT') return; const k = b.dataset.co;
    if (k === 'create') { await MM.collab.create(); draw(m); UI.copy(MM.collab.link()); }
    if (/^(big|code-)/.test(k)) MM.collab.code.click(k, m, draw);
    if (k === 'copy') UI.copy(MM.collab.link());
    if (k === 'leave') { MM.collab.leave(); draw(m); }
    if (k === 'me') UI.meDlg(() => UI.collabDlg());
    if (k === 'join') { const v = m.querySelector('[data-co="link"]').value; if (!/kmm=/.test(v) && MM.collab.code.looksLike(v)) { UI.closeModal(); MM.collab.code.join(v); return; } if (!/kmm=/.test(v)) { UI.toast('⛔ ' + t('To nie jest kod ani link do pokoju CappyMindMap.', 'This is not a CappyMindMap room code or link.'), 'err'); return; } UI.closeModal(); UI.joinFlow(v.slice(v.indexOf('#'))); }
  });
  m.addEventListener('keydown', e => e.stopPropagation());
};
UI.joinFlow = (hash) => {
  const go = async () => { await MM.collab.join(hash); UI.toast('🔗 ' + t('Łączę ze wspólną mapą…', 'Connecting to the shared map…')); setTimeout(() => { if (MM.collab.room && !MM.collab.peers.size) UI.toast('⏳ ' + t('Nikogo jeszcze nie ma w pokoju – mapa pojawi się, gdy ktoś z linkiem będzie online.', 'Nobody is in the room yet – the map appears when someone with the link is online.')); }, 9000); };
  UI.closeModal(); if (!MM.me().name) UI.meDlg(go, true); else go();
};

UI.init = () => {
  $('#newBtn').onclick = () => UI.start(); $('#openBtn').onclick = () => MM.app.open(); $('#saveBtn').onclick = () => MM.app.save(); $('#printBtn').onclick = () => UI.printDlg();
  $('#undoBtn').onclick = UI.undo; $('#redoBtn').onclick = UI.redo; $('#addBtn').onclick = () => ED().addChild(); $('#sibBtn').onclick = () => ED().addSibling(); $('#linkBtn').onclick = () => ED().startLink(); $('#presentBtn').onclick = () => UI.present();
  $('#impBtn').onclick = () => UI.importDlg(); $('#expBtn').onclick = () => UI.exportDlg(); $('#langBtn').onclick = () => MM.app.setLang(MM.lang === 'pl' ? 'en' : 'pl'); $('#themeBtn').onclick = () => MM.app.theme(); $('#helpBtn').onclick = UI.help;
  $('#collabBtn').onclick = () => UI.collabDlg();
  $('#zIn').onclick = () => ED().zoomAt(ED().view().z * 1.2); $('#zOut').onclick = () => ED().zoomAt(ED().view().z / 1.2); $('#zFit').onclick = () => ED().fit(true); $('#zoomLbl').onclick = () => ED().zoomAt(1);
  $('#title').addEventListener('change', e => { MM.change(() => { MM.P.title = e.target.value.trim() || 'CappyMindMap'; }); });
  $('#title').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
  $$('.tb-menu').forEach(b => b.addEventListener('click', () => { const open = b.classList.contains('open'); UI.closeMenus(); if (open) return; b.classList.add('open'); const r = b.getBoundingClientRect(); UI.menuAt(r.left, r.bottom + 4, MENUS[b.dataset.menu]()); b.classList.add('open'); }));
  const q = $('#q'); q.addEventListener('input', () => UI.search(q.value)); q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); UI.search(q.value, e.shiftKey ? -1 : 1); } if (e.key === 'Escape') { UI.clearSearch(); $('#stage').focus(); } });
  $('#presBar').addEventListener('click', ev => { const b = ev.target.closest('[data-p]'); if (!b) return; if (b.dataset.p === 'x') return UI.endPresent(); UI.presentKey({ key: b.dataset.p === '1' ? 'ArrowRight' : 'ArrowLeft', preventDefault() { } }); });
  $('#stage').addEventListener('click', ev => { if (UI.presenting && !ev.composedPath().some(el => el.id === 'presBar')) UI.presentKey({ key: 'ArrowRight', preventDefault() { } }); });
  sideEvents(); sheetEvents();
  // przeciąganie plików na okno
  window.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); $('#stage').classList.add('dropping'); } });
  window.addEventListener('dragleave', e => { if (!e.relatedTarget) $('#stage').classList.remove('dropping'); });
  window.addEventListener('drop', e => { if (!e.dataTransfer || !e.dataTransfer.files.length) return; e.preventDefault(); $('#stage').classList.remove('dropping'); [...e.dataTransfer.files].forEach(f => MM.io.openFile(f)); });
};
})();
