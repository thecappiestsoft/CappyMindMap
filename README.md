# 🧠 CappyMindMap

🌐 **Opis, zrzuty ekranu i wskazówki dla nauczycieli:** [CappyMindMap na CappySoft.pl](https://cappysoft.pl/2026/12/18/cappymindmap/)

**Mapy myśli w przeglądarce do nauki, notatek, burzy mózgów i planowania.** Wpisujesz pomysły, a mapa sama się układa: <kbd>Tab</kbd> dodaje gałąź, <kbd>Enter</kbd> dodaje kolejny pomysł. Program działa bez instalacji i bez internetu (internet jest potrzebny tylko do wspólnej pracy na żywo), a pliki zostają na Twoim komputerze.

👉 **Uruchom:** otwórz `index.html` albo jednoplikową wersję `dist/CappyMindMap.html` (działa nawet z pendrive’a).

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

### 👥 Wspólna praca na żywo (bez przechowywania danych)
- **👥 Razem → Utwórz pokój** tworzy link. Kto go otworzy, widzi mapę i każdą zmianę na bieżąco: nowe tematy, teksty, kolory, ikony, połączenia i arkusze. Świetne do burzy mózgów w grupie albo wspólnej notatki z lekcji.
- **🙂 Kim jestem**: imię i kolor zapisują się **tylko w tej przeglądarce**, nie ma kont ani haseł. Inni widzą Cię w pasku, a temat, który masz zaznaczony, ma ramkę z Twoim imieniem. W panelu tematu widać, kto ostatnio go zmienił.
- **Kod i QR**: w tym samym oknie jest kod QR z linkiem, a „Pokaż krótki kod” daje kod w rodzaju `K7MX-4QTR` do wpisania w 👥 Razem. Krótki kod działa, dopóki otwarta jest karta, która go pokazuje; link działa jak dawniej. Kto zna kod, może edytować mapę, więc po zebraniu grupy można go wyłączyć. Kod podaje link przez zaszyfrowany pokój [CappyRoom](https://github.com/thecappiestsoft/CappyRoom) (`js/kapi-room.js`, kopia modułu, nie zmieniać tutaj).
- **Nic nie jest przechowywane na serwerze.** Program działa jako zwykła strona (np. GitHub Pages):
  - Dane idą **bezpośrednio między przeglądarkami** (WebRTC) i są szyfrowane (AES-GCM) kluczem z części linku po `#`, której przeglądarka nigdy nie wysyła do serwera.
  - Do zestawienia połączenia służą publiczne brokery MQTT przez szyfrowany WebSocket (`broker.emqx.io`, `broker.hivemq.com`). Dostają wyłącznie zaszyfrowane wiadomości, bez zatrzymywania (QoS 0, bez `retain`).
  - Gdy sieć (np. szkolna) blokuje połączenie bezpośrednie, te same zaszyfrowane wiadomości idą przez broker. W oknie współpracy widać wtedy „przez przekaźnik”.
  - Zamiast publicznych brokerów można wpisać własne w ustawieniach przeglądarki: `localStorage['kapimindmap.prefs'].brokers`.
- Zmiany łączą się bez konfliktów: każdy temat, jego miejsce w drzewie, kolejność podtematów, połączenie i arkusz ma własną wersję. Dwie osoby mogą naraz dopisywać tematy do tej samej gałęzi, a zmiana tekstu u jednej i przeniesienie tematu u drugiej łączą się w jedno. Przy tym samym polu wygrywa późniejsza zmiana.
- Zwijanie gałęzi, przybliżenie i oglądany arkusz są osobiste, więc nie przeszkadzają innym. Pisanie tekstu nie jest przerywane cudzymi zmianami.
- Ctrl+Z cofa tylko Twoje zmiany. Po odświeżeniu strony wracasz do pokoju.
- Mapa zostaje tylko na urządzeniach uczestników (autozapis). Warto zapisać ją też do pliku 💾.
- **Kto ma link, może edytować mapę.** Wysyłaj go tylko swojej grupie.

### Gotowe przykłady
Burza mózgów, plan nauki do sprawdzianu, notatka z lekcji (Układ Słoneczny), plan projektu, pomysł na grę, analiza SWOT, lektura – analiza („Mały Książę”).

## Zapis, eksport, import i druk

| Rodzaj | Formaty |
|---|---|
| **Projekt** | `.CappyMindMap` – wszystkie arkusze, widok, ikony, notatki, połączenia (JSON) |
| Obrazy | PNG (z przezroczystością), JPG, WebP, BMP, SVG – rozdzielczość 1–4×, opcjonalnie nazwa arkusza |
| Dokumenty | **PDF** (A4/A3/Letter, orientacja, wiele arkuszy, opcjonalnie czarno-biały), **Word DOCX** (obraz mapy + konspekt z nagłówkami, punktami i notatkami), **PowerPoint PPTX** (slajd z mapą + slajd dla każdej głównej gałęzi), **HTML** (mapa z przybliżaniem + rozwijany konspekt) |
| Inne programy do map myśli | **XMind** (`.xmind` – zapisuje `content.json` dla XMind 2020+ oraz `content.xml` dla XMind 8), **FreeMind / Freeplane** (`.mm`), **OPML**, **Mermaid mindmap**, **PlantUML mindmap** |
| Tekst | **Markdown** (nagłówki, listy, `[x]` zadania, notatki jako cytaty), tekst z wcięciami |
| **Druk** | 🖨️ / <kbd>Ctrl</kbd>+<kbd>P</kbd>: bieżący arkusz lub wszystkie, A4/A3/Letter, orientacja, tytuł, opcjonalnie **konspekt z notatkami** na osobnej stronie. Tryb **🖤 oszczędzania tuszu**: czarne linie i teksty, białe tło, białe tematy w czarnych ramkach, bez cieni. Widać go od razu w podglądzie. |

**Import:** `.CappyMindMap`, `.xmind` (nowy i stary format), `.mm`, `.opml`, `.mmd`, `.puml`, `.md`, `.txt`. Działa też wklejanie tekstu i przeciąganie plików na okno. Zaimportowana mapa trafia na nowy arkusz.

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

- `js/kapi-office.js`: wspólny moduł CappyOffice (DOCX, PDF, PPTX, XLSX, ZIP, BMP, druk); nie zmieniać w aplikacji
- `js/util.js`: tekst, geometria, pobieranie plików
- `js/model.js`: projekt, arkusze, drzewo tematów, historia, konspekt, szablony
- `js/render.js`: motywy, rozmiary, 5 układów, gałęzie, rysowanie SVG
- `js/office.js`: podłączenie CappyOffice do aplikacji
- `js/editor.js`: widok, klawiatura, mysz i dotyk, przeciąganie, edycja w miejscu, schowek
- `js/io.js`: wszystkie eksporty i importy
- `js/collab.js`: „kim jestem”, wersje zmian (LWW) dla drzewa tematów, szyfrowanie, minimalny klient MQTT przez WebSocket, WebRTC, uczestnicy i ich zaznaczenia
- `js/ui.js`: menu, panel boczny, arkusze, okna, ekran startowy, prezentacja, okno wspólnej pracy
- `js/app.js`: start, zapis i odczyt, autozapis
- `tools/test.py`: testy w Chromium (Playwright): wszystkie szablony × układy × motywy, edycja klawiaturą, przeciąganie myszą, druk czarno-biały, wszystkie eksporty, import z powrotem, otwieranie w LibreOffice, wspólna praca dwóch przeglądarek (WebRTC i tryb przekaźnika, jednoczesne zmiany tej samej gałęzi, cofanie, pisanie w trakcie cudzych zmian, powrót po odświeżeniu) z lokalnym brokerem `tools/mqtt_broker.py`
- `tools/safe-test.js` (`node tools/safe-test.js`, Chrome albo Edge): dane z pliku, importu, pamięci przeglądarki, adresu i od współpracujących osób nie mogą stać się kodem
- `tools/bundle.js`: wersja w jednym pliku `dist/CappyMindMap.html`

Uruchomienie testów:

```
pip install playwright pypdf python-docx python-pptx
python -m playwright install chromium
python tools/test.py
```

## Źródła

- OASIS, *MQTT Version 3.1.1*, 2014; W3C, *WebRTC: Real-Time Communication in Browsers*; W3C, *Web Cryptography API* (AES-GCM).

## Program na Windows, macOS i Linux

Gotowe wersje, które działają bez internetu i przeglądarki, są w [wydaniach](https://github.com/thecappiestsoft/CappyMindMap/releases/latest). Nie mają płatnego podpisu, więc przy pierwszym uruchomieniu system pokaże ostrzeżenie.

Buduje je GitHub Actions z folderu [`desktop/`](desktop): podnieś wersję w `desktop/package.json`, scal zmianę i dodaj tag z tym samym numerem, np. `v1.0.1`. Paczki trafią do szkicu wydania.

## Licencja

Kod: [MIT](LICENSE). © 2026 [CappySoft.pl](https://cappysoft.pl)

Test kodu i QR: `node tools/code-test.js` (Chrome albo Edge).
