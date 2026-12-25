/* CappyMindMap · motywy, rozmiary tematów, układy i rysowanie SVG */
'use strict';
(function () {
const { t, esc, measure, wrap, FONT, bboxOf, color, safeId } = MM;

/* ---------- motywy ---------- */
MM.THEMES = {
  kolor: { name: () => t('Kolorowy', 'Colourful'), bg: '#f8fafc', text: '#1e293b', root: ['#4f46e5', '#7c3aed'], rootText: '#ffffff', pal: ['#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899'], l1: 'fill', l2: 'line', link: '#64748b', w0: 10 },
  pastel: { name: () => t('Pastelowy', 'Pastel'), bg: '#fffbf5', text: '#3f3f46', root: ['#fde68a', '#fbcfe8'], rootText: '#3f3f46', pal: ['#fca5a5', '#fdba74', '#fcd34d', '#86efac', '#67e8f9', '#93c5fd', '#c4b5fd', '#f9a8d4'], l1: 'fill', l2: 'line', link: '#a1a1aa', w0: 12 },
  ocean: { name: () => t('Ocean', 'Ocean'), bg: '#f0f9ff', text: '#0c4a6e', root: ['#0369a1', '#0e7490'], rootText: '#ffffff', pal: ['#0284c7', '#0891b2', '#0d9488', '#2563eb', '#4f46e5', '#0ea5e9'], l1: 'soft', l2: 'line', link: '#0369a1', w0: 8 },
  ciemny: { name: () => t('Ciemny neon', 'Dark neon'), bg: '#0f172a', text: '#e2e8f0', root: ['#a855f7', '#ec4899'], rootText: '#ffffff', pal: ['#f472b6', '#fb923c', '#facc15', '#4ade80', '#22d3ee', '#60a5fa', '#a78bfa'], l1: 'fill', l2: 'line', link: '#94a3b8', w0: 9, dark: true },
  szkic: { name: () => t('Szkicownik', 'Sketchbook'), bg: '#fffef6', text: '#1f2937', root: ['#ffffff', '#ffffff'], rootText: '#111827', rootStroke: '#111827', pal: ['#1d4ed8', '#b91c1c', '#047857', '#9a3412', '#6d28d9', '#0f766e'], l1: 'rect', l2: 'line', link: '#6b7280', w0: 4, font: '"Comic Sans MS", "Segoe Print", "Chalkboard SE", "Comic Neue", "Patrick Hand", "Segoe UI", sans-serif' },
  biznes: { name: () => t('Biznesowy', 'Business'), bg: '#ffffff', text: '#1e293b', root: ['#1e293b', '#334155'], rootText: '#ffffff', pal: ['#1e40af', '#0f766e', '#9a3412', '#6b21a8', '#166534', '#be123c'], l1: 'soft', l2: 'line', link: '#64748b', w0: 6 },
  druk: { name: () => t('Druk (oszczędzanie tuszu)', 'Print (ink saver)'), bg: '#ffffff', text: '#000000', root: ['#ffffff', '#ffffff'], rootText: '#000000', rootStroke: '#000000', pal: ['#000000'], l1: 'rect', l2: 'line', link: '#000000', w0: 3, mono: true, hidden: true },
};
MM.th = sh => (Object.prototype.hasOwnProperty.call(MM.THEMES, sh.theme) ? MM.THEMES[sh.theme] : MM.THEMES.kolor);
MM.LAYOUTS = { map: () => t('Mapa (obie strony)', 'Map (both sides)'), right: () => t('Drzewo w prawo', 'Tree to the right'), left: () => t('Drzewo w lewo', 'Tree to the left'), down: () => t('Schemat organizacyjny', 'Org chart'), radial: () => t('Promieniście', 'Radial') };
MM.SHAPES = { auto: () => t('auto', 'auto'), fill: () => t('wypełniony', 'filled'), soft: () => t('jasny', 'light'), rect: () => t('ramka', 'outline'), pill: () => t('owal', 'pill'), line: () => t('podkreślenie', 'underline'), none: () => t('sam tekst', 'text only') };
MM.ICONS = ['1️⃣', '2️⃣', '3️⃣', '✅', '❌', '❓', '❗', '⭐', '💡', '❤️', '🔥', '📌', '📅', '⏰', '👍', '👎', '🚩', '🎯', '📚', '💰', '👤', '🏠', '🔒', '🎉'];
MM.PRIO = ['1️⃣', '2️⃣', '3️⃣'];

function textOn(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '#ffffff'; const v = parseInt(m[1], 16); const l = 0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255); return l > 165 ? '#1e293b' : '#ffffff'; }
function mix(hex, w, k) { const a = parseInt(hex.slice(1), 16), b = parseInt(w.slice(1), 16); const c = (s) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k); return '#' + ((1 << 24) + (c(16) << 16) + (c(8) << 8) + c(0)).toString(16).slice(1); }
MM.textOn = textOn; MM.mix = mix;

