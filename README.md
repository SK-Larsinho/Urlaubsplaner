# Urlaubsplaner Kristen

Web-App für die Urlaubsplanung von Simon, Regina und Lars. Deutsch, fürs Handy gemacht, läuft ohne claude.ai.

**Bereiche**
- **Reisen**: Pfingsten 2027, Herbst 2027 usw. mit Zeitraum, Nächten, Budget, Status und Countdown.
- **Vergleich**: Hotel-Angebote je Reise mit Passt-Score (Verpflegung, Gym mit Freihanteln, Kinderclub ab Alter, Familienzimmer, Nächte, Budget, Flugzeit, Flughafen). Ein Favorit je Reise, Sterne-Wertung getrennt für Simon und Regina.
- **Fristen**: Frühbucher-Ende, Entscheidungen, Ausweise usw., farbig nach Dringlichkeit.
- **Rückblick**: frühere Familienurlaube als Maßstab.

**Technik**
- Reines HTML/CSS/JavaScript ohne Build (`index.html`, `style.css`, `app.js`), Design aus dem alten Artifact (`docs/altes-artifact.html`).
- Gemeinsame Daten in Supabase (Anmeldung per E-Mail-Link). Einrichtung: [docs/EINRICHTUNG.md](docs/EINRICHTUNG.md).
- Ohne Datenbank: Vorschau mit den Startdaten aus `daten/*.json` (nur lesen).

**Lokal ansehen**: `python3 -m http.server` im Repo-Ordner, dann <http://localhost:8000>.

Kriterien und Stand der Planung: [PROJEKT.md](PROJEKT.md).
