/* KapiMindMap · aplikacja: start, zapis i odczyt .KapiMindMap, autozapis, ostatnie mapy, język, motyw */
'use strict';
(function () {
const { t, $ } = MM;
const APP = MM.app = {};
const Q = new URLSearchParams(location.search);
const AUTO = 'kapimindmap.autosave', RECENT = 'kapimindmap.recent';

MM.LOGO = (s = 32) => `<svg width="${s}" height="${s}" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="mlg${s}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#db2777"/></linearGradient></defs><rect x="4" y="4" width="92" height="92" rx="24" fill="url(#mlg${s})"/><g stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".95"><path d="M50 50C40 50 36 30 22 28"/><path d="M50 50C40 50 38 70 22 74"/><path d="M50 50C60 50 62 28 78 26"/><path d="M50 50C62 50 64 64 80 70"/></g><g fill="#fff"><circle cx="20" cy="28" r="7"/><circle cx="20" cy="74" r="7"/><circle cx="80" cy="26" r="7"/><circle cx="81" cy="70" r="7"/></g><circle cx="50" cy="50" r="15" fill="#fde047" stroke="#fff" stroke-width="4"/><circle cx="45" cy="47" r="2.4" fill="#4c1d95"/><circle cx="55" cy="47" r="2.4" fill="#4c1d95"/><path d="M45 54q5 4 10 0" stroke="#4c1d95" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`;

/* ---------- język i motyw ---------- */
APP.setLang = l => { MM.lang = l; MM.prefs.lang = l; MM.savePrefs(); document.documentElement.lang = l; MM.ui.renderAll(); };
APP.theme = () => { const d = !document.body.classList.contains('dark'); document.body.classList.toggle('dark', d); MM.prefs.dark = d; MM.savePrefs(); MM.render(); };

/* ---------- projekt ---------- */
APP.newProject = (tpl) => {
  const sh = tpl ? tpl.make() : MM.newSheet(t('Mapa', 'Map'), MM.topic(t('Główny temat', 'Central topic')));
  if (!tpl && document.body.classList.contains('dark')) sh.theme = 'ciemny';
  MM.P = MM.newProject(sh); MM.P.title = tpl ? tpl.name() : t('Nowa mapa myśli', 'New mind map');
  APP.handle = null; MM.clearHist(); MM.ed.sel.clear(); MM.ed.sel.add(sh.root.id); MM.ed.focus = sh.root.id; MM.ui.renderAll(); APP.autosave();
  setTimeout(() => { MM.ed.fit(); if (!tpl) { const v = MM.ed.view(); v.z = Math.min(v.z, 1.2); const r = $('#stage').getBoundingClientRect(); v.x = r.width / 2; v.y = r.height / 2; MM.ed.applyView(); MM.ed.edit(sh.root.id); } }, 30);
};
APP.loadProject = (obj, name) => {
  try { MM.normalize(obj); } catch (e) { MM.ui.toast('⛔ ' + e.message, 'err'); return; }
  const nf = !obj.sheets[obj.cur].view; MM.P = obj; MM.clearHist(); MM.ed.sel.clear(); MM.ui.renderAll(); setTimeout(() => { if (nf) MM.ed.fit(); else MM.render(); }, 30);
  APP.autosave(); APP.addRecent();
  if (name) MM.ui.toast('📂 ' + t('Otwarto', 'Opened') + ': ' + name);
};
const serialize = () => JSON.stringify(Object.assign({}, MM.P, { format: MM.FORMAT, version: MM.VERSION, app: 'KapiMindMap 1.0 – CappySoft.pl', modified: new Date().toISOString() }), null, 1);
APP.serialize = serialize;
APP.save = async (asNew) => {
  if (MM.ed.editing) MM.ed.commitEdit();
  const data = serialize(); const name = MM.safeName(MM.P.title) + MM.EXT;
  if (window.showSaveFilePicker) {
    try {
      if (!APP.handle || asNew) APP.handle = await showSaveFilePicker({ suggestedName: name, types: [{ description: 'KapiMindMap', accept: { 'application/json': [MM.EXT] } }] });
      const w = await APP.handle.createWritable(); await w.write(data); await w.close();
      MM.ui.toast('💾 ' + t('Zapisano', 'Saved') + ': ' + APP.handle.name); APP.addRecent(); return;
    } catch (e) { if (e && e.name === 'AbortError') return; APP.handle = null; }
  }
  MM.download(name, data, 'application/json'); APP.addRecent(); MM.ui.toast('💾 ' + t('Pobrano plik', 'Downloaded') + ': ' + name);
};
APP.open = async () => {
  if (window.showOpenFilePicker) {
    try { const [h] = await showOpenFilePicker({ types: [{ description: t('Mapy myśli', 'Mind maps'), accept: { 'application/octet-stream': MM.io.accept.split(',') } }] }); const f = await h.getFile(); if (/\.kapimindmap$/i.test(f.name)) APP.handle = h; await MM.io.openFile(f); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const i = document.createElement('input'); i.type = 'file'; i.accept = MM.io.accept; i.onchange = () => { if (i.files[0]) MM.io.openFile(i.files[0]); }; i.click();
};

/* ---------- autozapis i ostatnie ---------- */
let saveT = 0;
APP.autosave = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(AUTO, serialize()); APP.autoAt = new Date(); } catch (e) { APP.autoAt = null; } MM.ui.status(); }, 600); };
APP.saveView = () => APP.autosave();
APP.hasAutosave = () => { try { return !!localStorage.getItem(AUTO); } catch (e) { return false; } };
APP.savedLabel = () => (APP.autoAt ? `✓ ${t('autozapis', 'autosaved')} ${APP.autoAt.toLocaleTimeString(MM.lang === 'en' ? 'en-GB' : 'pl-PL', { hour: '2-digit', minute: '2-digit' })}` : '');
APP.recent = () => { try { return JSON.parse(localStorage.getItem(RECENT)) || []; } catch (e) { return []; } };
APP.addRecent = () => { try { const data = serialize(); if (data.length > 1500000) return; const L = APP.recent().filter(r => r.title !== MM.P.title); L.unshift({ title: MM.P.title, at: Date.now(), sheets: MM.P.sheets.length, data }); localStorage.setItem(RECENT, JSON.stringify(L.slice(0, 6))); } catch (e) { } };
APP.openRecent = i => { const r = APP.recent()[i]; if (r) APP.loadProject(JSON.parse(r.data)); };