/* ---------- rozmiar tematu ---------- */
const FS = [22, 16, 14, 13];
function styleOf(n, depth, th) { if (th.mono && n.shape && n.shape !== 'none' && n.shape !== 'line') return depth === 0 ? 'root' : 'rect'; if (n.shape && n.shape !== 'auto') return n.shape; return depth === 0 ? 'root' : depth === 1 ? th.l1 : th.l2; }
function sizeNode(n, depth, th) {
  const fs = FS[Math.min(depth, 3)]; const bold = depth < 2 || !!n.bold; const style = styleOf(n, depth, th);
  const maxW = depth === 0 ? 260 : 230;
  const lines = wrap(n.text || ' ', maxW, fs, bold, !!n.italic);
  const tw = Math.max(fs * 0.6, ...lines.map(l => measure(l, fs, bold, !!n.italic)));
  const iw = n.icons && n.icons.length ? n.icons.length * (fs * 1.25) + 4 : 0;
  const tk = n.task != null ? fs + 6 : 0;
  const ex = (n.note ? fs * 1.15 : 0) + (n.link ? fs * 1.15 : 0);
  const box = style !== 'line' && style !== 'none';
  const px = depth === 0 ? 24 : box ? (depth === 1 ? 16 : 11) : 4, py = depth === 0 ? 15 : box ? (depth === 1 ? 9 : 6) : 4;
  const lh = Math.round(fs * 1.3);
  return { fs, bold, style, lines, lh, px, py, iw, tk, ex, w: Math.ceil(tw + iw + tk + ex + px * 2 + (ex ? 4 : 0)), h: Math.ceil(lines.length * lh + py * 2 + (style === 'line' ? 2 : 0)) };
}

