/* CappyMindMap · edytor: widok, zaznaczanie, klawiatura, edycja tekstu, przeciąganie gałęzi, połączenia, schowek */
'use strict';
(function () {
const { t, esc, $, clamp } = MM;
const ED = MM.ed = { sel: new Set(), focus: null, selLink: null, editing: null, linkFrom: null, hits: new Set(), presentFocus: null };
let LAY = null; // ostatni układ

/* ---------- widok ---------- */
const view = () => { const sh = MM.sheet(); if (!sh.view) sh.view = { x: 0, y: 0, z: 1 }; return sh.view; };
ED.view = view;
const stageRect = () => $('#stage').getBoundingClientRect();
ED.toWorld = (cx, cy) => { const r = stageRect(), v = view(); return { x: (cx - r.left - v.x) / v.z, y: (cy - r.top - v.y) / v.z }; };
ED.toScreen = (x, y) => { const r = stageRect(), v = view(); return { x: x * v.z + v.x + r.left, y: y * v.z + v.y + r.top }; };
function applyView() { const v = view(); $('#world').setAttribute('transform', `translate(${v.x},${v.y}) scale(${v.z})`); $('#zoomLbl').textContent = Math.round(v.z * 100) + '%'; if (ED.editing) placeEditor(); }
ED.applyView = applyView;
let anim = 0;
ED.animateTo = (tv, ms = 320) => {
  cancelAnimationFrame(anim); const v = view(); const s = { x: v.x, y: v.y, z: v.z }; const t0 = performance.now();
  if (ms <= 0 || document.hidden) { Object.assign(v, tv); applyView(); return; }
  const step = now => { const k = Math.min(1, (now - t0) / ms); const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; v.x = s.x + (tv.x - s.x) * e; v.y = s.y + (tv.y - s.y) * e; v.z = s.z + (tv.z - s.z) * e; applyView(); if (k < 1) anim = requestAnimationFrame(step); };
  anim = requestAnimationFrame(step);
};
ED.fitRect = (b, o = {}) => { const r = stageRect(); const pad = o.pad || 50; const z = clamp(Math.min((r.width - pad * 2) / Math.max(b.w, 1), (r.height - pad * 2) / Math.max(b.h, 1)), 0.15, o.max || 1.4); return { z, x: r.width / 2 - (b.x + b.w / 2) * z, y: r.height / 2 - (b.y + b.h / 2) * z }; };
ED.fit = (animate) => { if (!LAY) MM.render(); const tv = ED.fitRect(LAY.bounds); if (animate) ED.animateTo(tv); else { Object.assign(view(), tv); applyView(); } };
ED.zoomAt = (z, cx, cy) => { const r = stageRect(); const v = view(); z = clamp(z, 0.1, 4); if (cx == null) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; } const wx = (cx - r.left - v.x) / v.z, wy = (cy - r.top - v.y) / v.z; v.z = z; v.x = cx - r.left - wx * z; v.y = cy - r.top - wy * z; applyView(); MM.app.saveView(); };
ED.center = (id, animate = true) => { const L = LAY && LAY.by.get(id); if (!L) return; const r = stageRect(), v = view(); const sx = L.x * v.z + v.x, sy = L.y * v.z + v.y; if (sx > 40 && sy > 40 && sx + L.w * v.z < r.width - 40 && sy + L.h * v.z < r.height - 40) return; const tv = { z: v.z, x: r.width / 2 - (L.x + L.w / 2) * v.z, y: r.height / 2 - (L.y + L.h / 2) * v.z }; animate ? ED.animateTo(tv, 260) : (Object.assign(v, tv), applyView()); };

/* ---------- rysowanie ---------- */
MM.render = () => {
  const sh = MM.sheet(); LAY = MM.layout(sh); ED.lay = LAY;
  const idx = LAY.by; for (const id of [...ED.sel]) if (!idx.has(id)) ED.sel.delete(id);
  if (ED.focus && !idx.has(ED.focus)) ED.focus = [...ED.sel][0] || null;
  if (ED.selLink && !sh.links.some(l => l.id === ED.selLink)) ED.selLink = null;
  const th = LAY.th; $('#stage').style.background = th.bg; $('#stage').classList.toggle('mmdark', !!th.dark);
  $('#world').innerHTML = MM.drawMap(sh, LAY, { sel: ED.sel, selLink: ED.selLink, hits: ED.hits, focus: ED.presentFocus });
  applyView(); MM.ui && MM.ui.afterRender();
};
ED.sel1 = () => (ED.focus && ED.sel.has(ED.focus) ? MM.get(ED.focus) : ED.sel.size ? MM.get([...ED.sel][0]) : null);
ED.selNodes = () => [...ED.sel].map(id => MM.get(id)).filter(Boolean);
ED.select = (id, add) => { if (!add) ED.sel.clear(); ED.selLink = null; if (id) { if (add && ED.sel.has(id) && ED.sel.size > 1) ED.sel.delete(id); else ED.sel.add(id); ED.focus = id; } else ED.focus = null; MM.render(); if (id) ED.center(id); };
ED.selectLink = id => { ED.sel.clear(); ED.focus = null; ED.selLink = id; MM.render(); };

/* ---------- operacje ---------- */
const reveal = id => { for (const n of MM.pathTo(id).slice(0, -1)) n.fold = false; };
ED.reveal = reveal;
ED.addChild = (edit = true) => { const p = ED.sel1() || MM.sheet().root; let n; MM.change(() => { n = MM.addChild(p, ''); }); ED.sel.clear(); ED.sel.add(n.id); ED.focus = n.id; MM.render(); ED.center(n.id); if (edit) ED.edit(n.id, '', true); return n; };
ED.addSibling = (before, edit = true) => {
  const cur = ED.sel1(); if (!cur) return ED.addChild(edit); const p = MM.parentOf(cur.id); if (!p) return ED.addChild(edit);
  let n; MM.change(() => { const i = p.ch.indexOf(cur); n = MM.addChild(p, '', before ? i : i + 1); if (p === MM.sheet().root && cur.side) n.side = cur.side; });
  ED.sel.clear(); ED.sel.add(n.id); ED.focus = n.id; MM.render(); ED.center(n.id); if (edit) ED.edit(n.id, '', true); return n;
};
ED.addParent = () => { const cur = ED.sel1(); if (!cur) return; const p = MM.parentOf(cur.id); if (!p) return; let n; MM.change(() => { const i = p.ch.indexOf(cur); n = MM.topic(''); n.ch = [cur]; if (cur.side) { n.side = cur.side; delete cur.side; } p.ch.splice(i, 1, n); }); ED.select(n.id); ED.edit(n.id, '', true); };
ED.remove = () => {
  if (ED.selLink) { const id = ED.selLink; MM.change(() => { const sh = MM.sheet(); sh.links = sh.links.filter(l => l.id !== id); }); ED.selLink = null; MM.render(); return; }
  const ns = ED.selNodes().filter(n => n !== MM.sheet().root); if (!ns.length) return;
  const n0 = ns[0]; const p = MM.parentOf(n0.id); const i = p ? p.ch.indexOf(n0) : 0;
  MM.change(() => MM.remove(ns.map(n => n.id)));
  const next = p && (p.ch[i] || p.ch[i - 1] || p); ED.sel.clear(); if (next) { ED.sel.add(next.id); ED.focus = next.id; } MM.render();
};
ED.toggleFold = (id) => { const n = id ? MM.get(id) : ED.sel1(); if (!n || !n.ch.length) return; MM.change(() => { n.fold = !n.fold; }); };
ED.foldAll = lvl => MM.change(() => MM.setFoldLevel(MM.sheet(), lvl));
ED.moveSibling = dir => { const n = ED.sel1(); if (!n) return; const p = MM.parentOf(n.id); if (!p) return; const i = p.ch.indexOf(n), j = i + dir; if (j < 0 || j >= p.ch.length) return; MM.change(() => { p.ch.splice(i, 1); p.ch.splice(j, 0, n); }); };
ED.duplicate = () => { const ns = ED.selNodes().filter(n => n !== MM.sheet().root); if (!ns.length) return; const out = []; MM.change(() => { for (const n of ns) { const p = MM.parentOf(n.id); const c = MM.reId(MM.deep(n)); p.ch.splice(p.ch.indexOf(n) + 1, 0, c); out.push(c); } }); ED.sel.clear(); out.forEach(c => ED.sel.add(c.id)); ED.focus = out[0].id; MM.render(); };
ED.setProp = (k, v, ns) => { ns = ns || ED.selNodes(); if (!ns.length) return; MM.change(() => ns.forEach(n => { if (v == null || v === '') delete n[k]; else n[k] = v; }), { merge: k + [...ED.sel].join() }); };
ED.toggleIcon = ic => { const ns = ED.selNodes(); if (!ns.length) return; const has = ns.every(n => (n.icons || []).includes(ic)); MM.change(() => ns.forEach(n => { n.icons = (n.icons || []).filter(x => x !== ic && !(MM.PRIO.includes(ic) && MM.PRIO.includes(x))); if (!has) { if (MM.PRIO.includes(ic)) n.icons.unshift(ic); else n.icons.push(ic); } })); };
ED.branchSheet = () => { const n = ED.sel1(); if (!n || n === MM.sheet().root) return; const s = MM.newSheet(n.text.slice(0, 40), MM.reId(MM.deep(n))); s.theme = MM.sheet().theme; s.layout = MM.sheet().layout; delete s.root.side; MM.change(() => { MM.P.sheets.push(s); MM.P.cur = MM.P.sheets.length - 1; }); MM.ui.renderAll(); setTimeout(() => ED.fit(), 20); };

/* ---------- połączenia ---------- */
ED.startLink = () => { const n = ED.sel1(); if (!n) { MM.ui.toast('ℹ️ ' + t('Najpierw zaznacz temat, od którego ma wyjść połączenie.', 'Select a topic first.')); return; } ED.linkFrom = n.id; MM.ui.banner('🔗 ' + t('Kliknij temat, z którym chcesz połączyć… (Esc – anuluj)', 'Click the topic to connect to… (Esc – cancel)')); $('#stage').classList.add('linking'); };
ED.endLink = id => { const a = ED.linkFrom; ED.linkFrom = null; MM.ui.banner(''); $('#stage').classList.remove('linking'); if (!id || id === a) return; let l; MM.change(() => { l = { id: MM.uid('l'), a, b: id, text: '' }; MM.sheet().links.push(l); }); ED.selectLink(l.id); MM.ui.showTab('topic'); };

/* ---------- edycja tekstu w miejscu ---------- */
function placeEditor() {
  const e = ED.editing; if (!e) return; const L = LAY && LAY.by.get(e.id); const ta = $("#ted"); if (!L) return;
  const v = view(); const r = stageRect(); const sr = $('#stage').getBoundingClientRect();
  const x = L.x * v.z + v.x, y = L.y * v.z + v.y; const fs = L.fs * v.z;
  ta.style.font = `${L.bold ? 700 : 400} ${fs}px ${LAY.th.font || MM.FONT}`; ta.style.lineHeight = (L.lh * v.z) + 'px';
  const w = Math.max(L.w * v.z, 120), lines = Math.max(1, ta.value.split('\n').length);
  ta.style.left = Math.max(4, Math.min(x - 2, r.width - w - 10)) + 'px'; ta.style.top = (y - 2) + 'px'; ta.style.width = (w + 4) + 'px';
  ta.style.height = Math.max(L.h * v.z, lines * L.lh * v.z + 10) + 4 + 'px'; void sr;
}
ED.edit = (id, initial, isNew) => {
  if (ED.editing) ED.commitEdit();
  const n = MM.get(id); if (!n) return; reveal(id);
  ED.editing = { id, isNew, orig: n.text };
  const ta = $('#ted'); ta.value = initial != null ? initial : n.text; ta.style.display = 'block'; placeEditor(); ta.focus();
  if (initial == null) ta.select(); else ta.setSelectionRange(ta.value.length, ta.value.length);
};
ED.commitEdit = (cancel) => {
  const e = ED.editing; if (!e) return; ED.editing = null; const ta = $('#ted'); ta.style.display = 'none';
  const n = MM.get(e.id); if (!n) return;
  let v = ta.value.replace(/\s+$/, ''); if (cancel) v = e.orig;
  if (e.isNew && !v.trim() && cancel) { MM.remove([e.id]); MM.hist.undo.pop(); MM.dirty(); MM.render(); return; }
  if (!v.trim()) v = e.isNew ? t('Nowy temat', 'New topic') : e.orig || t('Temat', 'Topic');
  if (v !== n.text) { if (e.isNew) { n.text = v; MM.dirty(); MM.render(); } else MM.change(() => { n.text = v; }); } else MM.render();
  if (n === MM.sheet().root && MM.P.sheets.length === 1 && (!MM.P.title || MM.P.title === e.orig)) { MM.P.title = n.text.split('\n')[0]; MM.dirty(); MM.ui.renderTop(); }
  $('#stage').focus();
};
function tedKeys(ev) {
  if (ev.key === 'Escape') { ev.preventDefault(); ED.commitEdit(true); return; }
  if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); ED.commitEdit(); return; }
  if (ev.key === 'Tab') { ev.preventDefault(); ED.commitEdit(); ED.addChild(); return; }
  setTimeout(placeEditor, 0);
}

