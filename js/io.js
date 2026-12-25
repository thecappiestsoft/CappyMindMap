/* CappyMindMap · eksport i import: obrazy, PDF, Word, PowerPoint, HTML, Markdown, TXT, OPML, FreeMind, XMind, Mermaid, PlantUML */
'use strict';
(function () {
const { t, esc, xesc, color, safeUrl, makeZip, readZip, download, safeName, readFileAs } = MM;
const IO = MM.io = {};
const O = () => MM.office;

/* ---------- pomocnicze ---------- */
const sheetsOf = o => (o.all ? MM.P.sheets : [MM.sheet()]);
const pngOf = async (sh, o = {}) => { const c = await O().svgToCanvas(MM.sheetSVG(sh, { title: o.title ? sh.name : '', mono: o.mono, bg: o.transparent ? '' : undefined }), o.scale || 2); return c; };
IO.canvas = pngOf;
const decodeXml = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&amp;/g, '&');
const parseXml = s => { const d = new DOMParser().parseFromString(s, 'application/xml'); if (d.querySelector('parsererror')) throw new Error(t('Niepoprawny plik XML.', 'Invalid XML file.')); return d; };
const kids = (el, name) => [...el.children].filter(c => c.localName === name);
/** tekst w Markdown: bez znaczników HTML i przypadkowych odnośników; unmd odwraca to przy imporcie */
const md = s => String(s == null ? '' : s).replace(/&(?=lt;)/g, '&amp;').replace(/</g, '&lt;').replace(/\]\(/g, ']\\(');
const unmd = s => s.replace(/&amp;(?=lt;)|&lt;/g, m => (m === '&lt;' ? '<' : '&')).replace(/\]\\\(/g, '](');
const mdUrl = u => u.replace(/[\s<>()]/g, c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'));
const lineOf = s => String(s || '').replace(/\s*\n\s*/g, ' ');

/* ============ Markdown ============ */
IO.toMarkdown = (sheets) => sheets.map(sh => {
  const L = [];
  const pre = n => (n.icons && n.icons.length ? md(n.icons.join('')) + ' ' : '');
  const txt = n => pre(n) + (safeUrl(n.link) ? `[${md(lineOf(n.text))}](${mdUrl(safeUrl(n.link))})` : md(lineOf(n.text)));
  MM.walk(sh.root, (n, p, d) => {
    if (d === 0) L.push(`# ${txt(n)}`, '');
    else if (d === 1) L.push('', `## ${txt(n)}`, '');
    else L.push(`${'  '.repeat(d - 2)}- ${n.task != null ? (n.task >= 100 ? '[x] ' : '[ ] ') : ''}${txt(n)}`);
    if (n.note) { const ind = d >= 2 ? '  '.repeat(d - 1) : ''; L.push(...String(n.note).split('\n').map(x => `${ind}> ${md(x)}`)); if (d < 2) L.push(''); }
  });
  if (sh.links.length) { const idx = MM.index(sh); L.push('', `## ${t('Połączenia', 'Connections')}`, ''); for (const l of sh.links) L.push(`- ${md(lineOf(idx.get(l.a).n.text))} → ${md(lineOf(idx.get(l.b).n.text))}${l.text ? ` (${md(lineOf(l.text))})` : ''}`); }
  return L.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}).join('\n---\n\n');
IO.fromMarkdown = (src) => {
  const lines = src.replace(/\r/g, '').split('\n'); const stack = []; let root = null; let last = null; const tops = [];
  const mk = (raw) => { let s = raw.trim(); const n = MM.topic(''); let m;
    s = s.replace(/^\[( |x|X)\]\s*/, (_, c) => { n.task = c.trim() ? 100 : 0; return ''; });
    while ((m = /^(\p{Extended_Pictographic}\uFE0F?\u20E3?|[0-9]\uFE0F\u20E3)\s*/u.exec(s)) && MM.ICONS.includes(m[1].trim())) { n.icons = (n.icons || []).concat(m[1].trim()); s = s.slice(m[0].length); }
    m = /^\[((?:[^\]]|\](?=\\\())+)\]\(([^)]+)\)$/.exec(s); if (m) { s = m[1]; n.link = m[2]; }
    n.text = unmd(s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1')); return n; };
  let inLinks = false;
  for (const raw of lines) {
    if (/^---+\s*$/.test(raw)) break;
    let m = /^(#{1,6})\s+(.*)$/.exec(raw);
    if (m) { const lvl = m[1].length; if (/^(Połączenia|Connections)$/i.test(m[2].trim())) { inLinks = true; continue; } inLinks = false; const n = mk(m[2]); while (stack.length && stack[stack.length - 1].lvl >= lvl) stack.pop(); const par = stack[stack.length - 1]; if (par) par.n.ch.push(n); else { if (!root) root = n; else tops.push(n); } stack.push({ lvl, n }); last = n; continue; }
    if (inLinks) continue;
    m = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/.exec(raw.replace(/\t/g, '    '));
    if (m) { const lvl = 10 + m[1].length; const n = mk(m[2]); while (stack.length && stack[stack.length - 1].lvl >= lvl) stack.pop(); const par = stack[stack.length - 1]; if (par) par.n.ch.push(n); else if (!root) root = n; else tops.push(n); stack.push({ lvl, n }); last = n; continue; }
    m = /^\s*>\s?(.*)$/.exec(raw); if (m && last) { last.note = (last.note ? last.note + '\n' : '') + unmd(m[1]); continue; }
    if (raw.trim() && last && !/^\s*$/.test(raw)) { last.note = (last.note ? last.note + '\n' : '') + raw.trim(); }
  }
  if (!root) return null; if (tops.length) root = MM.topic(t('Główny temat', 'Central topic'), [root, ...tops]);
  return root;
};

/* ============ TXT (wcięcia tabulatorem) ============ */
IO.toTxt = sheets => sheets.map(sh => MM.toOutline(sh.root, { indent: '\t' })).join('\n\n');

/* ============ OPML ============ */
IO.toOpml = sh => {
  const rec = (n, ind) => { const a = `text="${xesc(lineOf(n.text))}"${n.note ? ` _note="${xesc(n.note)}"` : ''}${safeUrl(n.link) ? ` url="${xesc(safeUrl(n.link))}"` : ''}${n.icons && n.icons.length ? ` _icons="${xesc(n.icons.join(' '))}"` : ''}${n.task != null ? ` _progress="${+n.task || 0}"` : ''}`; return n.ch.length ? `${ind}<outline ${a}>\n${n.ch.map(c => rec(c, ind + '  ')).join('\n')}\n${ind}</outline>` : `${ind}<outline ${a}/>`; };
  return `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n  <head>\n    <title>${xesc(sh.root.text)}</title>\n    <dateCreated>${new Date().toUTCString()}</dateCreated>\n    <ownerName>CappyMindMap</ownerName>\n  </head>\n  <body>\n${rec(sh.root, '    ')}\n  </body>\n</opml>\n`;
};
IO.fromOpml = src => {
  const d = parseXml(src); const body = d.getElementsByTagName('body')[0]; if (!body) return null;
  const rec = el => { const n = MM.topic(el.getAttribute('text') || el.getAttribute('title') || ''); const nt = el.getAttribute('_note'); if (nt) n.note = nt; const u = el.getAttribute('url') || el.getAttribute('htmlUrl') || el.getAttribute('xmlUrl'); if (u) n.link = u; const ic = el.getAttribute('_icons'); if (ic) n.icons = ic.split(' ').filter(Boolean); const pr = el.getAttribute('_progress'); if (pr != null && pr !== '') n.task = +pr; n.ch = kids(el, 'outline').map(rec); return n; };
  const tops = kids(body, 'outline').map(rec); if (!tops.length) return null;
  if (tops.length === 1) return tops[0];
  const title = d.getElementsByTagName('title')[0]; return MM.topic(title ? title.textContent : 'OPML', tops);
};

/* ============ FreeMind / Freeplane (.mm) ============ */
const FM_ICONS = { '1️⃣': 'full-1', '2️⃣': 'full-2', '3️⃣': 'full-3', '✅': 'button_ok', '❌': 'button_cancel', '❓': 'help', '❗': 'messagebox_warning', '⭐': 'bookmark', '💡': 'idea', '❤️': 'love', '📌': 'pencil', '📅': 'calendar', '⏰': 'clock', '👍': 'ksmiletris', '👎': 'smily_bad', '🚩': 'flag', '🎯': 'yes', '🏠': 'gohome', '🔒': 'password', '👤': 'male1', '🎉': 'wizard', '📚': 'list', '💰': 'licq' };
const FM_REV = Object.fromEntries(Object.entries(FM_ICONS).map(([k, v]) => [v, k]));
IO.toFreeMind = sh => {
  const rec = (n, d, ind) => {
    let a = `TEXT="${xesc(n.text)}" ID="ID_${n.id.replace(/[^a-zA-Z0-9_]/g, '')}"`;
    if (d === 1 && sh.layout === 'map') { const L = MM.layout(sh).by.get(n.id); a += ` POSITION="${L && L.side === 'L' ? 'left' : 'right'}"`; } else if (d === 1) a += ` POSITION="${sh.layout === 'left' ? 'left' : 'right'}"`;
    if (n.fold && n.ch.length) a += ' FOLDED="true"'; if (color(n.color)) a += ` COLOR="${color(n.color)}"`; if (safeUrl(n.link)) a += ` LINK="${xesc(safeUrl(n.link))}"`;
    let inner = '';
    for (const ic of n.icons || []) if (FM_ICONS[ic]) inner += `${ind}  <icon BUILTIN="${FM_ICONS[ic]}"/>\n`;
    const other = (n.icons || []).filter(ic => !FM_ICONS[ic]); if (other.length) inner += `${ind}  <attribute NAME="kapi-icons" VALUE="${xesc(other.join(' '))}"/>\n`;
    if (n.task != null) inner += `${ind}  <attribute NAME="kapi-progress" VALUE="${+n.task || 0}"/>\n`;
    if (n.bold || n.italic) inner += `${ind}  <font NAME="SansSerif" SIZE="12"${n.bold ? ' BOLD="true"' : ''}${n.italic ? ' ITALIC="true"' : ''}/>\n`;
    for (const l of sh.links.filter(l => l.a === n.id)) inner += `${ind}  <arrowlink DESTINATION="ID_${l.b.replace(/[^a-zA-Z0-9_]/g, '')}" ENDARROW="Default" STARTARROW="None"${l.text ? ` MIDDLE_LABEL="${xesc(l.text)}"` : ''}/>\n`;
    if (n.note) inner += `${ind}  <richcontent TYPE="NOTE"><html><head></head><body>${String(n.note).split('\n').map(p => `<p>${xesc(p)}</p>`).join('')}</body></html></richcontent>\n`;
    inner += n.ch.map(c => rec(c, d + 1, ind + '  ')).join('');
    return inner ? `${ind}<node ${a}>\n${inner}${ind}</node>\n` : `${ind}<node ${a}/>\n`;
  };
  return `<map version="1.0.1">\n<!-- CappyMindMap – CappySoft.pl -->\n${rec(sh.root, 0, '')}</map>\n`;
};
IO.fromFreeMind = src => {
  const d = parseXml(src); const map = d.documentElement; const top = kids(map, 'node')[0]; if (!top) return null;
  const ids = new Map(); const arrows = [];
  const rec = (el, depth) => {
    let txt = el.getAttribute('TEXT'); if (txt == null) { const rc = kids(el, 'richcontent').find(r => (r.getAttribute('TYPE') || 'NODE') === 'NODE'); txt = rc ? rc.textContent.trim() : ''; }
    const n = MM.topic(txt); const id = el.getAttribute('ID'); if (id) ids.set(id, n.id);
    if (el.getAttribute('FOLDED') === 'true') n.fold = true; const col = el.getAttribute('COLOR'); if (col && /^#[0-9a-f]{6}$/i.test(col)) n.color = col; const lk = el.getAttribute('LINK'); if (lk) n.link = lk;
    const pos = el.getAttribute('POSITION'); if (depth === 1 && pos) n.side = pos === 'left' ? 'L' : 'R';
    for (const c of el.children) {
      if (c.localName === 'icon') { const ic = FM_REV[c.getAttribute('BUILTIN')]; if (ic) (n.icons = n.icons || []).push(ic); }
      if (c.localName === 'attribute') { const nm = c.getAttribute('NAME'), v = c.getAttribute('VALUE') || ''; if (nm === 'kapi-icons') n.icons = (n.icons || []).concat(v.split(' ').filter(Boolean)); if (nm === 'kapi-progress') n.task = +v; }
      if (c.localName === 'font') { if (c.getAttribute('BOLD') === 'true') n.bold = true; if (c.getAttribute('ITALIC') === 'true') n.italic = true; }
      if (c.localName === 'richcontent' && (c.getAttribute('TYPE') === 'NOTE' || c.getAttribute('TYPE') === 'DETAILS')) { const ps = [...c.getElementsByTagName('p')]; n.note = (ps.length ? ps.map(p => p.textContent.trim()).join('\n') : c.textContent.trim()); }
      if (c.localName === 'arrowlink') arrows.push({ a: n.id, dest: c.getAttribute('DESTINATION'), text: c.getAttribute('MIDDLE_LABEL') || '' });
      if (c.localName === 'node') n.ch.push(rec(c, depth + 1));
    }
    return n;
  };
  const root = rec(top, 0);
  root._links = arrows.filter(a => ids.has(a.dest)).map(a => ({ id: MM.uid('l'), a: a.a, b: ids.get(a.dest), text: a.text }));
  return root;
};

/* ============ XMind (.xmind: content.json + content.xml) ============ */
const XM = { '1️⃣': 'priority-1', '2️⃣': 'priority-2', '3️⃣': 'priority-3', '✅': 'task-done', '❓': 'symbol-question', '❗': 'symbol-exclam', '⭐': 'star-red', '🚩': 'flag-red', '👤': 'people-red', '👍': 'smiley-laugh', '👎': 'smiley-cry' };
const XM_REV = Object.fromEntries(Object.entries(XM).map(([k, v]) => [v, k]));
const XM_TASK = [[0, 'task-start'], [25, 'task-quarter'], [50, 'task-half'], [75, 'task-3quar'], [100, 'task-done']];
const STRUCT = { map: 'org.xmind.ui.map.unbalanced', right: 'org.xmind.ui.logic.right', left: 'org.xmind.ui.logic.left', down: 'org.xmind.ui.org-chart.down', radial: 'org.xmind.ui.map.clockwise' };
IO.toXmind = async (sheets) => {
  const jsonTopic = (n, sh, d) => {
    const o = { id: n.id, class: 'topic', title: n.text };
    const marks = (n.icons || []).filter(i => XM[i]).map(i => ({ markerId: XM[i] }));
    if (n.task != null) { const m = XM_TASK.reduce((a, b) => (Math.abs(b[0] - n.task) < Math.abs(a[0] - n.task) ? b : a)); if (!marks.some(x => x.markerId === m[1])) marks.push({ markerId: m[1] }); }
    if (marks.length) o.markers = marks;
    const lbl = (n.icons || []).filter(i => !XM[i]); if (lbl.length) o.labels = lbl;
    if (n.note) o.notes = { plain: { content: n.note } }; if (safeUrl(n.link)) o.href = safeUrl(n.link); if (n.fold && n.ch.length) o.branch = 'folded';
    if (d === 0) o.structureClass = STRUCT[sh.layout] || STRUCT.map;
    if (n.color || n.bold || n.italic) o.style = { id: MM.uid('st'), properties: Object.assign({}, n.color ? { 'svg:fill': n.color } : {}, n.bold ? { 'fo:font-weight': 'bold' } : {}, n.italic ? { 'fo:font-style': 'italic' } : {}) };
    const ch = n.ch;
    if (ch.length) o.children = { attached: ch.map(c => jsonTopic(c, sh, d + 1)) };
    return o;
  };
  const content = sheets.map(sh => ({ id: sh.id, class: 'sheet', title: sh.name, rootTopic: jsonTopic(sh.root, sh, 0), relationships: sh.links.map(l => ({ id: l.id, class: 'relationship', end1Id: l.a, end2Id: l.b, title: l.text || '' })), topicPositioning: 'fixed' }));
  const xmlTopic = (n, d) => `<topic id="${xesc(n.id)}"${n.fold && n.ch.length ? ' branch="folded"' : ''}${safeUrl(n.link) ? ` xlink:href="${xesc(safeUrl(n.link))}"` : ''}><title>${xesc(n.text)}</title>${(n.icons || []).filter(i => XM[i]).length ? `<marker-refs>${(n.icons || []).filter(i => XM[i]).map(i => `<marker-ref marker-id="${XM[i]}"/>`).join('')}</marker-refs>` : ''}${n.note ? `<notes><plain>${xesc(n.note)}</plain></notes>` : ''}${n.ch.length ? `<children><topics type="attached">${n.ch.map(c => xmlTopic(c, d + 1)).join('')}</topics></children>` : ''}</topic>`;
  const xml = `<?xml version="1.0" encoding="UTF-8" standalone="no"?><xmap-content xmlns="urn:xmind:xmap:xmlns:content:2.0" xmlns:fo="http://www.w3.org/1999/XSL/Format" xmlns:svg="http://www.w3.org/2000/svg" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:xlink="http://www.w3.org/1999/xlink" version="2.0">${sheets.map(sh => `<sheet id="${xesc(sh.id)}">${xmlTopic(sh.root, 0)}<title>${xesc(sh.name)}</title>${sh.links.length ? `<relationships>${sh.links.map(l => `<relationship id="${xesc(l.id)}" end1="${xesc(l.a)}" end2="${xesc(l.b)}">${l.text ? `<title>${xesc(l.text)}</title>` : ''}</relationship>`).join('')}</relationships>` : ''}</sheet>`).join('')}</xmap-content>`;
  const manifest = { 'file-entries': { 'content.json': {}, 'metadata.json': {}, 'content.xml': {} } };
  const meta = { creator: { name: 'CappyMindMap', version: '1.0' }, dataStructureVersion: '2', layoutEngineVersion: '3' };
  const thumb = await O().pngBytes(await pngOf(sheets[0], { scale: 1 }));
  return makeZip([
    { name: 'content.json', data: JSON.stringify(content) }, { name: 'metadata.json', data: JSON.stringify(meta) }, { name: 'manifest.json', data: JSON.stringify(manifest) },
    { name: 'content.xml', data: xml }, { name: 'META-INF/manifest.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="no"?><manifest xmlns="urn:xmind:xmap:xmlns:manifest:1.0"><file-entry full-path="content.xml" media-type="text/xml"/><file-entry full-path="META-INF/" media-type=""/><file-entry full-path="META-INF/manifest.xml" media-type="text/xml"/><file-entry full-path="Thumbnails/thumbnail.png" media-type="image/png"/></manifest>` },
    { name: 'Thumbnails/thumbnail.png', data: thumb },
  ], 'application/vnd.xmind.workbook');
};
IO.fromXmind = async buf => {
  const z = await readZip(buf); const dec = u => new TextDecoder().decode(u);
  const sheets = [];
  if (z['content.json']) {
    const J = JSON.parse(dec(z['content.json']));
    for (const s of J) {
      const rec = (o) => { const n = MM.topic(o.title || ''); n.id = String(o.id || n.id);
        for (const m of o.markers || []) { const id = m.markerId; if (XM_REV[id] && id !== 'task-done') (n.icons = n.icons || []).push(XM_REV[id]); const tk = XM_TASK.find(x => x[1] === id); if (tk) n.task = tk[0]; }
        for (const l of o.labels || []) if (MM.ICONS.includes(l)) (n.icons = n.icons || []).push(l);
        if (o.notes && o.notes.plain) n.note = o.notes.plain.content; if (o.href) n.link = o.href; if (o.branch === 'folded') n.fold = true;
        const pr = o.style && o.style.properties; if (pr) { if (/^#[0-9a-f]{6}$/i.test(pr['svg:fill'] || '')) n.color = pr['svg:fill']; if (pr['fo:font-weight'] === 'bold') n.bold = true; if (pr['fo:font-style'] === 'italic') n.italic = true; }
        n.ch = ((o.children && o.children.attached) || []).map(rec); return n; };
      const root = rec(s.rootTopic || {}); const sh = MM.newSheet(s.title || root.text, root);
      const sc = (s.rootTopic || {}).structureClass || ''; sh.layout = Object.keys(STRUCT).find(k => STRUCT[k] === sc) || (/logic\.right/.test(sc) ? 'right' : /org-chart|tree/.test(sc) ? 'down' : 'map');
      sh.links = (s.relationships || []).map(r => ({ id: String(r.id || MM.uid('l')), a: r.end1Id, b: r.end2Id, text: r.title || '' }));
      sheets.push(sh);
    }
  } else if (z['content.xml']) {
    const d = parseXml(dec(z['content.xml']));
    for (const s of [...d.getElementsByTagName('sheet')]) {
      const rec = el => { const ti = kids(el, 'title')[0]; const n = MM.topic(ti ? ti.textContent : ''); n.id = el.getAttribute('id') || n.id; if (el.getAttribute('branch') === 'folded') n.fold = true; const h = el.getAttribute('xlink:href'); if (h) n.link = h;
        const mr = kids(el, 'marker-refs')[0]; if (mr) for (const m of kids(mr, 'marker-ref')) { const id = m.getAttribute('marker-id'); if (XM_REV[id]) (n.icons = n.icons || []).push(XM_REV[id]); const tk = XM_TASK.find(x => x[1] === id); if (tk) n.task = tk[0]; }
        const no = kids(el, 'notes')[0]; if (no) { const pl = kids(no, 'plain')[0]; if (pl) n.note = pl.textContent; }
        const chs = kids(el, 'children')[0]; if (chs) for (const tp of kids(chs, 'topics')) if ((tp.getAttribute('type') || 'attached') === 'attached') n.ch.push(...kids(tp, 'topic').map(rec)); return n; };
      const tp = kids(s, 'topic')[0]; if (!tp) continue; const root = rec(tp); const ti = kids(s, 'title')[0]; const sh = MM.newSheet(ti ? ti.textContent : root.text, root);
      const rels = kids(s, 'relationships')[0]; if (rels) sh.links = kids(rels, 'relationship').map(r => ({ id: r.getAttribute('id') || MM.uid('l'), a: r.getAttribute('end1'), b: r.getAttribute('end2'), text: (kids(r, 'title')[0] || {}).textContent || '' }));
      sheets.push(sh);
    }
  }
  if (!sheets.length) throw new Error(t('Nie znaleziono mapy w pliku XMind.', 'No map found in the XMind file.'));
  return sheets;
};

/* ============ Mermaid mindmap ============ */
IO.toMermaid = sh => {
  const L = ['mindmap']; let k = 0;
  const safe = s => lineOf(s).replace(/"/g, "'").replace(/</g, '#lt;').replace(/%%/g, '#37;#37;');
  MM.walk(sh.root, (n, p, d) => {
    const ind = '  '.repeat(d + 1); const txt = (n.icons && n.icons.length ? safe(n.icons.join('')) + ' ' : '') + safe(n.text);
    const special = /[()[\]{}]/.test(txt);
    if (d === 0) L.push(`${ind}root((${special ? `"${txt}"` : txt}))`);
    else if (d === 1) L.push(`${ind}n${++k}(${special ? `"${txt}"` : txt})`);
    else L.push(special ? `${ind}n${++k}["${txt}"]` : `${ind}${txt}`);
  });
  return L.join('\n') + '\n';
};
IO.fromMermaid = src => {
  const lines = src.replace(/\r/g, '').split('\n'); let i = lines.findIndex(l => /^\s*mindmap\s*$/.test(l)); if (i < 0) return null;
  const items = [];
  for (const raw of lines.slice(i + 1)) {
    if (!raw.trim() || /^\s*(%%|::icon|:::)/.test(raw)) continue;
    const ind = raw.match(/^\s*/)[0].replace(/\t/g, '    ').length; let s = raw.trim().replace(/:::.*$/, '').trim();
    const m = /^([\w-]*)\s*(\(\(|\)\)|\(|\)|\[|\{\{)(.*?)(\)\)|\(\(|\)|\(|\]|\}\})$/.exec(s); if (m && (m[1] || m[2])) s = m[3];
    s = s.replace(/^"(.*)"$/, '$1').replace(/^`(.*)`$/, '$1').replace(/<br\s*\/?>/g, '\n').replace(/#lt;/g, '<').replace(/#37;/g, '%');
    items.push({ ind, s });
  }
  if (!items.length) return null;
  const n0 = MM.topic(items[0].s); const stack = [{ ind: items[0].ind, n: n0 }];
  for (const it of items.slice(1)) { while (stack.length > 1 && stack[stack.length - 1].ind >= it.ind) stack.pop(); const n = MM.topic(it.s); stack[stack.length - 1].n.ch.push(n); stack.push({ ind: it.ind, n }); }
  MM.walk(n0, n => { let m; while ((m = /^(\p{Extended_Pictographic}\uFE0F?|[0-9]\uFE0F\u20E3)\s*/u.exec(n.text)) && MM.ICONS.includes(m[1])) { (n.icons = n.icons || []).push(m[1]); n.text = n.text.slice(m[0].length); } });
  return n0;
};

/* ============ PlantUML mindmap ============ */
IO.toPlantUml = sh => {
  const lay = MM.layout(sh); const L = ['@startmindmap', `title ${lineOf(sh.name)}`];
  MM.walk(sh.root, (n, p, d) => { let side = '+'; let x = n; let L1 = lay.by.get(n.id); if (d >= 1) { let a = n; while (MM.parentOf(a.id, sh) !== sh.root) a = MM.parentOf(a.id, sh); L1 = lay.by.get(a.id); side = L1 && L1.side === 'L' ? '-' : '+'; } void x;
    const mark = d === 0 ? '*' : side.repeat(d + 1); const col = color(n.color) ? `[${color(n.color)}]` : ''; const txt = ((n.icons && n.icons.length ? n.icons.join('') + ' ' : '') + n.text).replace(/(\n\s*)([!@])/g, (_, a, c) => a + (c === '!' ? '<U+0021>' : '<U+0040>'));
    L.push(/\n/.test(txt) ? `${mark}${col}:${txt};` : `${mark}${col} ${txt}`); });
  L.push('@endmindmap'); return L.join('\n') + '\n';
};
IO.fromPlantUml = src => {
  const lines = src.replace(/\r/g, '').split('\n'); const items = []; let multi = null;
  for (const raw of lines) {
    if (multi) { if (/;\s*$/.test(raw)) { multi.s += '\n' + raw.replace(/;\s*$/, ''); items.push(multi); multi = null; } else multi.s += '\n' + raw; continue; }
    const m = /^\s*([*+-]+)(\[[^\]]*\])?(_)?\s*(:?)(.*)$/.exec(raw); if (!m || /^@/.test(raw.trim())) continue;
    const lvl = m[1].length; const side = m[1][0] === '-' ? 'L' : m[1][0] === '+' ? 'R' : null; const col = m[2] && /#[0-9a-f]{6}/i.exec(m[2]);
    const it = { lvl, side, color: col ? col[0] : null, s: m[5].trim() };
    if (m[4] === ':' && !/;\s*$/.test(m[5])) { multi = it; it.s = m[5]; continue; } it.s = it.s.replace(/;\s*$/, '');
    items.push(it);
  }
  if (!items.length) return null; items.forEach(it => { it.s = it.s.replace(/<U\+0021>/g, '!').replace(/<U\+0040>/g, '@'); });
  const root = MM.topic(items[0].s); const stack = [{ lvl: items[0].lvl, n: root }];
  for (const it of items.slice(1)) { while (stack.length > 1 && stack[stack.length - 1].lvl >= it.lvl) stack.pop(); const n = MM.topic(it.s); if (it.color) n.color = it.color; if (stack.length === 1 && it.side) n.side = it.side; stack[stack.length - 1].n.ch.push(n); stack.push({ lvl: it.lvl, n }); }
  return root;
};

/* ============ HTML (interaktywna strona) ============ */
IO.toHtml = sheets => {
  const sec = sheets.map((sh, i) => { const svg = MM.sheetSVG(sh, {}); const ol = n => `<li>${n.icons && n.icons.length ? esc(n.icons.join('')) + ' ' : ''}${safeUrl(n.link) ? `<a href="${esc(safeUrl(n.link))}" rel="noopener">${esc(n.text)}</a>` : esc(n.text) + (n.link ? ` (${esc(n.link)})` : '')}${n.note ? `<div class="note">${esc(n.note)}</div>` : ''}${n.ch.length ? `<ul>${n.ch.map(ol).join('')}</ul>` : ''}</li>`;
    return `<section id="s${i}"><h2>${esc(sh.name)}</h2><div class="map" data-z="1">${svg}</div><details><summary>${t('Konspekt', 'Outline')}</summary><ul class="ol">${ol(sh.root)}</ul></details></section>`; }).join('');
  return `<!DOCTYPE html><html lang="${esc(MM.lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(MM.P.title)}</title><style>body{margin:0;font-family:"Segoe UI",Arial,sans-serif;background:#f1f5f9;color:#1e293b}header{padding:12px 18px;background:linear-gradient(100deg,#4c1d95,#7c3aed 55%,#db2777);color:#fff;display:flex;gap:10px;align-items:center}header h1{font-size:18px;margin:0;flex:1}header a{color:#fff}section{margin:16px;background:#fff;border-radius:14px;box-shadow:0 4px 18px rgba(0,0,0,.08);padding:12px 16px}h2{margin:4px 0 10px;font-size:16px}.map{overflow:auto;border:1px solid #e2e8f0;border-radius:10px;cursor:grab;max-height:75vh}.map svg{display:block;transform-origin:0 0}.ol{line-height:1.6}.note{color:#64748b;font-size:13px;font-style:italic;white-space:pre-wrap}summary{cursor:pointer;margin:10px 0;font-weight:700}footer{text-align:center;color:#94a3b8;font-size:12px;padding:10px}</style></head><body><header><h1>🧠 ${esc(MM.P.title)}</h1><span>${t('Ctrl + kółko – powiększenie', 'Ctrl + wheel – zoom')}</span></header>${sec}<footer>CappyMindMap · © 2026 <a href="https://cappysoft.pl">CappySoft.pl</a></footer><script>document.querySelectorAll('.map').forEach(function(m){var s=m.querySelector('svg'),w=s.width.baseVal.value,h=s.height.baseVal.value,z=Math.min(1,(m.clientWidth-4)/w);function ap(){s.setAttribute('width',w*z);s.setAttribute('height',h*z);}ap();m.addEventListener('wheel',function(e){if(!e.ctrlKey)return;e.preventDefault();z=Math.max(.2,Math.min(4,z*(e.deltaY<0?1.15:1/1.15)));ap();},{passive:false});var d=null;m.addEventListener('pointerdown',function(e){d={x:e.clientX,y:e.clientY,l:m.scrollLeft,t:m.scrollTop};});addEventListener('pointermove',function(e){if(d){m.scrollLeft=d.l-(e.clientX-d.x);m.scrollTop=d.t-(e.clientY-d.y);}});addEventListener('pointerup',function(){d=null;});});<\/script></body></html>`;
};

/* ============ Word i PowerPoint ============ */
IO.toDocx = async (sheets, o = {}) => {
  const blocks = [];
  for (const [i, sh] of sheets.entries()) {
    if (i) blocks.push({ k: 'pb' });
    blocks.push({ k: 'h1', text: sh.root.text.replace(/\n/g, ' ') });
    const c = await pngOf(sh, { scale: 2, mono: o.mono }); blocks.push({ k: 'img', png: await O().pngBytes(c), w: c.width / 2, h: c.height / 2 });
    blocks.push({ k: 'h2', text: t('Konspekt', 'Outline') });
    if (sh.root.note) blocks.push({ k: 'note', text: sh.root.note, lvl: 0 });
    MM.walk(sh.root, (n, p, d) => {
      if (!d) return; const txt = (n.icons && n.icons.length ? n.icons.join('') + ' ' : '') + (n.task != null ? (n.task >= 100 ? '☑ ' : `☐ ${n.task ? n.task + '% ' : ''}`) : '') + lineOf(n.text) + (n.link ? ` (${n.link})` : '');
      if (d === 1) blocks.push({ k: 'h3', text: txt }); else blocks.push({ k: 'li', text: txt, lvl: d - 2 });
      if (n.note) blocks.push({ k: 'note', text: n.note, lvl: Math.max(0, d - 2) });
    });
    if (sh.links.length) { const idx = MM.index(sh); blocks.push({ k: 'h3', text: t('Połączenia', 'Connections') }); for (const l of sh.links) blocks.push({ k: 'li', lvl: 0, text: `${lineOf(idx.get(l.a).n.text)} → ${lineOf(idx.get(l.b).n.text)}${l.text ? ` – ${l.text}` : ''}` }); }
  }
  return O().docx(MM.P.title, blocks);
};
IO.toPptx = async (sheets, o = {}) => {
  const slides = [];
  for (const sh of sheets) {
    const lay = MM.layout(sh);
    const c = await pngOf(sh, { scale: 2, mono: o.mono }); slides.push({ title: sh.root.text.replace(/\n/g, ' '), color: o.mono ? '#000000' : MM.th(sh).root[0], image: { png: await O().pngBytes(c), w: c.width / 2, h: c.height / 2 } });
    for (const b of sh.root.ch) {
      const bl = []; MM.walk(b, (n, p, d) => { if (d) bl.push({ text: (n.icons && n.icons.length ? n.icons.join('') + ' ' : '') + lineOf(n.text), lvl: Math.min(d - 1, 3) }); });
      const col = o.mono ? '#000000' : (lay.by.get(b.id) || {}).col || '#312e81'; const title = lineOf(b.text);
      if (!bl.length) bl.push({ text: b.note || '—', lvl: 0 });
      let img = null; if (b.ch.length) { const sub = MM.newSheet(title, MM.deep(b)); delete sub.root.side; sub.root.color = sub.root.color || col; sub.root.ch.forEach(c => { c.color = c.color || col; }); sub.layout = 'right'; sub.theme = o.mono ? 'druk' : sh.theme; sub.rainbow = false; const bc = await O().svgToCanvas(MM.sheetSVG(sub, { mono: o.mono, pad: 12 }), 2); img = { png: await O().pngBytes(bc), w: bc.width / 2, h: bc.height / 2 }; }
      for (let i = 0; i < bl.length; i += 16) slides.push({ title: title + (i ? ` (${t('cd.', 'cont.')})` : ''), color: col, bullets: bl.slice(i, i + 16), image: i ? null : img });
    }
  }
  return O().pptx(MM.P.title, slides);
};

/* ============ lista formatów ============ */
IO.groups = () => ({ proj: t('Projekt', 'Project'), img: t('Obrazy', 'Images'), doc: t('Dokumenty', 'Documents'), map: t('Inne programy do map myśli', 'Other mind-map apps'), txt: t('Tekst i konspekt', 'Text and outline') });
IO.formats = () => {
  const nm = safeName(MM.P.title); const cur = () => MM.sheet();
  const img = (ext, type, q) => async o => { const parts = sheetsOf(o); for (const [i, sh] of parts.entries()) { const c = await pngOf(sh, o); const blob = type === 'bmp' ? O().bmp(c) : await O().blob(c, type, q ? o.quality : undefined); download(`${nm}${parts.length > 1 ? '-' + (i + 1) : ''}.${ext}`, blob); } };
  return [
    { id: 'kmm', grp: 'proj', icon: '🧠', name: t('Projekt CappyMindMap', 'CappyMindMap project'), ext: MM.EXT, run: () => MM.app.save() },
    { id: 'png', grp: 'img', icon: '🖼️', name: 'PNG', ext: '.png', opts: ['scale', 'transparent', 'title', 'all'], run: img('png', 'image/png') },
    { id: 'jpg', grp: 'img', icon: '📷', name: 'JPG', ext: '.jpg', opts: ['scale', 'quality', 'title', 'all'], run: img('jpg', 'image/jpeg', true) },
    { id: 'webp', grp: 'img', icon: '🌐', name: 'WebP', ext: '.webp', opts: ['scale', 'quality', 'transparent', 'title', 'all'], run: img('webp', 'image/webp', true) },
    { id: 'bmp', grp: 'img', icon: '🎨', name: 'BMP', ext: '.bmp', opts: ['scale', 'title', 'all'], run: img('bmp', 'bmp') },
    { id: 'svg', grp: 'img', icon: '✒️', name: t('SVG (wektor)', 'SVG (vector)'), ext: '.svg', opts: ['transparent', 'title', 'all'], run: o => sheetsOf(o).forEach((sh, i, a) => download(`${nm}${a.length > 1 ? '-' + (i + 1) : ''}.svg`, MM.sheetSVG(sh, { title: o.title ? sh.name : '', bg: o.transparent ? '' : undefined }), 'image/svg+xml')) },
    { id: 'pdf', grp: 'doc', icon: '📕', name: 'PDF', ext: '.pdf', opts: ['paper', 'orient', 'title', 'mono', 'all'], run: async o => { const cs = []; for (const sh of sheetsOf(o)) cs.push(await pngOf(sh, Object.assign({}, o, { scale: 2.5 }))); download(`${nm}.pdf`, await O().pdf(cs, { paper: o.paper, orient: o.orient, title: MM.P.title })); } },
    { id: 'docx', grp: 'doc', icon: '📘', name: t('Word (DOCX)', 'Word (DOCX)'), ext: '.docx', opts: ['mono', 'all'], run: async o => download(`${nm}.docx`, await IO.toDocx(sheetsOf(o), o)) },
    { id: 'pptx', grp: 'doc', icon: '📙', name: t('PowerPoint (PPTX)', 'PowerPoint (PPTX)'), ext: '.pptx', opts: ['mono', 'all'], run: async o => download(`${nm}.pptx`, await IO.toPptx(sheetsOf(o), o)) },
    { id: 'html', grp: 'doc', icon: '🌍', name: t('Strona HTML', 'HTML page'), ext: '.html', opts: ['all'], run: o => download(`${nm}.html`, IO.toHtml(sheetsOf(o)), 'text/html') },
    { id: 'xmind', grp: 'map', icon: '🗺️', name: 'XMind', ext: '.xmind', opts: ['all'], run: async o => download(`${nm}.xmind`, await IO.toXmind(sheetsOf(o))) },
    { id: 'mm', grp: 'map', icon: '🌳', name: 'FreeMind / Freeplane', ext: '.mm', text: () => IO.toFreeMind(cur()), run: () => download(`${nm}.mm`, IO.toFreeMind(cur()), 'application/x-freemind') },
    { id: 'opml', grp: 'map', icon: '📑', name: t('OPML (konspekt)', 'OPML (outline)'), ext: '.opml', text: () => IO.toOpml(cur()), run: () => download(`${nm}.opml`, IO.toOpml(cur()), 'text/x-opml') },
    { id: 'mmd', grp: 'map', icon: '🧜', name: 'Mermaid mindmap', ext: '.mmd', text: () => IO.toMermaid(cur()), run: () => download(`${nm}.mmd`, IO.toMermaid(cur()), 'text/plain') },
    { id: 'puml', grp: 'map', icon: '🌱', name: 'PlantUML mindmap', ext: '.puml', text: () => IO.toPlantUml(cur()), run: () => download(`${nm}.puml`, IO.toPlantUml(cur()), 'text/plain') },
    { id: 'md', grp: 'txt', icon: '📝', name: 'Markdown', ext: '.md', opts: ['all'], text: () => IO.toMarkdown([cur()]), run: o => download(`${nm}.md`, IO.toMarkdown(sheetsOf(o)), 'text/markdown') },
    { id: 'txt', grp: 'txt', icon: '📄', name: t('Tekst z wcięciami', 'Indented text'), ext: '.txt', opts: ['all'], text: () => IO.toTxt([cur()]), run: o => download(`${nm}.txt`, IO.toTxt(sheetsOf(o)), 'text/plain') },
  ];
};
IO.importFormats = () => [[MM.EXT + ', .KapiMindMap', t('projekt CappyMindMap', 'CappyMindMap project')], ['.xmind', 'XMind (2020+ i 8)'], ['.mm', 'FreeMind / Freeplane'], ['.opml', 'OPML (Workflowy, Dynalist…)'], ['.mmd', 'Mermaid mindmap'], ['.puml', 'PlantUML mindmap'], ['.md', 'Markdown'], ['.txt', t('tekst z wcięciami', 'indented text')]];
IO.accept = [MM.EXT, '.cappymindmap', '.KapiMindMap', '.kapimindmap', '.json', '.xmind', '.mm', '.opml', '.mmd', '.puml', '.plantuml', '.md', '.markdown', '.txt'].join(',');

/* ============ rozpoznawanie i import ============ */
/** tekst → { root, kind } albo null */
IO.parseText = (src, name = '') => {
  const s = String(src || '').replace(/^\uFEFF/, ''); const tr = s.trim(); if (!tr) return null;
  let root = null, kind = '';
  try {
    if (/^\s*\{/.test(tr) && /"format"\s*:\s*"KapiMindMap"/.test(tr)) return { project: JSON.parse(tr), kind: 'kmm' };
    if (/<opml[\s>]/i.test(tr)) { root = IO.fromOpml(tr); kind = 'OPML'; }
    else if (/<map[\s>]/i.test(tr) && /<node[\s>]/i.test(tr)) { root = IO.fromFreeMind(tr); kind = 'FreeMind'; }
    else if (/^\s*(%%.*\n\s*)*mindmap\s*$/m.test(tr) && !/^#/m.test(tr.split('\n')[0])) { root = IO.fromMermaid(tr); kind = 'Mermaid'; }
    else if (/@startmindmap/i.test(tr)) { root = IO.fromPlantUml(tr); kind = 'PlantUML'; }
    else if (/\.md$|\.markdown$/i.test(name) || /^#{1,6}\s/m.test(tr)) { root = IO.fromMarkdown(tr); kind = 'Markdown'; }
    else { root = MM.fromOutline(tr); kind = t('tekst', 'text'); }
  } catch (e) { throw e; }
  if (!root) return null;
  const multi = root.text === t('Główny temat', 'Central topic') && !/Główny temat|Central topic/.test(tr);
  return { root, kind, multi };
};
const sheetFrom = (root, name) => { const sh = MM.newSheet((name || root.text).slice(0, 60), root); if (root._links) { sh.links = root._links; delete root._links; } const hasSide = root.ch.some(c => c.side); if (!hasSide && root.ch.length <= 3 && MM.count(root) > 12) sh.layout = 'right'; return sh; };
IO.sheetFrom = sheetFrom;
/** dodaje arkusze do bieżącego projektu (albo zastępuje pusty projekt) */
IO.addSheets = (sheets, label) => {
  sheets = MM.uniqueIds(sheets.map(s => MM.clean.sheet(s))); const used = new Set(MM.P.sheets.map(s => s.id)); for (const s of sheets) if (used.has(s.id)) s.id = MM.uid('s'); // import idzie tą samą drogą co plik
  const P = MM.P; const empty = P.sheets.length === 1 && !P.sheets[0].root.ch.length && !MM.hist.undo.length;
  MM.change(() => { if (empty) { P.sheets = sheets; P.cur = 0; P.title = sheets[0].root.text.split('\n')[0]; } else { P.sheets.push(...sheets); P.cur = P.sheets.length - sheets.length; } });
  MM.ed.sel.clear(); MM.ui.renderAll(); setTimeout(() => MM.ed.fit(), 20);
  MM.ui.toast('📥 ' + t('Zaimportowano', 'Imported') + (label ? ` (${label})` : '') + ': ' + sheets.map(s => s.name).join(', '));
};
IO.openFile = async file => {
  const name = file.name || ''; const low = name.toLowerCase();
  try {
    if (/\.xmind$/.test(low)) { IO.addSheets(await IO.fromXmind(await file.arrayBuffer()), 'XMind'); return; }
    const txt = await readFileAs(file, 'text');
    const r = IO.parseText(txt, low);
    if (!r) throw new Error(t('Nie rozpoznano formatu pliku.', 'Unrecognised file format.'));
    if (r.project) { MM.app.loadProject(r.project, name); return; }
    IO.addSheets([sheetFrom(r.root, name.replace(/\.[^.]+$/, ''))], r.kind);
  } catch (e) { console.error(e); MM.ui.toast('⛔ ' + (e.message || e), 'err'); }
};
IO.pasteText = txt => { const r = IO.parseText(txt); if (!r) return false; if (r.project) MM.app.loadProject(r.project); else IO.addSheets([sheetFrom(r.root)], r.kind); return true; };

/* ============ druk ============ */
IO.print = (o = {}) => {
  const sheets = sheetsOf(o); const svgs = sheets.map(sh => MM.sheetSVG(sh, { mono: o.mono, bg: '#ffffff' }));
  const paper = { a4: [210, 297], a3: [297, 420], letter: [216, 279] }[o.paper || 'a4'] || [210, 297];
  const dims = svgs.map(s => { const m = /width="([\d.]+)" height="([\d.]+)"/.exec(s); return [+m[1], +m[2]]; });
  const land = o.orient === 'landscape' || (o.orient !== 'portrait' && dims.some(([w, h]) => w > h * 1.1));
  const [PW, PH] = land ? [paper[1], paper[0]] : paper; const head = o.title !== false; const ink = o.mono ? '#000' : '#4c1d95';
  const ol = n => `<li>${n.icons && n.icons.length ? esc(n.icons.join('')) + ' ' : ''}${n.task != null ? (n.task >= 100 ? '☑ ' : '☐ ') : ''}${esc(n.text)}${n.note ? `<div class="nt">${esc(n.note)}</div>` : ''}${n.ch.length ? `<ul>${n.ch.map(ol).join('')}</ul>` : ''}</li>`;
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
  const d = f.contentDocument; d.open();
  d.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(MM.P.title)}</title><style>@page{size:${PW}mm ${PH}mm;margin:10mm}html,body{margin:0}body{font-family:"Segoe UI",Arial,sans-serif;color:#000}section{width:${PW - 20}mm;height:${PH - 20}mm;display:flex;flex-direction:column;break-after:page;page-break-after:always;overflow:hidden}section.ol{height:auto;display:block;overflow:visible}section:last-child{break-after:auto;page-break-after:auto}h2{font-size:13pt;margin:0 0 3mm;color:${ink}}.d{flex:1;display:flex;align-items:center;justify-content:center;min-height:0}.d svg{max-width:100%;max-height:100%;width:auto;height:auto}footer{font-size:7.5pt;color:#64748b;text-align:right}ul{margin:2px 0;padding-left:6mm;line-height:1.5;font-size:11pt}.ol>ul{padding-left:0;list-style:none}.ol>ul>li{font-weight:700;font-size:13pt}.ol li li{font-weight:400;font-size:11pt}.nt{font-style:italic;color:#475569;font-weight:400;font-size:10pt;white-space:pre-wrap}</style></head><body>${sheets.map((sh, i) => `<section>${head ? `<h2>${esc(sheets.length > 1 ? sh.name : MM.P.title)}</h2>` : ''}<div class="d">${svgs[i]}</div><footer>CappyMindMap · © 2026 CappySoft.pl</footer></section>${o.outline ? `<section class="ol"><h2>${t('Konspekt', 'Outline')}: ${esc(sh.root.text)}</h2><ul>${ol(sh.root)}</ul><footer>CappyMindMap · © 2026 CappySoft.pl</footer></section>` : ''}`).join('')}</body></html>`);
  d.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 3000); }, 350);
};
IO.copyImage = async () => {
  try { const c = await pngOf(MM.sheet(), { scale: 2 }); const blob = await O().blob(c, 'image/png'); await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); MM.ui.toast('📋 ' + t('Obraz skopiowany do schowka', 'Image copied to clipboard')); }
  catch (e) { MM.ui.toast('⛔ ' + t('Przeglądarka nie pozwoliła skopiować obrazu.', 'The browser did not allow copying the image.'), 'err'); }
};
void decodeXml;
})();