/* ---------- start ---------- */
APP.init = () => {
  MM.lang = Q.get('lang') || MM.prefs.lang || ((navigator.language || 'pl').startsWith('pl') ? 'pl' : 'en'); document.documentElement.lang = MM.lang;
  if (Q.get('dark') === '1' || (Q.get('dark') !== '0' && MM.prefs.dark)) document.body.classList.add('dark');
  if (MM.prefs.panels === false) document.body.classList.add('noside');
  $('#logo').innerHTML = MM.LOGO(30);
  let P = null; try { P = JSON.parse(localStorage.getItem(AUTO)); if (P) MM.normalize(P); } catch (e) { P = null; }
  const tp = Q.get('template') && MM.template(Q.get('template'));
  if (tp) { P = MM.newProject(tp.make()); P.title = tp.name(); }
  if (!P) { const s = MM.TEMPLATES[0].make(); P = MM.newProject(s); P.title = MM.TEMPLATES[0].name(); }
  MM.P = P; const needFit = !MM.sheet().view || !!tp;
  MM.ed.init(); MM.ui.init(); MM.ui.renderAll();
  requestAnimationFrame(() => { if (needFit) MM.ed.fit(); else MM.render(); });
  if (!Q.get('nostart') && !tp && !MM.prefs.seen) MM.ui.start(true);
  MM.prefs.seen = true; MM.savePrefs();
  window.addEventListener('beforeunload', () => { try { localStorage.setItem(AUTO, serialize()); } catch (e) { } });
};
document.addEventListener('DOMContentLoaded', APP.init);
})();