/* ---------- nawigacja strzałkami ---------- */
function nav(dir) {
  if (!LAY) return; const cur = ED.sel1(); if (!cur) { ED.select(MM.sheet().root.id); return; }
  const A = LAY.by.get(cur.id); const ax = A.x + A.w / 2, ay = A.y + A.h / 2;
  // ruch „logiczny” w prawo/lewo wg strony
  let best = null, bs = Infinity;
  for (const L of LAY.list) {
    if (L === A) continue; const dx = L.x + L.w / 2 - ax, dy = L.y + L.h / 2 - ay;
    let main, side;
    if (dir === 'R') { main = dx; side = dy; } else if (dir === 'L') { main = -dx; side = dy; } else if (dir === 'D') { main = dy; side = dx; } else { main = -dy; side = dx; }
    if (main <= 4) continue;
    const s = main + Math.abs(side) * 2.2 + (L.p === A || A.p === L ? -30 : 0);
    if (s < bs) { bs = s; best = L; }
  }
  if (best) ED.select(best.n.id);
}

/* ---------- schowek ---------- */
ED.copy = (cut) => {
  const ns = ED.selNodes(); if (!ns.length) return; const sh = MM.sheet();
  const top = ns.filter(n => !ns.some(m => m !== n && MM.isAncestor(m, n)));
  MM.clip = top.map(n => MM.deep(n));
  ED.clipText = top.map(n => MM.toOutline(n)).join('\n');
  try { navigator.clipboard.writeText(ED.clipText).catch(() => { }); } catch (e) { }
  if (cut) { const del = top.filter(n => n !== sh.root); if (del.length) { MM.change(() => MM.remove(del.map(n => n.id))); } }
  MM.ui.toast((cut ? '✂️ ' : '📋 ') + t('Skopiowano tematów', 'Topics copied') + ': ' + top.reduce((a, n) => a + MM.count(n), 0));
};
ED.pasteNodes = (nodes) => {
  const p = ED.sel1() || MM.sheet().root; if (!nodes || !nodes.length) return;
  const added = nodes.map(n => MM.reId(MM.clean.topic(n)));
  MM.change(() => { added.forEach(n => { delete n.side; p.ch.push(n); }); p.fold = false; });
  ED.sel.clear(); added.forEach(n => ED.sel.add(n.id)); ED.focus = added[0].id; MM.render(); ED.center(added[0].id);
};
ED.paste = (text) => {
  if (text && text.trim() && text !== ED.clipText) {
    const r = MM.io.parseText(text); if (r) { ED.pasteNodes(r.root.text === '' || r.multi ? r.root.ch : [r.root]); return; }
  }
  if (MM.clip) ED.pasteNodes(MM.clip);
};