/* ---------- układ ---------- */
/** wynik: { list: [L], by: Map(id→L), bounds, sheet, th } ; L = { n, d, x, y, w, h, side, col, p (L rodzica), ... } */
MM.layout = (sh, o = {}) => {
  const th = o.th || MM.th(sh); const g = +sh.gap || 1; const by = new Map(); const list = [];
  const mk = (n, d, p, col) => { const s = sizeNode(n, d, th); const L = Object.assign({ n, d, p, col, x: 0, y: 0, kids: [] }, s); by.set(n.id, L); list.push(L); if (p) p.kids.push(L); return L; };
  const rootL = mk(sh.root, 0, null, th.root[0]);
  const pal = th.pal;
  const build = (L) => { if (L.n.fold) return; L.n.ch.forEach((c, i) => { const col = color(c.color) || (L.d === 0 ? (sh.rainbow === false ? pal[0] : pal[i % pal.length]) : L.col); build(mk(c, L.d + 1, L, col)); }); };
  build(rootL);
  const gx = d => (d === 0 ? 64 : 38) * g, gy = d => (d <= 1 ? 16 : 7) * g;
  // drzewo poziome: sub = wysokość poddrzewa
  const meas = L => { L.sub = L.h; if (L.kids.length) { const s = L.kids.reduce((a, k) => a + meas(k), 0) + gy(L.d + 1) * (L.kids.length - 1); L.sub = Math.max(L.h, s); } return L.sub; };
  const placeH = (L, x, top, dir) => {
    L.side = dir > 0 ? 'R' : 'L'; L.x = dir > 0 ? x : x - L.w; L.y = top + L.sub / 2 - L.h / 2;
    if (!L.kids.length) return;
    const tot = L.kids.reduce((a, k) => a + k.sub, 0) + gy(L.d + 1) * (L.kids.length - 1);
    let y = top + L.sub / 2 - tot / 2; const cx = dir > 0 ? L.x + L.w + gx(L.d) : L.x - gx(L.d);
    for (const k of L.kids) { placeH(k, cx, y, dir); y += k.sub + gy(L.d + 1); }
  };
  const lay = sh.layout || 'map';
  if (lay === 'map' || lay === 'right' || lay === 'left') {
    rootL.kids.forEach(meas);
    let R = [], Lf = [];
    if (lay === 'right') R = rootL.kids.slice(); else if (lay === 'left') Lf = rootL.kids.slice();
    else {
      const tot = rootL.kids.reduce((a, k) => a + k.sub, 0); let rs = 0;
      for (const k of rootL.kids) { if (k.n.side === 'L') Lf.push(k); else if (k.n.side === 'R') { R.push(k); rs += k.sub; } }
      for (const k of rootL.kids) { if (k.n.side) continue; if (rs + k.sub / 2 <= tot / 2 || !R.length && !Lf.length) { R.push(k); rs += k.sub; } else Lf.push(k); }
      const order = new Map(rootL.kids.map((k, i) => [k, i])); R.sort((a, b) => order.get(a) - order.get(b)); Lf.sort((a, b) => order.get(a) - order.get(b));
    }
    rootL.x = -rootL.w / 2; rootL.y = -rootL.h / 2; rootL.side = 'C';
    const stack = (arr, dir) => { if (!arr.length) return; const tot = arr.reduce((a, k) => a + k.sub, 0) + gy(1) * (arr.length - 1); let y = -tot / 2; const x = dir > 0 ? rootL.x + rootL.w + gx(0) : rootL.x - gx(0); for (const k of arr) { placeH(k, x, y, dir); y += k.sub + gy(1); } };
    stack(R, 1); stack(Lf, -1);
    if (lay !== 'map') { rootL.side = lay === 'right' ? 'R' : 'L'; }
  } else if (lay === 'down') {
    // poziomy 0–1 rozłożone poziomo, głębsze jako lista pod tematem
    const listMeas = L => { let w = L.w, h = L.h; let y = L.h; for (const k of L.kids) { const [kw, kh] = listMeas(k); w = Math.max(w, 22 * g + kw); y += 8 * g + kh; } L.lw = w; L.lsh = L.kids.length ? y : L.h; return [L.lw, L.lsh]; };
    const listPlace = (L, x, y) => { L.x = x; L.y = y; L.side = 'D'; let yy = y + L.h + 8 * g; for (const k of L.kids) { listPlace(k, x + 22 * g, yy); yy += k.lsh + 8 * g; } };
    const colW = L => { if (L.d >= 1) { listMeas(L); return L.lw; } const s = L.kids.reduce((a, k) => a + colW(k), 0) + 26 * g * Math.max(0, L.kids.length - 1); L.cw = Math.max(L.w, s); return L.cw; };
    colW(rootL);
    rootL.x = -rootL.w / 2; rootL.y = -rootL.h / 2; rootL.side = 'D';
    const tot = rootL.kids.reduce((a, k) => a + k.lw, 0) + 26 * g * Math.max(0, rootL.kids.length - 1); let x = -tot / 2;
    const y1 = rootL.y + rootL.h + 54 * g;
    for (const k of rootL.kids) { listPlace(k, x, y1); x += k.lw + 26 * g; }
  } else if (lay === 'radial') {
    const leaves = L => (L.leaves = L.kids.length ? L.kids.reduce((a, k) => a + leaves(k), 0) : 1);
    leaves(rootL); rootL.x = -rootL.w / 2; rootL.y = -rootL.h / 2; rootL.side = 'C';
    const maxD = Math.max(0, ...list.map(L => L.d)); const R = [0];
    for (let d = 1; d <= maxD; d++) { const at = list.filter(L => L.d === d); const prevW = Math.max(0, ...list.filter(L => L.d === d - 1).map(L => Math.hypot(L.w, L.h) / 2)); const need = at.reduce((a, L) => a + L.h + 14, 0) / (2 * Math.PI) * 1.6; R[d] = Math.max(R[d - 1] + prevW + 70 * g + Math.max(0, ...at.map(L => L.w / 2)), need); }
    const place = (L, a0, a1) => { const a = (a0 + a1) / 2; if (L.d) { const cx = Math.cos(a) * R[L.d], cy = Math.sin(a) * R[L.d]; L.x = cx - L.w / 2; L.y = cy - L.h / 2; L.side = 'A'; L.ang = a; } let s = a0; for (const k of L.kids) { const span = (a1 - a0) * k.leaves / L.leaves; place(k, s, s + span); s += span; } };
    place(rootL, -Math.PI / 2, Math.PI * 1.5);
  }
  const bounds = bboxOf(list);
  return { list, by, bounds, sheet: sh, th, root: rootL };
};

