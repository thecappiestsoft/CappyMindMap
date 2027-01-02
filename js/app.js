/* CappyMindMap · aplikacja: start, zapis i odczyt .CappyMindMap, autozapis, ostatnie mapy, język, motyw */
'use strict';
(function () {
const { t, $ } = MM;
const APP = MM.app = {};
const Q = new URLSearchParams(location.search);
const AUTO = 'kapimindmap.autosave', RECENT = 'kapimindmap.recent';
/* Tytuł karty: stały opis, dopóki widać projekt przykładowy z pierwszego uruchomienia, potem „nazwa projektu – CappyMindMap” */
let wzor; MM.tytul = () => { if (wzor === undefined) wzor = APP.hasAutosave() || Q.get('template') || location.hash ? null : MM.P.title; document.title = MM.P.title === wzor ? t('CappyMindMap – mapy myśli w przeglądarce', 'CappyMindMap – mind maps in the browser') : `${MM.P.title} – CappyMindMap`; };

MM.LOGO = (s = 32) => { const id = "lg" + s + Math.random().toString(36).slice(2, 6); return `<svg width="${s}" height="${s}" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#db2777"/></linearGradient></defs><rect x="4" y="4" width="92" height="92" rx="24" fill="url(#${id})"/><g stroke-width="4.5" stroke-linecap="round" fill="none"><path d="M50 52C44 40 30 30 20 24" stroke="#fde047"/><path d="M50 52C56 40 70 30 80 24" stroke="#67e8f9"/><path d="M48 56C36 54 26 58 15 60" stroke="#86efac"/><path d="M52 56C64 54 74 58 85 60" stroke="#fda4af"/></g><circle cx="19" cy="23" r="7" fill="#fde047"/><circle cx="81" cy="23" r="7" fill="#67e8f9"/><circle cx="14" cy="60" r="6" fill="#86efac"/><circle cx="86" cy="60" r="6" fill="#fda4af"/><ellipse cx="50" cy="81" rx="30" ry="5" fill="#000" opacity=".15"/><g transform="translate(23 46) scale(1.3)"><ellipse cx="18" cy="19" rx="16" ry="10" fill="#b98258"/><rect x="6" y="24" width="4.5" height="8" rx="2" fill="#7a4f31"/><rect x="11.5" y="24.5" width="4.5" height="7.5" rx="2" fill="#8a5c3b"/><rect x="21" y="24" width="4.5" height="8" rx="2" fill="#7a4f31"/><rect x="26" y="24.5" width="4.5" height="7.5" rx="2" fill="#8a5c3b"/><ellipse cx="14" cy="15" rx="10" ry="4" fill="#c8946a" opacity=".55"/><ellipse cx="27" cy="13" rx="9" ry="8" fill="#b98258"/><rect x="28" y="8" width="13" height="13" rx="6" fill="#a3714b"/><ellipse cx="23" cy="6" rx="3.2" ry="2.8" fill="#7a4f31"/><ellipse cx="23" cy="6.4" rx="1.7" ry="1.5" fill="#5d3a22"/><circle cx="29" cy="11.5" r="1.9" fill="#2b1a10"/><circle cx="29.6" cy="10.9" r=".6" fill="#fff"/><ellipse cx="38.6" cy="12.6" rx=".9" ry="1.5" fill="#3b2414"/><circle cx="31.5" cy="16.5" r="2" fill="#ff8fa3" opacity=".5"/><path d="M35 17.5 q2 1.8 4 0" stroke="#5a3a24" stroke-width=".8" fill="none"/></g></svg>`; };

/* ---------- język i motyw ---------- */
APP.setLang = l => { MM.lang = l; MM.prefs.lang = l; MM.savePrefs(); document.documentElement.lang = l; MM.ui.renderAll(); };
APP.theme = () => { const d = !document.body.classList.contains('dark'); document.body.classList.toggle('dark', d); MM.prefs.dark = d; MM.savePrefs(); MM.render(); };

/* ---------- projekt ---------- */
APP.newProject = (tpl) => {
  if (MM.collab.room) MM.collab.leave();
  const sh = tpl ? tpl.make() : MM.newSheet(t('Mapa', 'Map'), MM.topic(t('Główny temat', 'Central topic')));
  if (!tpl && document.body.classList.contains('dark')) sh.theme = 'ciemny';
  MM.P = MM.newProject(sh); MM.P.title = tpl ? tpl.name() : t('Nowa mapa myśli', 'New mind map'); MM.collab.reset();
  APP.handle = null; MM.clearHist(); MM.ed.sel.clear(); MM.ed.sel.add(sh.root.id); MM.ed.focus = sh.root.id; MM.ui.renderAll(); APP.autosave();
  setTimeout(() => { MM.ed.fit(); if (!tpl) { const v = MM.ed.view(); v.z = Math.min(v.z, 1.2); const r = $('#stage').getBoundingClientRect(); v.x = r.width / 2; v.y = r.height / 2; MM.ed.applyView(); MM.ed.edit(sh.root.id); } }, 30);
};
APP.loadProject = (obj, name) => {
  try { obj = MM.normalize(obj); } catch (e) { MM.ui.toast('⛔ ' + e.message, 'err'); return; }
  if (MM.collab.room) MM.collab.leave(); delete obj.room;
  const nf = !obj.sheets[obj.cur].view; MM.P = obj; MM.collab.reset(); MM.clearHist(); MM.ed.sel.clear(); MM.ui.renderAll(); setTimeout(() => { if (nf) MM.ed.fit(); else MM.render(); }, 30);
  APP.autosave(); APP.addRecent();
  if (name) MM.ui.toast('📂 ' + t('Otwarto', 'Opened') + ': ' + name);
};
const serialize = () => JSON.stringify(Object.assign({}, MM.P, { format: MM.FORMAT, version: MM.VERSION, app: 'CappyMindMap 1.0 – CappySoft.pl', modified: new Date().toISOString() }), null, 1);
APP.serialize = serialize;
APP.save = async (asNew) => {
  if (MM.ed.editing) MM.ed.commitEdit();
  const data = serialize(); const name = MM.safeName(MM.P.title) + MM.EXT;
  if (window.showSaveFilePicker) {
    try {
      if (!APP.handle || asNew) APP.handle = await showSaveFilePicker({ suggestedName: name, types: [{ description: 'CappyMindMap', accept: { 'application/json': [MM.EXT] } }] });
      const w = await APP.handle.createWritable(); await w.write(data); await w.close();
      MM.ui.toast('💾 ' + t('Zapisano', 'Saved') + ': ' + APP.handle.name); APP.addRecent(); return;
    } catch (e) { if (e && e.name === 'AbortError') return; APP.handle = null; }
  }
  MM.download(name, data, 'application/json'); APP.addRecent(); MM.ui.toast('💾 ' + t('Pobrano plik', 'Downloaded') + ': ' + name);
};
APP.open = async () => {
  if (window.showOpenFilePicker) {
    try { const [h] = await showOpenFilePicker({ types: [{ description: t('Mapy myśli', 'Mind maps'), accept: { 'application/octet-stream': MM.io.accept.split(',') } }] }); const f = await h.getFile(); if (/\.(?:cappy|kapi)mindmap$/i.test(f.name)) APP.handle = h; await MM.io.openFile(f); return; }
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
APP.recent = () => { try { const L = JSON.parse(localStorage.getItem(RECENT)); return Array.isArray(L) ? L.filter(r => MM.isObj(r) && typeof r.data === 'string').map(r => ({ title: MM.text(r.title), at: +r.at || 0, sheets: +r.sheets || 0, data: r.data })) : []; } catch (e) { return []; } };
APP.addRecent = () => { try { const data = serialize(); if (data.length > 1500000) return; const L = APP.recent().filter(r => r.title !== MM.P.title); L.unshift({ title: MM.P.title, at: Date.now(), sheets: MM.P.sheets.length, data }); localStorage.setItem(RECENT, JSON.stringify(L.slice(0, 6))); } catch (e) { } };
APP.openRecent = i => { const r = APP.recent()[i]; if (!r) return; let o = null; try { o = JSON.parse(r.data); } catch (e) { } APP.loadProject(o); };

/* ---------- start ---------- */
APP.init = () => {
  const L = [Q.get('lang'), MM.prefs.lang].find(l => l === 'pl' || l === 'en'); MM.lang = L || ((navigator.language || 'pl').startsWith('pl') ? 'pl' : 'en'); document.documentElement.lang = MM.lang;
  if (Q.get('dark') === '1' || (Q.get('dark') !== '0' && MM.prefs.dark)) document.body.classList.add('dark');
  if (MM.prefs.panels === false) document.body.classList.add('noside');
  $('#logo').innerHTML = MM.LOGO(30);
  let P = null; try { P = JSON.parse(localStorage.getItem(AUTO)); if (P) P = MM.normalize(P); } catch (e) { P = null; }
  const tp = Q.get('template') && MM.template(Q.get('template'));
  if (tp) { P = MM.newProject(tp.make()); P.title = tp.name(); }
  if (!P) { const s = MM.TEMPLATES[0].make(); P = MM.newProject(s); P.title = MM.TEMPLATES[0].name(); }
  MM.P = P; const needFit = !MM.sheet().view || !!tp;
  MM.collab.reset(); MM.ed.init(); MM.ui.init(); MM.ui.renderAll();
  requestAnimationFrame(() => { if (needFit) MM.ed.fit(); else MM.render(); });
  MM.collab.code.boot();
  if (/kmm=/.test(location.hash)) MM.ui.joinFlow();
  else if (!Q.get('nostart') && !tp && !MM.prefs.seen) MM.ui.start(true);
  MM.prefs.seen = true; MM.savePrefs();
  window.addEventListener('beforeunload', () => { try { localStorage.setItem(AUTO, serialize()); } catch (e) { } });
};
document.addEventListener('DOMContentLoaded', APP.init);
})();