/* ---------- mysz i dotyk ---------- */
let D = null; const ptrs = new Map();
function hitNode(w, exclude) {
  let best = null;
  for (const L of LAY.list) { if (exclude && exclude.has(L.n.id)) continue; if (w.x >= L.x - 6 && w.x <= L.x + L.w + 6 && w.y >= L.y - 8 && w.y <= L.y + L.h + 8) { if (!best || L.d > best.d) best = L; } }
  return best;
}
function dropInfo(w, dragIds) {
  const L = hitNode(w, dragIds); const sh = MM.sheet();
  if (L) {
    if (L.d > 0) { const horiz = L.side === 'D' && L.d === 1; const k = horiz ? (w.x - L.x) / L.w : (w.y - L.y) / L.h; if (k < 0.28) return { L, mode: 'before' }; if (k > 0.72 && (!L.n.ch.length || L.n.fold)) return { L, mode: 'after' }; }
    return { L, mode: 'child' };
  }
  // poza tematami: zmiana strony głównej gałęzi w układzie mapy
  const dn = MM.get([...dragIds][0]); const p = dn && MM.parentOf(dn.id);
  if (p === sh.root && sh.layout === 'map') return { mode: 'side', side: w.x < 0 ? 'L' : 'R', y: w.y };
  return null;
}
function drawDrop(di, ghost) {
  const o = $('#over'); const v = view(); let s = '';
  if (ghost) s += `<g transform="translate(${ghost.x},${ghost.y})" opacity="0.55">${ghost.svg}</g>`;
  if (di && di.L) { const L = di.L; if (di.mode === 'child') s += `<rect class="ov-tgt" x="${L.x - 5}" y="${L.y - 5}" width="${L.w + 10}" height="${L.h + 10}" rx="10"/>`; else { const horiz = L.side === 'D' && L.d === 1; s += horiz ? `<path class="ov-ins" d="M${di.mode === 'before' ? L.x - 8 : L.x + L.w + 8} ${L.y - 6}v${L.h + 12}"/>` : `<path class="ov-ins" d="M${L.x - 6} ${di.mode === 'before' ? L.y - 5 : L.y + L.h + 5}h${L.w + 12}"/>`; } }
  if (di && di.mode === 'side') s += `<text class="ov-side" x="${di.side === 'L' ? -40 : 40}" y="${di.y}" text-anchor="middle">${di.side === 'L' ? '⬅' : '➡'}</text>`;
  o.setAttribute('transform', `translate(${v.x},${v.y}) scale(${v.z})`); o.innerHTML = s;
}
function onDown(ev) {
  if (ev.button === 2 || MM.ui.presenting) return;
  $('#stage').focus({ preventScroll: true }); ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; D = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), z0: view().z }; return; }
  if (ED.editing) ED.commitEdit();
  const tg = ev.target; const w = ED.toWorld(ev.clientX, ev.clientY);
  const fold = tg.closest('[data-fold]'); if (fold) { ED.toggleFold(fold.dataset.fold); return; }
  const lk = tg.closest('[data-href]'); if (lk && (ev.ctrlKey || ev.metaKey || ev.detail === 1)) { D = { kind: 'href', href: lk.dataset.href, sx: ev.clientX, sy: ev.clientY }; }
  const g = tg.closest('.mm-t'); const lnk = tg.closest('[data-link]');
  if (ED.linkFrom) { ED.endLink(g ? g.dataset.id : null); return; }
  if (g) {
    const id = g.dataset.id; if (ev.shiftKey || ev.ctrlKey || ev.metaKey) { ED.select(id, true); return; }
    if (!ED.sel.has(id) || ED.sel.size > 1 && !ED.sel.has(id)) ED.select(id); else { ED.focus = id; }
    if (!D) D = { kind: 'node', id, sx: ev.clientX, sy: ev.clientY, w0: w, started: false };
    $('#cv').setPointerCapture(ev.pointerId); return;
  }
  if (lnk) { ED.selectLink(lnk.dataset.link); MM.ui.showTab('topic'); return; }
  D = { kind: 'pan', sx: ev.clientX, sy: ev.clientY, vx: view().x, vy: view().y, moved: false };
  $('#cv').setPointerCapture(ev.pointerId); $('#stage').classList.add('panning');
}
function onMove(ev) {
  if (ptrs.has(ev.pointerId)) ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (!D) { hover(ev); return; }
  if (D.kind === 'pinch' && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); ED.zoomAt(D.z0 * d / D.d0, (a.x + b.x) / 2, (a.y + b.y) / 2); return; }
  if (D.kind === 'pan') { const dx = ev.clientX - D.sx, dy = ev.clientY - D.sy; if (Math.abs(dx) + Math.abs(dy) > 3) D.moved = true; const v = view(); v.x = D.vx + dx; v.y = D.vy + dy; applyView(); return; }
  if (D.kind === 'node') {
    const dist = Math.hypot(ev.clientX - D.sx, ev.clientY - D.sy);
    if (!D.started && dist > 6 && D.id !== MM.sheet().root.id) {
      D.started = true; const ids = new Set(); const n = MM.get(D.id); MM.walk(n, x => { ids.add(x.id); }); D.ids = ids;
      const L = LAY.by.get(D.id); const cl = $(`#world .mm-t[data-id="${CSS.escape(D.id)}"]`); D.ghost = { svg: cl ? cl.innerHTML : '', dx: L.x - D.w0.x, dy: L.y - D.w0.y };
      $('#stage').classList.add('dragging');
    }
    if (D.started) { const w = ED.toWorld(ev.clientX, ev.clientY); D.di = dropInfo(w, D.ids); drawDrop(D.di, { x: w.x + D.ghost.dx, y: w.y + D.ghost.dy, svg: D.ghost.svg }); }
  }
}
function onUp(ev) {
  ptrs.delete(ev.pointerId); const d = D; D = null; $('#stage').classList.remove('panning', 'dragging'); $('#over').innerHTML = '';
  if (!d) return;
  if (d.kind === 'pan' && !d.moved) { if (ED.sel.size || ED.selLink) { ED.sel.clear(); ED.focus = null; ED.selLink = null; MM.render(); } }
  if (d.kind === 'pan') MM.app.saveView();
  if (d.kind === 'href' && Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < 4) { const u = MM.safeUrl(d.href); if (u) window.open(u, '_blank', 'noopener'); else MM.ui.toast('⛔ ' + t('Ten odnośnik nie jest adresem strony, więc się nie otworzy.', 'This link is not a web address, so it will not open.'), 'err'); return; }
  if (d.kind === 'node' && d.started && d.di) {
    const n = MM.get(d.id); const di = d.di; const sh = MM.sheet();
    MM.change(() => {
      if (di.mode === 'child') MM.move(n, di.L.n, -1);
      else if (di.mode === 'before' || di.mode === 'after') { const p = MM.parentOf(di.L.n.id); if (!p) return; MM.move(n, p, p.ch.indexOf(di.L.n) + (di.mode === 'after' ? 1 : 0)); if (p === sh.root && di.L.n.side) n.side = di.L.n.side; }
      else if (di.mode === 'side') { n.side = di.side; const same = sh.root.ch.filter(c => c !== n && (LAY.by.get(c.id) || {}).side === di.side); const after = same.find(c => { const L = LAY.by.get(c.id); return L && L.y + L.h / 2 > di.y; }); const i = sh.root.ch.indexOf(n); sh.root.ch.splice(i, 1); const j = after ? sh.root.ch.indexOf(after) : sh.root.ch.length; sh.root.ch.splice(j, 0, n); }
    });
  }
}
function hover(ev) {
  const tip = $('#tip'); const g = ev.target.closest && ev.target.closest('[data-note],[data-href]');
  if (!g) { tip.style.display = 'none'; return; }
  const r = stageRect();
  if (g.dataset.note) { const n = MM.get(g.dataset.note); if (!n) return; tip.innerHTML = `<b>📝 ${t('Notatka', 'Note')}</b><div class="tip-note">${esc(n.note)}</div>`; }
  else tip.innerHTML = `<b>🔗</b> ${esc(g.dataset.href)}<div class="kd-tip-s">${t('kliknij, aby otworzyć', 'click to open')}</div>`;
  tip.style.display = 'block'; tip.style.left = Math.min(ev.clientX - r.left + 14, r.width - 300) + 'px'; tip.style.top = (ev.clientY - r.top + 16) + 'px';
}
function onWheel(ev) {
  ev.preventDefault();
  if (ev.ctrlKey || ev.metaKey) { ED.zoomAt(view().z * Math.pow(1.0018, -ev.deltaY), ev.clientX, ev.clientY); return; }
  const v = view(); v.x -= ev.deltaX; v.y -= ev.deltaY; applyView(); clearTimeout(onWheel.t); onWheel.t = setTimeout(() => MM.app.saveView(), 300);
}
function onDbl(ev) {
  const g = ev.target.closest('.mm-t'); if (g) { ED.edit(g.dataset.id); return; }
  const l = ev.target.closest('[data-link]'); if (l) { const L = MM.sheet().links.find(x => x.id === l.dataset.link); if (L) MM.ui.ask(t('Opis połączenia', 'Connection label'), L.text || '', v => MM.change(() => { L.text = v; })); return; }
  if (ev.target.closest('[data-fold]')) return;
  ED.select(MM.sheet().root.id); ED.addChild();
}
function onCtx(ev) {
  ev.preventDefault(); const g = ev.target.closest('.mm-t'); const l = ev.target.closest('[data-link]');
  if (g && !ED.sel.has(g.dataset.id)) ED.select(g.dataset.id); else if (l) ED.selectLink(l.dataset.link);
  MM.ui.contextMenu(ev.clientX, ev.clientY, !!g, !!l);
}