/* ---------- punkty zaczepienia gałęzi ---------- */
function anchors(P, C, sh) {
  const ul = s => s === 'line' || s === 'none';
  if (C.side === 'R' || C.side === 'L') {
    const r = C.side === 'R';
    const p = P.d === 0 ? { x: P.x + P.w / 2, y: P.y + P.h / 2 } : { x: r ? P.x + P.w : P.x, y: ul(P.style) ? P.y + P.h : P.y + P.h / 2 };
    if (P.d === 0 && sh.layout !== 'map') p.x = r ? P.x + P.w - 4 : P.x + 4;
    const c = { x: r ? C.x : C.x + C.w, y: ul(C.style) ? C.y + C.h : C.y + C.h / 2 };
    return [p, c, 'h'];
  }
  if (C.side === 'D') {
    if (C.d === 1) return [{ x: P.x + P.w / 2, y: P.y + P.h / 2 }, { x: C.x + C.w / 2, y: C.y }, 'v'];
    return [{ x: P.x + 10, y: P.y + P.h }, { x: C.x, y: ul(C.style) ? C.y + C.h : C.y + C.h / 2 }, 'e'];
  }
  // promieniście: do bliższego końca podkreślenia albo do krawędzi ramki
  const pc0 = { x: P.x + P.w / 2, y: P.y + P.h / 2 }, cc0 = { x: C.x + C.w / 2, y: C.y + C.h / 2 };
  const edge = (R, to) => { const cx = R.x + R.w / 2, cy = R.y + R.h / 2; const ux = to.x - cx, uy = to.y - cy; const k = 1 / Math.max(Math.abs(ux) / (R.w / 2), Math.abs(uy) / (R.h / 2), 1e-6); return { x: cx + ux * k, y: cy + uy * k }; };
  const cc = ul(C.style) ? { x: cc0.x >= pc0.x ? C.x : C.x + C.w, y: C.y + C.h } : edge(C, pc0);
  const pc = P.d === 0 ? pc0 : ul(P.style) ? { x: cc0.x >= pc0.x ? P.x + P.w : P.x, y: P.y + P.h } : edge(P, cc0);
  return [pc, cc, 'r'];
}
const F = v => Math.round(v * 10) / 10;
function branchPath(p, c, kind, line, w0, w1) {
  if (kind === 'e') { const r = Math.min(8, Math.abs(c.y - p.y)); return { d: `M${F(p.x)} ${F(p.y)}V${F(c.y - r)}Q${F(p.x)} ${F(c.y)} ${F(p.x + r)} ${F(c.y)}H${F(c.x)}`, w: w1 }; }
  if (line === 'straight') return { d: `M${F(p.x)} ${F(p.y)}L${F(c.x)} ${F(c.y)}`, w: (w0 + w1) / 2 };
  if (line === 'elbow') {
    if (kind === 'v') { const my = (p.y + c.y) / 2 + 10; const r = Math.min(10, Math.abs(c.x - p.x) / 2); const s = Math.sign(c.x - p.x); return { d: r < 1 ? `M${F(p.x)} ${F(p.y)}V${F(c.y)}` : `M${F(p.x)} ${F(p.y)}V${F(my - r)}Q${F(p.x)} ${F(my)} ${F(p.x + s * r)} ${F(my)}H${F(c.x - s * r)}Q${F(c.x)} ${F(my)} ${F(c.x)} ${F(my + r)}V${F(c.y)}`, w: (w0 + w1) / 2 }; }
    const mx = (p.x + c.x) / 2; const r = Math.min(10, Math.abs(c.y - p.y) / 2); const s = Math.sign(c.y - p.y); const sx = Math.sign(c.x - p.x) || 1;
    return { d: r < 1 ? `M${F(p.x)} ${F(p.y)}H${F(c.x)}` : `M${F(p.x)} ${F(p.y)}H${F(mx - sx * r)}Q${F(mx)} ${F(p.y)} ${F(mx)} ${F(p.y + s * r)}V${F(c.y - s * r)}Q${F(mx)} ${F(c.y)} ${F(mx + sx * r)} ${F(c.y)}H${F(c.x)}`, w: (w0 + w1) / 2 };
  }
  // krzywa zwężająca się (wypełniony kształt)
  let c1, c2;
  if (kind === 'v') { const my = (p.y + c.y) / 2; c1 = { x: p.x, y: my }; c2 = { x: c.x, y: my }; }
  else if (kind === 'r') { const dx = c.x - p.x, dy = c.y - p.y; c1 = { x: p.x + dx * 0.5, y: p.y + dy * 0.1 }; c2 = { x: p.x + dx * 0.6, y: c.y - dy * 0.05 }; }
  else { const mx = (p.x + c.x) / 2; c1 = { x: mx, y: p.y }; c2 = { x: p.x + (c.x - p.x) * 0.55, y: c.y }; }
  if (Math.abs(w0 - w1) < 0.6) return { d: `M${F(p.x)} ${F(p.y)}C${F(c1.x)} ${F(c1.y)} ${F(c2.x)} ${F(c2.y)} ${F(c.x)} ${F(c.y)}`, w: w1 };
  const nrm = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1; return { x: -dy / l, y: dx / l }; };
  const n0 = nrm(p, c1), n1 = nrm(c2, c); const h0 = w0 / 2, h1 = w1 / 2, hm0 = (w0 * 0.7 + w1 * 0.3) / 2, hm1 = (w0 * 0.3 + w1 * 0.7) / 2;
  const P = (q, n, h) => `${F(q.x + n.x * h)} ${F(q.y + n.y * h)}`;
  return { fill: `M${P(p, n0, h0)}C${P(c1, n0, hm0)} ${P(c2, n1, hm1)} ${P(c, n1, h1)}L${P(c, n1, -h1)}C${P(c2, n1, -hm1)} ${P(c1, n0, -hm0)} ${P(p, n0, -h0)}Z` };
}

