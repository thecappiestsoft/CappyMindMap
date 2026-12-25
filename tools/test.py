"""Testy CappyMindMap w prawdziwej przeglądarce (Playwright + Chromium).
Użycie: python3 tools/test.py [--out katalog]
Sprawdza: szablony we wszystkich układach i motywach, edycję klawiaturą, przeciąganie myszą, konspekt,
schowek, połączenia, druk oszczędzający tusz, wszystkie eksporty i import z powrotem (round-trip)
oraz wspólną pracę na żywo dwóch przeglądarek (WebRTC i tryb przekaźnika) z lokalnym brokerem tools/mqtt_broker.py."""
import sys, os, json, time, threading, http.server, functools, socketserver, zipfile, re, shutil, subprocess, shlex
from xml.dom import minidom
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools')); from mqtt_broker import start as start_broker
BROKER = start_broker()
OUT = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else '/tmp/kmm-test'
os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.TCPServer): allow_reuse_address = True
srv = S(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails, errs = [], []
def ok(cond, msg):
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: fails.append(msg)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1400, 'height': 860}, accept_downloads=True)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e) + ' @ ' + (e.stack or '')[:300]))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    URL = f'http://127.0.0.1:{PORT}/index.html?nostart=1&lang=pl'
    pg.goto(URL); pg.wait_for_timeout(400)
    pg.evaluate('window.showSaveFilePicker = undefined; window.showOpenFilePicker = undefined;')
    E = lambda js: pg.evaluate('async () => { ' + js + ' }')

    print('1. Szablony × układy × motywy')
    r = E("""const out = []; for (const tp of MM.TEMPLATES) for (const lay of Object.keys(MM.LAYOUTS)) for (const th of Object.keys(MM.THEMES)) {
      const s = tp.make(); s.layout = lay; s.theme = th; const L = MM.layout(s); const svg = MM.sheetSVG(s, {});
      const bad = /NaN|undefined|Infinity/.test(svg); let ov = 0; for (let i = 0; i < L.list.length; i++) for (let j = i + 1; j < L.list.length; j++) { const a = L.list[i], b = L.list[j]; if (a.x < b.x + b.w - 2 && a.x + a.w > b.x + 2 && a.y < b.y + b.h - 2 && a.y + a.h > b.y + 2) ov++; }
      out.push([tp.id + ':' + lay + ':' + th, bad, ov]); } return out;""")
    ok(not [x for x in r if x[1]], f'{len(r)} kombinacji bez NaN/undefined')
    ov = [x for x in r if x[2]]
    ok(not ov, 'tematy nie nachodzą na siebie' + (f': {ov[:5]}' if ov else ''))

    print('2. Edycja klawiaturą')
    E("MM.app.newProject(); await new Promise(r => setTimeout(r, 120));")
    pg.keyboard.type('Wakacje'); pg.keyboard.press('Enter')
    r = E("return [MM.sheet().root.text, MM.ed.editing];"); ok(r[0] == 'Wakacje' and r[1] is None, f'tekst tematu głównego: {r}')
    pg.keyboard.press('Tab'); pg.keyboard.type('Gdzie?'); pg.keyboard.press('Tab'); pg.keyboard.type('morze'); pg.keyboard.press('Enter')
    pg.keyboard.press('Enter'); pg.keyboard.type('góry'); pg.keyboard.press('Enter')
    pg.keyboard.press('ArrowLeft'); pg.keyboard.press('Enter'); pg.keyboard.type('Z kim?'); pg.keyboard.press('Tab'); pg.keyboard.type('rodzina'); pg.keyboard.press('Enter')
    r = E("return MM.toOutline(MM.sheet().root);")
    ok(r == 'Wakacje\n  Gdzie?\n    morze\n    góry\n  Z kim?\n    rodzina', 'Tab / Enter / strzałki budują drzewo:\n' + r)
    pg.keyboard.press('x')  # pisanie zastępuje tekst
    pg.keyboard.type('yz'); pg.keyboard.press('Escape')
    r = E("return MM.ed.sel1().text;"); ok(r == 'rodzina', f'Esc anuluje edycję ({r})')
    E("MM.ed.select(MM.sheet().root.ch[0].id);"); pg.keyboard.press(' ')
    r = E("return [MM.sheet().root.ch[0].fold, MM.ed.lay.list.length];"); ok(r == [True, 4], f'Spacja zwija gałąź {r}')
    pg.keyboard.press(' '); pg.keyboard.press('Alt+ArrowDown')
    r = E("return MM.sheet().root.ch.map(n => n.text);"); ok(r == ['Z kim?', 'Gdzie?'], f'Alt+↓ przesuwa temat {r}')
    pg.keyboard.press('Control+2'); r = E("return MM.ed.sel1().icons;"); ok(r == ['2️⃣'], f'Ctrl+2 – priorytet {r}')
    pg.keyboard.press('Delete'); r = E("return MM.toOutline(MM.sheet().root);"); ok('Gdzie' not in r, 'Del usuwa gałąź')
    pg.keyboard.press('Control+z'); r = E("return MM.toOutline(MM.sheet().root);"); ok('Gdzie' in r and 'morze' in r, 'Ctrl+Z przywraca')
    pg.keyboard.press('Control+y'); pg.keyboard.press('Control+z')
    r = E("return [MM.hist.undo.length > 3, MM.hist.redo.length];"); ok(r[0] and r[1] == 1, f'historia cofnij/ponów {r}')

    print('3. Mysz: zaznaczanie, przeciąganie gałęzi, zmiana strony, podwójne kliknięcie')
    E("MM.app.newProject(MM.template('brain')); await new Promise(r => setTimeout(r, 120)); MM.ed.fit();")
    def center(js):
        return E("const L = MM.ed.lay.by.get(" + js + "); const a = MM.ed.toScreen(L.x + L.w / 2, L.y + L.h / 2); return [a.x, a.y];")
    src = center("MM.sheet().root.ch[1].ch[3].id")  # „ogródek na dachu”
    dst = center("MM.sheet().root.ch[2].id")        # „Kto pomoże?”
    pg.mouse.move(*src); pg.mouse.down(); pg.mouse.move(src[0] + 20, src[1] + 10, steps=4); pg.mouse.move(*dst, steps=10); pg.mouse.up(); pg.wait_for_timeout(80)
    r = E("return MM.sheet().root.ch[2].ch.map(n => n.text);"); ok(r[-1] == 'ogródek na dachu', f'przeciągnięcie na temat → podrzędny {r}')
    src = center("MM.sheet().root.ch[0].id"); side0 = E("return MM.ed.lay.by.get(MM.sheet().root.ch[0].id).side;")
    rc = center("MM.sheet().root.id"); tx = rc[0] - 320 if side0 == 'R' else rc[0] + 320
    pg.mouse.move(*src); pg.mouse.down(); pg.mouse.move(src[0] + 10, src[1] + 10, steps=3); pg.mouse.move(tx, rc[1] + 280, steps=12); pg.mouse.up(); pg.wait_for_timeout(80)
    r = E("return [MM.sheet().root.ch.find(n => /osiągnąć/.test(n.text)).side, MM.ed.lay.by.get(MM.sheet().root.ch.find(n => /osiągnąć/.test(n.text)).id).side];")
    ok(r[0] == r[1] and r[1] != side0, f'upuszczenie po drugiej stronie zmienia stronę {side0} → {r}')
    n0 = E("return MM.count(MM.sheet().root);")
    pg.mouse.dblclick(80, 700); pg.wait_for_timeout(60); pg.keyboard.type('Nowa gałąź'); pg.keyboard.press('Enter')
    r = E("return [MM.count(MM.sheet().root), MM.sheet().root.ch.at(-1).text];"); ok(r == [n0 + 1, 'Nowa gałąź'], f'dwuklik w puste miejsce → nowa gałąź {r}')
    a = center("MM.sheet().root.ch[0].id"); pg.mouse.click(*a); r = E("return [...MM.ed.sel];"); ok(len(r) == 1, 'kliknięcie zaznacza')
    pg.mouse.dblclick(*a); pg.wait_for_timeout(50); r = E("return !!MM.ed.editing;"); ok(r, 'dwuklik edytuje tekst'); pg.keyboard.press('Escape')
    fold = E("const n = MM.sheet().root.ch[2]; const el = document.querySelector('[data-fold=\"' + n.id + '\"]').getBoundingClientRect(); return [el.x + el.width / 2, el.y + el.height / 2];")
    pg.mouse.click(*fold); r = E("return MM.sheet().root.ch[2].fold;"); ok(r is True, 'kliknięcie znaczka zwija gałąź')
    z0 = E("return MM.ed.view().z;"); pg.mouse.move(600, 400); pg.keyboard.down('Control'); pg.mouse.wheel(0, -300); pg.keyboard.up('Control'); r = E("return MM.ed.view().z;"); ok(r > z0, f'Ctrl+kółko powiększa {z0:.2f} → {r:.2f}')

    print('4. Połączenia, schowek, konspekt, arkusze, wyszukiwanie')
    E("MM.app.newProject(MM.template('study')); await new Promise(r => setTimeout(r, 100));")
    E("MM.ed.select(MM.sheet().root.ch[0].id); MM.ed.startLink();"); b2 = center("MM.sheet().root.ch[1].id"); pg.mouse.click(*b2)
    r = E("return MM.sheet().links.length;"); ok(r == 1, 'połączenie między tematami (kliknięcie)')
    E("MM.ed.select(MM.sheet().root.ch[3].id);"); pg.keyboard.press('Control+c'); E("MM.ed.select(MM.sheet().root.id);"); E("MM.ed.paste('');")
    r = E("return MM.sheet().root.ch.length;"); ok(r == 6, 'kopiuj/wklej gałęzi')
    E("MM.ed.select(MM.sheet().root.ch[0].id); MM.ed.paste('Nowe\\n  a\\n  b\\nDrugie');")
    r = E("return MM.sheet().root.ch[0].ch.slice(-2).map(n => n.text + ':' + n.ch.length);"); ok(r == ['Nowe:2', 'Drugie:0'], f'wklejenie konspektu jako tematy {r}')
    r = E("const s = MM.sheet(); const ic = MM.sheet().root.ch[0].icons; const txt = MM.toOutline(s.root).replace('Komórka', 'Komórka').replace('  Fotosynteza', '  Fotosynteza\\n    nowy punkt'); MM.change(() => MM.applyOutline(s, txt)); return [s.root.ch[1].ch.some(n => n.text === 'nowy punkt'), s.root.ch[0].icons.join(''), s.links.length];")
    ok(r == [True, '1️⃣', 1], f'konspekt → mapa zachowuje ikony i połączenia {r}')
    E("MM.ed.select(MM.sheet().root.ch[0].id); MM.ed.branchSheet();"); r = E("return [MM.P.sheets.length, MM.sheet().root.text];"); ok(r == [2, 'Komórka'], f'gałąź jako nowy arkusz {r}')
    E("MM.ui.switchSheet(0);"); pg.fill('#q', 'oddych'); r = E("return MM.ed.hits.size;"); ok(r == 1, 'wyszukiwanie podświetla temat')
    E("MM.ui.clearSearch();")
    pg.click('#presentBtn'); pg.wait_for_timeout(500); r = E("const r = document.querySelector('#stage').getBoundingClientRect(); const b = document.querySelector('#presBar').getBoundingClientRect(); return [Math.round(r.height), b.bottom <= innerHeight && b.height > 0];"); ok(r[0] > 600 and r[1], f'prezentacja: mapa na cały ekran i widoczny pasek {r}')
    W = E("const b = document.querySelector('#presBar'), n = b.querySelector('[data-p=\"1\"]').getBoundingClientRect(), x = b.querySelector('[data-p=\"x\"]').getBoundingClientRect(); return [Math.round(b.getBoundingClientRect().width), x.left - n.right, n.width];")
    ok(W[1] >= W[2], f'✕ odsunięty od ▶ co najmniej o szerokość przycisku {W}')
    pg.click('#presBar [data-p="1"]'); r = E("return document.querySelector('#presBar span').textContent;")
    W2 = E("return Math.round(document.querySelector('#presBar').getBoundingClientRect().width);"); ok(W2 == W[0], f'pasek prezentacji ma stałą szerokość ({W[0]} → {W2})'); ok(r.startswith('2 /'), f'przycisk ▶ przechodzi o jeden krok ({r})')
    pg.click('#presBar [data-p="-1"]'); pg.keyboard.press('ArrowRight'); r = E("return [MM.ui.presenting, MM.ed.presentFocus && MM.ed.presentFocus.size];"); ok(r[0] and r[1] > 1, f'prezentacja: krok z gałęzią {r}'); pg.keyboard.press('Escape'); r = E("return MM.ui.presenting;"); ok(r is False, 'Esc kończy prezentację')

    print('5. Druk oszczędzający tusz')
    r = E("""const out = {}; for (const tp of MM.TEMPLATES) { const s = tp.make(); const svg = MM.sheetSVG(s, { mono: true, bg: '#ffffff' }); const cols = new Set([...svg.matchAll(/(?:fill|stroke|stop-color)="(#[0-9a-fA-F]{3,6})"/g)].map(x => x[1].toLowerCase())); out[tp.id] = [...cols].filter(c => !['#000','#000000','#fff','#ffffff'].includes(c)).join(',') + (/filter=/.test(svg.split('</defs>')[1]) ? ' FILTER' : ''); } return out;""")
    ok(all(v == '' for v in r.values()), f'tylko czerń i biel: {r}')
    E("MM.ui.printDlg(); document.querySelector('[data-o=\"mono\"][data-v=\"true\"]').click();")
    r = E("const s = document.querySelector('.modal .thumb').innerHTML; return /#000000/.test(s) && !/#4f46e5/.test(s);"); ok(r, 'podgląd druku pokazuje wersję czarno-białą')
    E("MM.ui.closeModal(); MM.prefs.printOpts = null;")

    print('6. Eksporty')
    E("MM.app.newProject(MM.template('lesson')); MM.ui.addSheet(MM.template('swot').make()); MM.ui.switchSheet(0); await new Promise(r => setTimeout(r, 100));")
    ids = E("return MM.io.formats().map(f => f.id);")
    files = {}
    for i, fid in enumerate(ids):
        if i and i % 8 == 0: pg.reload(); pg.wait_for_timeout(300); pg.evaluate('window.showSaveFilePicker = undefined;')
        print('   …', fid, flush=True) if '-v' in sys.argv else None
        allp = 'true' if fid in ('pdf', 'docx', 'pptx', 'xmind', 'html', 'md', 'txt') else 'false'
        with pg.expect_download(timeout=20000) as dl:
            E(f"const f = MM.io.formats().find(x => x.id === '{fid}'); await f.run({{ all: {allp}, scale: 1, quality: .9, paper: 'a4', orient: 'auto', title: true, mono: false }});")
        d = dl.value; path = os.path.join(OUT, d.suggested_filename); d.save_as(path); files[fid] = path
    for fid, path in files.items(): ok(os.path.getsize(path) > 100, f'{fid}: {os.path.basename(path)} ({os.path.getsize(path)} B)')
    from pypdf import PdfReader
    ok(len(PdfReader(files['pdf']).pages) == 2, 'PDF: 2 strony (2 arkusze)')
    import docx
    dd = docx.Document(files['docx']); txt = '\n'.join(p.text for p in dd.paragraphs)
    ok('Planety skaliste' in txt and 'Jowisz' in txt and len(dd.inline_shapes) == 2, f'DOCX: konspekt i {len(dd.inline_shapes)} obrazy')
    import pptx
    pr = pptx.Presentation(files['pptx']); ok(len(pr.slides) == 1 + 5 + 1 + 4, f'PPTX: {len(pr.slides)} slajdów (mapa + gałęzie)')
    z = zipfile.ZipFile(files['xmind']); cj = json.loads(z.read('content.json')); ok(len(cj) == 2 and cj[0]['rootTopic']['title'] == 'Układ Słoneczny' and len(cj[0]['relationships']) == 1, 'XMind: content.json, 2 arkusze, relacja')
    minidom.parseString(z.read('content.xml')); ok(True, 'XMind: content.xml poprawny XML')
    for k in ('mm', 'opml'): minidom.parse(files[k]); ok(True, f'{k}: poprawny XML')
    ok(open(files['svg'] if 'svg' in files else files['svg']).read().startswith('<svg'), 'SVG')
    html = open(files['html'], encoding='utf-8').read(); ok('<svg' in html and 'CappySoft' in html, 'HTML: mapa i stopka')

    print('7. Import z powrotem (round-trip)')
    E("MM.app.newProject(MM.template('lesson'));")
    ref = E("return MM.toOutline(MM.sheet().root);")
    for fid in ['xmind', 'mm', 'opml', 'mmd', 'puml', 'md', 'txt', 'kmm']:
        with open(files[fid], 'rb') as fh: data = list(fh.read())
        r = E(f"""const f = new File([new Uint8Array({json.dumps(data)})], {json.dumps(os.path.basename(files[fid]))}); const n0 = MM.P.sheets.length; await MM.io.openFile(f); await new Promise(r => setTimeout(r, 50));
          const s = MM.P.sheets.filter(x => /Układ/.test(x.root.text)).pop(); return [MM.toOutline(s.root).replace(/^(\\s*)(\\p{{Extended_Pictographic}}\\uFE0F?\\s*)+/gmu, '$1'), MM.P.sheets.length - n0, s.links.length, JSON.stringify(s.root.ch[2].ch[0].note || '')];""")
        refc = re.sub(r'^(\s*)(?:[^\w\s„(]+\s*)+(?=\w|„)', r'\1', ref, flags=re.M)
        same = r[0].replace('\n', '|') == ref.replace('\n', '|') or r[0].replace('\n', '|') == refc.replace('\n', '|')
        ok(same, f'{fid}: struktura zgodna ({r[1]} ark., połączenia: {r[2]}, notatka: {r[3][:30]})' + ('' if same else '\n' + r[0][:300]))
    r = E("""const out = []; for (const [txt, exp] of [['mindmap\\n  root((A))\\n    B\\n      C\\n    D', 'A|  B|    C|  D'], ['@startmindmap\\n* A\\n** B\\n*** C\\n-- D\\n@endmindmap', 'A|  B|    C|  D'], ['# A\\n## B\\n- C\\n## D', 'A|  B|    C|  D'], ['A\\n\\tB\\n\\t\\tC\\n\\tD', 'A|  B|    C|  D']]) { const r = MM.io.parseText(txt); out.push(MM.toOutline(r.root).replace(/\\n/g, '|') === exp); } return out;""")
    ok(all(r), f'rozpoznawanie wklejonego tekstu (Mermaid, PlantUML, Markdown, wcięcia) {r}')

    print('8. LibreOffice (otwieranie DOCX i PPTX)')
    so = shutil.which('soffice') or shutil.which('libreoffice')
    if so:
        for k in ('docx', 'pptx'):
            od = os.path.join(OUT, 'lo-' + k); os.makedirs(od, exist_ok=True)
            subprocess.run(f'{shlex.quote(so)} --headless --convert-to pdf --outdir {shlex.quote(od)} {shlex.quote(files[k])}', shell=True, capture_output=True, timeout=180)
            pdfs = [f for f in os.listdir(od) if f.endswith('.pdf')]; ok(bool(pdfs), f'LibreOffice otwiera {k}')
    else: print('  – brak LibreOffice, pomijam')

    print('9. Angielski, ciemny interfejs, ekran startowy')
    E("MM.app.setLang('en');"); r = E("return document.querySelector('[data-menu=file]').textContent;"); ok(r == 'File', 'interfejs po angielsku')
    E("MM.app.theme();"); r = E("return document.body.classList.contains('dark');"); ok(r, 'ciemny interfejs'); E("MM.app.theme(); MM.app.setLang('pl');")
    E("MM.ui.start();"); r = E("return document.querySelectorAll('.st-card').length;"); ok(r == len(E("return MM.TEMPLATES;")) + 1, f'ekran startowy: {r} kart'); E("MM.ui.closeModal();")
    for tab in ('topic', 'style', 'outline'): E(f"MM.ed.select(MM.sheet().root.ch[0].id); MM.ui.showTab('{tab}');")
    ok(True, 'zakładki panelu bocznego')

    print('10. Wspólna praca na żywo')
    ctx2 = b.new_context(viewport={'width': 1300, 'height': 850}); pg2 = ctx2.new_page()
    pg2.on('pageerror', lambda e: errs.append('B: ' + str(e))); pg2.on('console', lambda m: errs.append('B: ' + m.text) if m.type == 'error' else None)
    E2 = lambda js: pg2.evaluate('async () => { ' + js + ' }')
    setup = f"MM.collab.brokers = ['ws://127.0.0.1:{BROKER}/mqtt']; MM.collab.bc = false;"
    def until(fn, ms=12000):
        t0 = time.time()
        while time.time() - t0 < ms / 1000:
            try:
                if fn(): return True
            except Exception: pass
            pg.wait_for_timeout(150)
        return False
    SNAP = "return JSON.stringify([MM.P.title, MM.P.sheets.map(s => [s.id, s.name, s.theme, MM.toOutline(s.root), JSON.stringify(s.links.map(l => [l.a, l.b, l.text]))])]);"
    same = lambda: E(SNAP) == E2(SNAP)
    def room(relay):
        E(setup + f" MM.collab.forceRelay = {str(relay).lower()}; MM.setMe('Kuba', '#2563eb'); MM.app.newProject(MM.template('lesson')); await MM.collab.create();")
        link = E("return MM.collab.link();")
        pg2.goto(URL); pg2.wait_for_timeout(300); E2(setup + f" MM.collab.forceRelay = {str(relay).lower()}; MM.setMe('Ola', '#db2777'); MM.app.newProject(MM.template('brain'));")
        E2(f"location.hash = {json.dumps(link[link.index('#'):])};")
        return link
    link = room(False)
    ok('#kmm=' in link and len(link.split('#kmm=')[1]) > 30, 'link do pokoju z kluczem po „#”')
    ok(until(same), f'dołączająca osoba dostaje mapę ({E2("return MM.P.title;")})')
    ok(until(lambda: E("return MM.collab.status().p2p;") == 1 and E2("return MM.collab.status().p2p;") == 1), f'połączenie bezpośrednie WebRTC {E("return MM.collab.status();")}')
    ok(E("return document.querySelectorAll('#peers .pe').length;") == 2 and '👥' in E("return document.querySelector('#stLeft').textContent;"), 'uczestnicy widoczni w pasku i na pasku stanu')
    # jednoczesne dopisywanie gałęzi do tego samego tematu
    br = E("return MM.sheet().root.ch[1].id;")
    E(f"MM.change(() => {{ MM.addChild(MM.get('{br}'), 'Od Kuby'); }});"); E2(f"MM.change(() => {{ MM.addChild(MM.get('{br}'), 'Od Oli'); }});")
    ok(until(lambda: E(f"return MM.get('{br}').ch.map(n => n.text).filter(x => /^Od /.test(x)).sort().join();") == 'Od Kuby,Od Oli' and same()), 'dwie osoby naraz dopisują tematy do tej samej gałęzi – nic nie ginie')
    # ten sam temat: tekst u jednej, przeniesienie u drugiej
    y, dst = E("const s = MM.sheet(); return [s.root.ch[3].ch[1].id, s.root.ch[0].id];")
    E(f"MM.change(() => {{ MM.get('{y}').text = 'Kometa (zmiana)'; }});"); E2(f"MM.change(() => {{ MM.move(MM.get('{y}'), MM.get('{dst}')); }});")
    ok(until(lambda: same() and E(f"return [MM.get('{y}').text, MM.parentOf('{y}').id];") == ['Kometa (zmiana)', dst]), 'tekst zmieniony u jednej osoby i przeniesienie u drugiej – obie zmiany zostają')
    r = E2(f"return MM.get('{y}').by;"); ok(r and r['n'] == 'Kuba', 'u drugiej osoby widać, kto zmienił temat')
    E2(f"MM.ed.select('{y}');"); ok(until(lambda: E(f"return !!document.querySelector('#world .peer-mark[data-id=\"{y}\"]');")), 'zaznaczenie drugiej osoby widać na mapie (ramka z imieniem)')
    # zwijanie jest osobiste
    E(f"MM.change(() => {{ MM.get('{dst}').fold = true; }});"); pg.wait_for_timeout(600)
    ok(E2(f"return !!MM.get('{dst}').fold;") is False and E(f"return MM.get('{dst}').fold;") is True, 'zwinięcie gałęzi nie zwija jej innym')
    E(f"MM.change(() => {{ MM.get('{dst}').fold = false; }});")
    # usuwanie i cofanie
    gone = E("return MM.sheet().root.ch[2].id;"); n0 = E("return MM.count(MM.sheet().root);")
    E2(f"MM.ed.select('{gone}'); MM.ed.remove();"); ok(until(lambda: E("return MM.count(MM.sheet().root);") < n0 and not E(f"return !!MM.get('{gone}');")), 'usunięcie gałęzi u wszystkich')
    E(f"MM.change(() => {{ MM.get('{br}').text = 'Tylko Kuba'; }});"); ok(until(lambda: E2(f"return MM.get('{br}').text;") == 'Tylko Kuba'), 'zmiana po drodze dociera')
    E2("MM.ui.undo();"); ok(until(lambda: E("return MM.count(MM.sheet().root);") == n0 and E(f"return !!MM.get('{gone}');")), 'cofnięcie (Ctrl+Z) przywraca gałąź u wszystkich')
    ok(E(f"return MM.get('{br}').text;") == 'Tylko Kuba' and E2(f"return MM.get('{br}').text;") == 'Tylko Kuba', 'cofnięcie u jednej osoby nie kasuje zmian drugiej')
    # połączenie, arkusz, motyw
    E("const s = MM.sheet(); MM.change(() => { s.links.push({ id: 'lx1', a: s.root.ch[0].id, b: s.root.ch[1].id, text: 'razem' }); s.theme = 'pastel'; });")
    E2("MM.ui.addSheet(MM.newSheet('Arkusz Oli', MM.topic('Pomysły Oli', [MM.topic('a'), MM.topic('b')])));")
    ok(until(lambda: same() and E("return MM.P.sheets.length;") == 2), 'połączenia, motyw i nowy arkusz docierają')
    ok(E("return MM.P.cur;") == 0 and E2("return MM.P.cur;") == 1, 'każdy ogląda swój arkusz')
    # edycja tekstu w toku nie jest przerywana
    E2("MM.ui.switchSheet(0);")
    E(f"MM.ed.edit('{br}');"); E2(f"MM.change(() => {{ MM.get('{dst}').text = 'Słońce!'; }});"); pg.wait_for_timeout(900)
    ok(E("return !!MM.ed.editing && document.activeElement.id === 'ted';"), 'zmiany innych nie przerywają pisania')
    pg.keyboard.type('Wspólna gałąź'); pg.keyboard.press('Enter')
    ok(until(lambda: same() and E(f"return [MM.get('{br}').text, MM.get('{dst}').text];") == ['Wspólna gałąź', 'Słońce!']), 'po zakończeniu pisania obie zmiany są u obu osób')
    E("MM.collab.leave();"); ok(until(lambda: E2("return MM.collab.peers.size;") == 0), 'wyjście z pokoju widać u drugiej osoby')
    E2("MM.collab.leave();")
    link = room(True)
    ok(until(same), 'tryb przekaźnika (sieć blokuje WebRTC): mapa dociera')
    E("MM.change(() => { MM.sheet().root.ch[0].text = 'Przez przekaźnik'; });"); ok(until(lambda: E2("return MM.sheet().root.ch[0].text;") == 'Przez przekaźnik'), 'tryb przekaźnika: zmiany docierają')
    ok(E("return [...MM.collab.peers.values()][0].via;") == 'relay', 'oznaczenie „przez przekaźnik”')
    E("MM.change(() => { MM.P.title = MM.sheet().root.text; }); MM.ed.edit(MM.sheet().root.id);"); pg.keyboard.type('Planety'); pg.keyboard.press('Enter')
    ok(until(lambda: E2("return [MM.P.title, MM.sheet().root.text];") == ['Planety', 'Planety']), 'nowy tekst tematu głównego zmienia tytuł mapy także u drugiej osoby')
    E2("MM.change(() => { MM.P.title = 'Wspólny tytuł'; });"); ok(until(lambda: E("return MM.P.title;") == 'Wspólny tytuł'), 'zmiana nazwy mapy')
    E("const r = MM.sheet().root; MM.change(() => { for (let i = 0; i < 400; i++) MM.addChild(r.ch[0], 'Duży temat ' + i + ' ' + 'x'.repeat(40)); });")
    ok(until(same, 20000), 'duża zmiana (400 tematów) dociera w kawałkach przez przekaźnik')
    E2(f"MM.prefs.brokers = ['ws://127.0.0.1:{BROKER}/mqtt']; MM.savePrefs();"); pg2.reload(); pg2.wait_for_timeout(400)
    ok(until(lambda: E2("return !!MM.collab.room && MM.collab.peers.size === 1 && MM.P.title === 'Wspólny tytuł';")), 'odświeżenie strony wraca do pokoju')
    pg2.click('#collabBtn'); pg2.wait_for_timeout(150); ok(pg2.locator('.modal .co-p').count() == 2, 'okno współpracy pokazuje uczestników')
    pg2.screenshot(path=os.path.join(OUT, 'wspolna-praca.png'))
    E("MM.collab.leave();"); E2("MM.collab.leave();"); ctx2.close()
    b.close()

errs = [e for e in errs if 'favicon' not in e]
ok(not errs, 'brak błędów w konsoli' + (': ' + '; '.join(errs[:5]) if errs else ''))
print('\nWynik:', 'OK' if not fails else f'BŁĘDY ({len(fails)})')
sys.exit(1 if fails else 0)
