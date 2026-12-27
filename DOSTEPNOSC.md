# Dostępność – CappyMindMap

Cel: WCAG 2.2, poziom AA. Wzorzec: cappy-a11y v1.
Ostatni przegląd: 2026-12-27 (axe-core w Chrome, klawiatura sprawdzona skryptem, szerokość 320 px czyli powiększenie 400%, zwiększone odstępy tekstu, ograniczony ruch, czytanie kodu).
Czytnik ekranu (NVDA) i test ręczny: jeszcze nie wykonane.

Błędy WCAG w axe przed i po poprawkach: 62 → 0. Liczone łącznie na wszystkich sprawdzonych ekranach, po polsku i angielsku, przy 1280 i 320 px. Test automatyczny wykrywa tylko część problemów.

## Spełnione

- [x] Język strony zmienia się razem z przełącznikiem PL/EN (3.1.1)
- [x] Link „Przejdź do treści”, `<main>`, nagłówek główny i tytuł strony z nazwą ekranu (1.3.1, 2.4.1, 2.4.2)
- [x] Po przerysowaniu ekranu fokus klawiatury zostaje na miejscu, a po zmianie ekranu przechodzi na treść (2.4.3)
- [x] Kontrast tekstu co najmniej 4,5 : 1 na sprawdzonych ekranach (1.4.3)
- [x] Szerokość 320 px (powiększenie 400%) i zwiększone odstępy tekstu bez przewijania strony w bok (1.4.10, 1.4.12)
- [x] Mapa działa z klawiatury, a Esc i potem Tab wychodzi z niej (2.1.1, 2.1.2)
- [x] Pisanie od razu na temacie i inne klawisze działają tylko wtedy, gdy fokus jest na mapie (2.1.4)
- [x] Zaznaczony temat jest ogłaszany: tekst, temat nadrzędny, liczba podrzędnych (4.1.3)
- [x] Całą mapę można przeczytać i zmienić jako tekst w karcie „Konspekt” (1.1.1, 2.5.7)
- [x] Menu działa jak w programie: Enter, strzałki, Esc (2.1.1)
- [x] Okna mają nazwę, zatrzymują w sobie fokus i oddają go po zamknięciu (2.4.3, 4.1.2)
- [x] Komunikaty są ogłaszane (4.1.3)
- [x] Animacje wyłącza ustawienie systemu „ogranicz ruch” (2.3.3)

## Do zrobienia

- [ ] Test z NVDA i ręczny test klawiaturą.

## Znane ograniczenia

- Wygląd mapy (kolory, kształty, położenie) nie jest opisywany słowami.
- Wspólna praca na żywo nie była sprawdzana z czytnikiem ekranu.

## Zgłaszanie problemów

Problemy z dostępnością: zakładka Issues w tym repozytorium albo kontakt przez cappysoft.pl.