/* ---------- rysowanie tematu ---------- */
function pie(cx, cy, r, v, col, bg) {
  if (v >= 100) return `<circle cx="${F(cx)}" cy="${F(cy)}" r="${r}" fill="${col}"/><path d="M${F(cx - r * 0.45)} ${F(cy)}l${F(r * 0.32)} ${F(r * 0.34)}l${F(r * 0.58)} ${F(-r * 0.62)}" fill="none" stroke="${bg}" stroke-width="${F(r * 0.28)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  let s = `<circle cx="${F(cx)}" cy="${F(cy)}" r="${r}" fill="${bg}" stroke="${col}" stroke-width="1.6"/>`;
  if (v > 0) { const a = -Math.PI / 2 + Math.PI * 2 * v / 100; const rr = r - 2.2; const large = v > 50 ? 1 : 0; s += `<path d="M${F(cx)} ${F(cy)}V${F(cy - rr)}A${rr} ${rr} 0 ${large} 1 ${F(cx + Math.cos(a) * rr)} ${F(cy + Math.sin(a) * rr)}Z" fill="${col}"/>`; }
  return s;
}
function drawTopic(L, ctx) {
  const { th, o } = ctx; const n = L.n; const nc = color(n.color); const font = th.font || FONT; const col = L.col; const st = L.style;
  let fill = 'none', stroke = 'none', sw = 0, txt = th.text, rx = 8, under = false;
  const id = `g${L.d}_${safeId(n.id)}`;
  let defs = '';
  if (st === 'root') { if (th.root[0] !== th.root[1]) { defs = `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${nc || th.root[0]}"/><stop offset="1" stop-color="${nc ? mix(nc, '#000000', 0.18) : th.root[1]}"/></linearGradient>`; fill = `url(#${id})`; } else fill = nc || th.root[0]; txt = nc ? textOn(nc) : th.rootText; rx = Math.min(L.h / 2, 26); if (th.rootStroke) { stroke = th.rootStroke; sw = 2.4; } }
  else if (st === 'fill') { fill = col; txt = textOn(col); rx = 9; }
  else if (st === 'soft') { fill = th.dark ? mix(col, '#0f172a', 0.7) : mix(col, '#ffffff', 0.86); stroke = col; sw = 1.6; txt = th.dark ? mix(col, '#ffffff', 0.6) : th.text; rx = 9; }
  else if (st === 'rect') { fill = th.bg; stroke = col; sw = L.d === 1 ? 2 : 1.4; rx = 7; }
  else if (st === 'pill') { fill = th.bg; stroke = col; sw = 1.8; rx = L.h / 2; }
  else if (st === 'line') { under = true; }
  if (th.mono) { if (fill !== 'none') fill = '#ffffff'; if (stroke !== 'none') stroke = '#000000'; txt = '#000000'; if (st === 'root') { stroke = '#000000'; sw = 2.6; } }
  const dim = o.focus && !o.focus.has(n.id);
  let s = `<g class="mm-t${o.sel && o.sel.has(n.id) ? ' sel' : ''}${o.hits && o.hits.has(n.id) ? ' hit' : ''}" data-id="${esc(n.id)}" transform="translate(${F(L.x)},${F(L.y)})"${dim ? ' opacity="0.16"' : ''}>`;
  if (defs) s += `<defs>${defs}</defs>`;
  if (fill !== 'none' || stroke !== 'none') s += `<rect width="${L.w}" height="${L.h}" rx="${F(rx)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${!th.mono && !o.flat && L.d < 2 && st !== 'rect' && st !== 'pill' ? ' filter="url(#mmSh)"' : ''}/>`;
  else s += `<rect width="${L.w}" height="${L.h}" fill="transparent"/>`;
  if (under) s += `<path d="M0 ${L.h - 1}H${L.w}" stroke="${th.mono ? '#000' : col}" stroke-width="${L.d === 1 ? 3 : 2}" stroke-linecap="round"/>`;
  let x = L.px; const midY = L.py + L.lines.length * L.lh / 2;
  for (const ic of n.icons || []) { s += `<text x="${F(x + L.fs * 0.6)}" y="${F(midY + L.fs * 0.36)}" font-size="${F(L.fs * 1.0)}" text-anchor="middle" font-family="'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif">${esc(ic)}</text>`; x += L.fs * 1.25; }
  if (n.icons && n.icons.length) x += 4;
  if (n.icons && n.icons.length) x += 4;
  if (n.task != null) { const r = L.fs / 2; s += `<g class="mm-task">${pie(x + r + 1, midY, r, +n.task || 0, th.mono ? '#000000' : n.task >= 100 ? '#16a34a' : (st === 'fill' ? txt : col), th.mono ? '#ffffff' : st === 'fill' ? col : th.bg)}</g>`; x += L.fs + 6; }
  const tx = x; const deco = n.task >= 100 ? ' text-decoration="line-through" opacity="0.75"' : '';
  s += `<text x="${F(tx)}" y="${F(L.py + L.fs * 0.98)}" font-size="${L.fs}" fill="${txt}"${L.bold ? ' font-weight="700"' : ''}${n.italic ? ' font-style="italic"' : ''}${deco} font-family="${esc(font)}">${L.lines.map((l, i) => `<tspan x="${F(tx)}" dy="${i ? L.lh : 0}">${esc(l) || ' '}</tspan>`).join('')}</text>`;
  x = L.w - L.px - (n.note ? L.fs * 1.15 : 0) - (n.link ? L.fs * 1.15 : 0) + 4;
  if (n.note) { s += `<g class="mm-ind mm-note" data-note="${esc(n.id)}"><text x="${F(x + L.fs * 0.5)}" y="${F(midY + L.fs * 0.35)}" font-size="${F(L.fs * 0.85)}" text-anchor="middle">📝</text></g>`; x += L.fs * 1.15; }
  if (n.link) { s += `<g class="mm-ind mm-link" data-href="${esc(n.link)}"><text x="${F(x + L.fs * 0.5)}" y="${F(midY + L.fs * 0.35)}" font-size="${F(L.fs * 0.85)}" text-anchor="middle">🔗</text></g>`; }
  return s + '</g>';
}
function foldBadge(L, ctx) {
  const n = L.n; if (!n.ch.length || ctx.o.noUi || L.d === 0 && !n.fold) return '';
  const th = ctx.th; let cx, cy;
  const ul = L.style === 'line' || L.style === 'none';
  if (L.side === 'R') { cx = L.x + L.w + 9; cy = ul ? L.y + L.h : L.y + L.h / 2; }
  else if (L.side === 'L') { cx = L.x - 9; cy = ul ? L.y + L.h : L.y + L.h / 2; }
  else if (L.side === 'D') { cx = L.d === 0 ? L.x + L.w / 2 : L.x + 10; cy = L.y + L.h + 9; }
  else { cx = L.x + L.w / 2; cy = L.y + L.h + 9; }
  const col = th.mono ? '#000' : L.col; const bg = th.bg;
  if (n.fold) { const k = MM.count(n) - 1; const txt = String(k); const w = Math.max(18, MM.measure(txt, 10.5, true) + 10); return `<g class="mm-fold on" data-fold="${esc(n.id)}" transform="translate(${F(cx)},${F(cy)})"><rect x="${F(-w / 2)}" y="-9" width="${F(w)}" height="18" rx="9" fill="${bg}" stroke="${col}" stroke-width="1.6"/><text y="4" text-anchor="middle" font-size="10.5" font-weight="700" fill="${th.mono ? '#000' : col}" font-family="${esc(FONT)}">${txt}</text></g>`; }
  return `<g class="mm-fold" data-fold="${esc(n.id)}" transform="translate(${F(cx)},${F(cy)})"><circle r="7.5" fill="${bg}" stroke="${col}" stroke-width="1.5"/><path d="M-3.5 0H3.5" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/></g>`;
}

