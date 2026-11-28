# Urlaubsplaner Kristen – Startpaket für Claude Code

Familie: Simon, Regina, Lars (3 J., im Mai 2027 noch 3). Wohnort Gärtringen (Flughäfen STR, FRA).

## Was hier liegt
- `docs/altes-artifact.html` – die bisherige App (Claude-Artifact „Urlaubsplaner Kristen“). Funktioniert nur in claude.ai (nutzt `window.claude.use("db")`). Dient als Vorlage für Design, Felder und Logik (Passt-Score, Fristen, Rückblick).
- `daten/*.json` – Export der bisherigen Daten (Stand 28.11.2026): `trips` (Reisen), `options` (Hotel-Angebote), `milestones` (Fristen), `history` (frühere Urlaube).
- Dieses Dokument – Kriterien und aktueller Stand.

## Ziel der neuen App
Eigenständige Web-App (läuft ohne claude.ai), Deutsch, handytauglich, schlicht. Simon und Regina sollen beide eintragen und bewerten können.
Bereiche wie im alten Artifact: Reisen · Vergleich · Fristen · Rückblick. Daten beim Start aus `daten/*.json` laden.

## Kriterien (Simon)
- Pfingsten 2027: Fenster 15.–30.05.2027 (Ferien 18.–29.05.), 10–12 Nächte, Budget ca. 5.000 € pauschal
- Herbst 2027: 30.10.–07.11.2027, 7–8 Nächte, Budget ca. 2.000 €
- K.-o.: eigener Raum für Lars · Flug ≤ ca. 5 h · Kinderbetreuung ab 3 J. (= Paarzeit) · Gym mit freien Gewichten (im Hotel oder fußläufig) · HP oder All Inclusive
- Gern direkter Meerzugang, ≥ 23 °C; Griechenland/Italien ausgeschlossen; Reginas Geburtstag 04.06. nicht Abreisetag
- Buchung gern übers Reisebüro (Euro Lloyd Sindelfingen oder LCC Limburg/Kristin)

## Aktueller Stand Pfingsten 2027 (28.11.2026)
- Entscheidung bis Mitte Dezember, Frühbucher bis 31.01.2027. Keine Optionen laufen (TUI-Optionen Africana + Riu Chiclana am 27.11. storniert).
- Favorit: TUI KIDS CLUB Riu Oliva Beach (Fuerteventura), 2 Schlafzimmer + Wohnraum, AI, Club ab 3 J. – 3.950 € ab FRA (19.–29.05.) oder 4.841 € ab STR (17.–28.05.)
- Weitere Shortlist: TUI KIDS CLUB Turan Prince (TR, STR, 4.271 €, Club ab 3) · TUI Magic Life Africana (TN, FRA, 4.896–5.284 €, MyMo Minis ab 3) · TUI BLUE Tres Vidas (Gran Canaria, STR, 12 N., 4.706 €, HP) · Iberostar Waves Gaviotas Park (Fuerteventura, FRA, 4.946 €, Club erst ab 4)
- Diese Shortlist-Angebote fehlen noch in `daten/options.json` (dort stehen nur ältere Booking.com-Hotelpreise ohne Flug) → beim Bauen als Angebote ergänzen.

## Rückblick
| Jahr | Hotel | Nächte | Preis |
|---|---|---|---|
| Nov. 2024 | Roca Nivaria, Teneriffa, HP | 14 | 3.980 € |
| Juni 2025 | Riu Palace Oasis, Maspalomas | 10 | ~4.004 € |
| Pfingsten 2026 | Riu Buenavista, Teneriffa, AI | 12 | 5.482 € |
