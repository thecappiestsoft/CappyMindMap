# 🧠 KapiMindMap

🌐 **Opis, zrzuty ekranu i wskazówki dla nauczycieli:** [KapiMindMap na CappySoft.pl](https://cappysoft.pl/2026/12/18/kapimindmap/)

**Mapy myśli w przeglądarce do nauki, notatek, burzy mózgów i planowania.** Wpisujesz pomysły, a mapa sama się układa: <kbd>Tab</kbd> dodaje gałąź, <kbd>Enter</kbd> dodaje kolejny pomysł. Program działa bez instalacji i bez internetu, a pliki zostają na Twoim komputerze.

👉 **Uruchom:** otwórz `index.html` albo jednoplikową wersję `dist/KapiMindMap.html` (działa nawet z pendrive’a).

---

## Co potrafi

### Pisanie mapy
- **Klawiatura przede wszystkim:**
  - <kbd>Tab</kbd> tworzy temat podrzędny, <kbd>Enter</kbd> równorzędny (<kbd>Shift</kbd>+<kbd>Enter</kbd> – przed bieżącym).
  - Pisanie od razu zastępuje tekst zaznaczonego tematu.
  - Strzałki przenoszą zaznaczenie, <kbd>Spacja</kbd> zwija i rozwija gałąź, <kbd>Alt</kbd>+<kbd>↑/↓</kbd> zmienia kolejność.
- **Mysz:**
  - Przeciągnij temat na inny, a stanie się jego tematem podrzędnym. Upuść go przy krawędzi, a trafi przed lub za tamten temat.
  - Upuść główną gałąź po drugiej stronie środka, a zmieni stronę mapy.
  - Dwuklik w puste miejsce tworzy nową główną gałąź.
- **Konspekt:** mapę można pisać jak zwykłą listę z wcięciami (zakładka „Konspekt”). Działa to w obie strony, a ikony, kolory i notatki zostają zachowane.
- **Wklejanie:** wklejona lista z wcięciami, notatka Markdown albo mapa Mermaid lub PlantUML zamienia się w gałęzie.
- **Dodatki do tematu:**
  - 24 ikony, w tym priorytety 1–3 (<kbd>Ctrl</kbd>+<kbd>1…3</kbd>);
  - postęp zadania (0–100%, z paskiem postępu całej mapy);
  - notatka (podgląd po najechaniu);
  - odnośnik WWW;
  - kolor gałęzi, kształt, pogrubienie i kursywa.
- **Połączenia między tematami** (<kbd>Ctrl</kbd>+<kbd>L</kbd>): krzywe strzałki z opisem. Automatycznie wyginają się tak, żeby omijać tematy.
- **Arkusze:** wiele map w jednym pliku. Każdą gałąź można jednym kliknięciem przenieść na nowy arkusz.
- **Szukaj** (<kbd>Ctrl</kbd>+<kbd>F</kbd>) w tekstach i notatkach. Cofanie i ponawianie, kopiuj/wklej/duplikuj, autozapis i lista ostatnich map.

### Wygląd
- **5 układów:** mapa (obie strony), drzewo w prawo, drzewo w lewo, schemat organizacyjny, promieniście.
- **6 motywów:** kolorowy, pastelowy, ocean, ciemny neon, szkicownik, biznesowy.
- **Linie:** krzywe zwężające się jak gałęzie drzewa, łamane albo proste. Do tego regulacja odstępów.
- **🎤 Prezentacja** (<kbd>F5</kbd>): pełny ekran pokazuje po kolei każdą główną gałąź z płynnym przybliżeniem.
- Interfejs **PL/EN**, jasny i ciemny.

### Gotowe przykłady
Burza mózgów, plan nauki do sprawdzianu, notatka z lekcji (Układ Słoneczny), plan projektu, pomysł na grę, analiza SWOT, lektura – analiza („Mały Książę”).

## Zapis, eksport, import i druk

| Rodzaj | Formaty |
|---|---|
| **Projekt** | `.KapiMindMap` – wszystkie arkusze, widok, ikony, notatki, połączenia (JSON) |
| Obrazy | PNG (z przezroczystością), JPG, WebP, BMP, SVG – rozdzielczość 1–4×, opcjonalnie nazwa arkusza |
| Dokumenty | **PDF** (A4/A3/Letter, orientacja, wiele arkuszy, opcjonalnie czarno-biały), **Word DOCX** (obraz mapy + konspekt z nagłówkami, punktami i notatkami), **PowerPoint PPTX** (slajd z mapą + slajd dla każdej głównej gałęzi), **HTML** (mapa z przybliżaniem + rozwijany konspekt) |
| Inne programy do map myśli | **XMind** (`.xmind` – zapisuje `content.json` dla XMind 2020+ oraz `content.xml` dla XMind 8), **FreeMind / Freeplane** (`.mm`), **OPML**, **Mermaid mindmap**, **PlantUML mindmap** |
| Tekst | **Markdown** (nagłówki, listy, `[x]` zadania, notatki jako cytaty), tekst z wcięciami |
| **Druk** | 🖨️ / <kbd>Ctrl</kbd>+<kbd>P</kbd>: bieżący arkusz lub wszystkie, A4/A3/Letter, orientacja, tytuł, opcjonalnie **konspekt z notatkami** na osobnej stronie. Tryb **🖤 oszczędzania tuszu**: czarne linie i teksty, białe tło, białe tematy w czarnych ramkach, bez cieni. Widać go od razu w podglądzie. |

**Import:** `.KapiMindMap`, `.xmind` (nowy i stary format), `.mm`, `.opml`, `.mmd`, `.puml`, `.md`, `.txt`. Działa też wklejanie tekstu i przeciąganie plików na okno. Zaimportowana mapa trafia na nowy arkusz.

Wszystkie pliki powstają w przeglądarce, nic nie jest wysyłane na serwer.

## Skróty

| Klawisze | Działanie |
|---|---|
| Tab / Insert | nowy temat podrzędny |
| Enter (Shift+Enter) | nowy temat równorzędny (przed) |
| F2, pisanie | edycja tekstu (Shift+Enter – nowa linia) |
| Del | usuń temat z gałęzią |
| strzałki / Alt+↑↓ | nawigacja / zmiana kolejności |
| Spacja | zwiń / rozwiń |
| Ctrl+1…3 | priorytet |
| Ctrl+L / Ctrl+K | połączenie / odnośnik |
| Ctrl+B / Ctrl+I | pogrubienie / kursywa |
| Ctrl+C / X / V / D | kopiuj / wytnij / wklej / duplikuj |
| Ctrl+Z / Ctrl+Y | cofnij / ponów |
| Ctrl+F | szukaj |
| Ctrl+0, Ctrl+kółko | dopasuj, powiększenie |
| F5 | prezentacja |
| Ctrl+S / O / E / P | zapisz / otwórz / eksportuj / drukuj |

## Budowa

Czysty JavaScript bez bibliotek i bez kroku budowania.

- `js/util.js`: tekst, geometria, ZIP, CRC32, kompresja, pobieranie plików
- `js/model.js`: projekt, arkusze, drzewo tematów, historia, konspekt, szablony
- `js/render.js`: motywy, rozmiary, 5 układów, gałęzie, rysowanie SVG
- `js/office.js`: rasteryzacja, BMP, PDF, DOCX, PPTX, druk
- `js/editor.js`: widok, klawiatura, mysz i dotyk, przeciąganie, edycja w miejscu, schowek
- `js/io.js`: wszystkie eksporty i importy
- `js/ui.js`: menu, panel boczny, arkusze, okna, ekran startowy, prezentacja
- `js/app.js`: start, zapis i odczyt, autozapis
- `tools/test.py`: testy w Chromium (Playwright): wszystkie szablony × układy × motywy, edycja klawiaturą, przeciąganie myszą, druk czarno-biały, wszystkie eksporty, import z powrotem, otwieranie w LibreOffice
- `tools/bundle.js`: wersja w jednym pliku `dist/KapiMindMap.html`

Uruchomienie testów:

```
pip install playwright pypdf python-docx python-pptx
python -m playwright install chromium
python tools/test.py
```

## Licencja

Kod: [MIT](LICENSE). © 2026 [CappySoft.pl](https://cappysoft.pl)