/* ---------- połączenia między tematami ---------- */
function linkGeom(l, lay) {
  const A = lay.by.get(l.a), B = lay.by.get(l.b); if (!A || !B) return null;
  const ca = { x: A.x + A.w / 2, y: A.y + A.h / 2 }, cb = { x: B.x + B.w / 2, y: B.y + B.h / 2 };
  const dx = cb.x - ca.x, dy = cb.y - ca.y, len = Math.hypot(dx, dy) || 1;
  const ctrl = b => ({ x: (ca.x + cb.x) / 2 - dy / len * b * len, y: (ca.y + cb.y) / 2 + dx / len * b * len });
  let bf = l.bend == null ? null : +l.bend || 0;
  if (bf == null) { // automatyczne wygięcie: strona, po której krzywa przecina mniej tematów
    const cost = b => { const m = ctrl(b); let k = 0; for (let i = 1; i < 16; i++) { const u = i / 16; const x = (1 - u) * (1 - u) * ca.x + 2 * u * (1 - u) * m.x + u * u * cb.x, y = (1 - u) * (1 - u) * ca.y + 2 * u * (1 - u) * m.y + u * u * cb.y; for (const L of lay.list) if (L !== A && L !== B && x > L.x - 6 && x < L.x + L.w + 6 && y > L.y - 6 && y < L.y + L.h + 6) { k += L.d === 0 ? 3 : 1; break; } } return k; };
    let best = 0.28, bc = Infinity; for (const b of [0.28, -0.28, 0.5, -0.5, 0.12, -0.12]) { const c = cost(b); if (c < bc) { bc = c; best = b; } } bf = best;
  }
  const m = ctrl(bf);
  const clip = (R, from) => { const cx = R.x + R.w / 2, cy = R.y + R.h / 2; let ux = from.x - cx, uy = from.y - cy; const k = 1 / Math.max(Math.abs(ux) / (R.w / 2 + 4), Math.abs(uy) / (R.h / 2 + 4), 1e-6); return { x: cx + ux * k, y: cy + uy * k }; };
  const p0 = clip(A, m), p1 = clip(B, m);
  const mid = { x: 0.25 * p0.x + 0.5 * m.x + 0.25 * p1.x, y: 0.25 * p0.y + 0.5 * m.y + 0.25 * p1.y };
  const tx = p1.x - m.x, ty = p1.y - m.y, tl = Math.hypot(tx, ty) || 1;
  return { p0, p1, m, mid, ux: tx / tl, uy: ty / tl, sx: (p0.x - m.x) / (Math.hypot(p0.x - m.x, p0.y - m.y) || 1), sy: (p0.y - m.y) / (Math.hypot(p0.x - m.x, p0.y - m.y) || 1) };
}
MM.linkGeom = linkGeom;
function drawLink(l, lay, ctx) {
  const G = linkGeom(l, lay); if (!G) return '';
  const th = ctx.th; const col = th.mono ? '#000000' : (color(l.color) || th.link);
  const head = (p, ux, uy) => `<path d="M${F(p.x)} ${F(p.y)}L${F(p.x - ux * 11 - uy * 5)} ${F(p.y - uy * 11 + ux * 5)}L${F(p.x - ux * 11 + uy * 5)} ${F(p.y - uy * 11 - ux * 5)}Z" fill="${col}"/>`;
  let s = `<g class="mm-l${ctx.o.selLink === l.id ? ' sel' : ''}" data-link="${esc(l.id)}"${ctx.o.focus ? ' opacity="0.2"' : ''}><path d="M${F(G.p0.x)} ${F(G.p0.y)}Q${F(G.m.x)} ${F(G.m.y)} ${F(G.p1.x)} ${F(G.p1.y)}" fill="none" stroke="transparent" stroke-width="12"/><path d="M${F(G.p0.x)} ${F(G.p0.y)}Q${F(G.m.x)} ${F(G.m.y)} ${F(G.p1.x)} ${F(G.p1.y)}" fill="none" stroke="${col}" stroke-width="1.8"${l.solid ? '' : ' stroke-dasharray="7 5"'} stroke-linecap="round"/>`;
  if (l.arrow !== 'none') s += head(G.p1, G.ux, G.uy);
  if (l.arrow === 'both') s += head(G.p0, G.sx, G.sy);
  if (l.text) { const w = MM.measure(l.text, 12, false, true) + 12; s += `<rect x="${F(G.mid.x - w / 2)}" y="${F(G.mid.y - 10)}" width="${F(w)}" height="20" rx="10" fill="${th.bg}" stroke="${col}" stroke-width="1" stroke-opacity="0.5"/><text x="${F(G.mid.x)}" y="${F(G.mid.y + 4)}" text-anchor="middle" font-size="12" font-style="italic" fill="${th.mono ? '#000' : th.text}" font-family="${esc(th.font || FONT)}">${esc(l.text)}</text>`; }
  return s + '</g>';
}