/* ---------- klawiatura ---------- */
function onKey(ev) {
  if (ED.editing || $('.modal-wrap')) return;
  const tg = ev.target; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable)) return;
  if (MM.ui.presenting) { MM.ui.presentKey(ev); return; }
  const k = ev.key, c = ev.ctrlKey || ev.metaKey;
  const go = f => { ev.preventDefault(); f(); };
  if (c) {
    const kk = k.toLowerCase();
    if (kk === 'z' && !ev.shiftKey) return go(MM.ui.undo); if (kk === 'y' || (kk === 'z' && ev.shiftKey)) return go(MM.ui.redo);
    if (kk === 's') return go(() => MM.app.save(ev.shiftKey)); if (kk === 'o') return go(MM.app.open); if (kk === 'e') return go(() => MM.ui.exportDlg()); if (kk === 'p') return go(() => MM.ui.printDlg());
    if (kk === 'c') return go(() => ED.copy()); if (kk === 'x') return go(() => ED.copy(true)); if (kk === 'd') return go(ED.duplicate);
    if (kk === 'a') return go(() => { ED.sel.clear(); LAY.list.forEach(L => ED.sel.add(L.n.id)); MM.render(); });
    if (kk === 'f') return go(() => MM.ui.focusSearch()); if (kk === '0') return go(() => ED.fit(true));
    if (k === '=' || k === '+') return go(() => ED.zoomAt(view().z * 1.2)); if (k === '-') return go(() => ED.zoomAt(view().z / 1.2));
    if (kk === 'k') return go(() => MM.ui.editLink()); if (kk === 'l') return go(ED.startLink);
    if (/^[1-3]$/.test(k)) return go(() => ED.toggleIcon(MM.PRIO[+k - 1]));
    if (kk === 'b') return go(() => ED.setProp('bold', ED.sel1() && !ED.sel1().bold || null)); if (kk === 'i') return go(() => ED.setProp('italic', ED.sel1() && !ED.sel1().italic || null));
    if (k === 'ArrowUp') return go(() => ED.moveSibling(-1)); if (k === 'ArrowDown') return go(() => ED.moveSibling(1));
    return;
  }
  if (ev.altKey && (k === 'ArrowUp' || k === 'ArrowDown')) return go(() => ED.moveSibling(k === 'ArrowUp' ? -1 : 1));
  switch (k) {
    case 'Tab': case 'Insert': return go(() => ED.addChild());
    case 'Enter': return go(() => (ev.shiftKey ? ED.addSibling(true) : ED.sel1() ? ED.addSibling(false) : ED.select(MM.sheet().root.id)));
    case 'Delete': case 'Backspace': return go(ED.remove);
    case 'F2': return go(() => { const n = ED.sel1(); if (n) ED.edit(n.id); });
    case ' ': return go(() => ED.toggleFold());
    case 'ArrowRight': return go(() => nav('R')); case 'ArrowLeft': return go(() => nav('L')); case 'ArrowUp': return go(() => nav('U')); case 'ArrowDown': return go(() => nav('D'));
    case 'Home': return go(() => ED.select(MM.sheet().root.id));
    case 'Escape': if (ED.linkFrom) return go(() => ED.endLink(null)); if (ED.hits.size) return go(() => MM.ui.clearSearch()); return go(() => ED.select(null));
    case 'F1': return go(MM.ui.help);
    case 'F5': return go(() => MM.ui.present());
  }
  if (k.length === 1 && !ev.altKey && ED.sel1() && ED.sel.size === 1) { ev.preventDefault(); ED.edit(ED.sel1().id, k); }
}

ED.init = () => {
  const cv = $('#cv'); cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
  cv.addEventListener('wheel', onWheel, { passive: false }); cv.addEventListener('dblclick', onDbl); cv.addEventListener('contextmenu', onCtx);
  cv.addEventListener('pointerleave', () => { $('#tip').style.display = 'none'; });
  document.addEventListener('keydown', onKey);
  const ta = $('#ted'); ta.addEventListener('keydown', tedKeys); ta.addEventListener('input', placeEditor); ta.addEventListener('blur', () => setTimeout(() => { if (ED.editing && document.activeElement !== ta) ED.commitEdit(); }, 80));
  document.addEventListener('paste', ev => {
    const tg = ev.target; if (ED.editing || tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA') || $('.modal-wrap')) return;
    const txt = ev.clipboardData && ev.clipboardData.getData('text/plain'); ev.preventDefault(); ED.paste(txt || '');
  });
  window.addEventListener('resize', () => applyView());
};
})();
