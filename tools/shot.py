"""Zrzut ekranu i błędy konsoli: python3 tools/shot.py out.png "js" [szer] [wys]"""
import sys, os, threading, http.server, functools, socketserver
from playwright.sync_api import sync_playwright
root = os.environ.get('ROOT') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=root)
class S(socketserver.TCPServer): allow_reuse_address = True
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
H = functools.partial(Q, directory=root)
srv = S(('127.0.0.1', 0), H); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
out = sys.argv[1]; js = sys.argv[2] if len(sys.argv) > 2 else ''; w = int(sys.argv[3]) if len(sys.argv) > 3 else 1440; h = int(sys.argv[4]) if len(sys.argv) > 4 else 860
q = sys.argv[5] if len(sys.argv) > 5 else 'nostart=1'
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': w, 'height': h})
    errs = []
    pg.on('console', lambda m: errs.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERROR: ' + str(e)))
    pg.goto(f'http://127.0.0.1:{port}/index.html?{q}'); pg.wait_for_timeout(500)
    if js:
        r = pg.evaluate('async () => { ' + js + ' }')
        if r is not None: print('RESULT:', r)
    pg.wait_for_timeout(400)
    pg.screenshot(path=out)
    for e in errs: print(e)
    b.close()