/* ---------- cała mapa ---------- */
/** o: { sel:Set, selLink, hits:Set, focus:Set, flat, noUi, th } */
MM.drawMap = (sh, lay, o = {}) => {
  const th = lay.th; const ctx = { th, o };
  let br = '', nodes = '', folds = '';
  for (const L of lay.list) {
    if (L.p) {
      const [p, c, kind] = anchors(L.p, L, sh);
      const w0 = L.p.d === 0 ? th.w0 * (sh.layout === 'radial' ? 0.7 : 1) : L.d === 2 ? 3 : 2, w1 = L.d === 1 ? Math.max(2.5, th.w0 * 0.3) : L.d === 2 ? 2 : 1.6;
      const B = branchPath(p, c, kind, sh.line, w0, w1); const col = th.mono ? '#000000' : L.col;
      const dim = o.focus && !o.focus.has(L.n.id) ? ' opacity="0.16"' : '';
      br += B.fill ? `<path d="${B.fill}" fill="${col}"${dim}/>` : `<path d="${B.d}" fill="none" stroke="${col}" stroke-width="${F(B.w)}" stroke-linecap="round"${dim}/>`;
    }
    nodes += drawTopic(L, ctx); folds += foldBadge(L, ctx);
  }
  const links = (sh.links || []).map(l => drawLink(l, lay, ctx)).join('');
  return `<g class="mm-br">${br}</g><g class="mm-nodes">${nodes}</g><g class="mm-folds">${folds}</g><g class="mm-links">${links}</g>`;
};
MM.svgDefs = () => `<defs><filter id="mmSh" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="2.4" flood-color="#0f172a" flood-opacity="0.18"/></filter></defs>`;
/** samodzielny SVG arkusza; o: { bg (''=przezroczyste), title, pad, mono, scale } */
MM.sheetSVG = (sh, o = {}) => {
  const th = o.mono ? MM.THEMES.druk : MM.th(sh); const lay = MM.layout(sh, { th });
  // granice z uwzględnieniem połączeń
  let b = Object.assign({}, lay.bounds);
  for (const l of sh.links || []) { const G = linkGeom(l, lay); if (!G) continue; const xs = [G.p0.x, G.p1.x, G.mid.x - 60, G.mid.x + 60], ys = [G.p0.y, G.p1.y, G.mid.y - 12, G.mid.y + 12]; const x1 = Math.min(b.x, ...xs), y1 = Math.min(b.y, ...ys), x2 = Math.max(b.x + b.w, ...xs), y2 = Math.max(b.y + b.h, ...ys); b = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }; }
  const pad = o.pad == null ? 30 : o.pad; const titleH = o.title ? 44 : 0; const W = Math.ceil(b.w + pad * 2 + 24), H = Math.ceil(b.h + pad * 2 + titleH + 24); const sc = o.scale || 1;
  const bg = o.bg === undefined ? th.bg : o.bg;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * sc}" height="${H * sc}" viewBox="0 0 ${W} ${H}" font-family="${esc(th.font || FONT)}">${MM.svgDefs()}${bg ? `<rect width="${W}" height="${H}" fill="${bg}"/>` : ''}${o.title ? `<text x="${pad}" y="${pad + 16}" font-size="20" font-weight="700" fill="${th.mono ? '#000' : th.text}">${esc(o.title)}</text>` : ''}<g transform="translate(${F(pad + 12 - b.x)},${F(pad + 12 - b.y + titleH)})">${MM.drawMap(sh, lay, { noUi: true, flat: o.mono })}</g></svg>`;
};
})();
