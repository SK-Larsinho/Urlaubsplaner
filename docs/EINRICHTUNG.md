# Einrichtung: gemeinsame Datenbank und Veröffentlichung

Dauer: etwa 15 Minuten. Danach können Simon und Regina am Handy eintragen, bewerten und Favoriten setzen, und beide sehen sofort dasselbe.

## 1. Supabase-Projekt anlegen (kostenlos)

1. Auf <https://supabase.com> mit GitHub oder E-Mail registrieren.
2. **New project** → Name z. B. `urlaubsplaner`, ein Datenbank-Passwort vergeben (wird für die App nicht gebraucht), Region **Central EU (Frankfurt)** → **Create**.
3. Warten, bis das Projekt bereit ist (1–2 Minuten).

## 2. Tabellen und Startdaten anlegen

1. Datei [`supabase/setup.sql`](../supabase/setup.sql) öffnen und oben bei `members` die beiden Platzhalter durch eure echten E-Mail-Adressen ersetzen:
   ```sql
   (lower('SIMON@BEISPIEL.DE'),  'Simon'),
   (lower('REGINA@BEISPIEL.DE'), 'Regina')
   ```
2. In Supabase links **SQL Editor** → **New query**, den ganzen Inhalt einfügen, **Run**.
   Es sollte „Success“ erscheinen. Das Skript darf mehrfach laufen, vorhandene Einträge bleiben erhalten.

Später jemanden hinzufügen: im SQL Editor
`insert into members (email, name) values ('neu@example.de', 'Name');`

## 3. App veröffentlichen (GitHub Pages)

1. Im Repo auf GitHub: **Settings → Pages** → Source **Deploy from a branch**, Branch **main**, Ordner **/ (root)** → **Save**.
2. Nach 1–2 Minuten steht oben die Adresse, z. B. `https://sk-larsinho.github.io/Urlaubsplaner/`.

Hinweis: GitHub Pages ist für private Repos nur mit einem bezahlten GitHub-Tarif verfügbar. Ist das Repo privat, gibt es zwei Wege: das Repo öffentlich machen (eure Daten liegen dann trotzdem geschützt in Supabase, nur `daten/*.json` mit den Startdaten wäre öffentlich lesbar) oder einen anderen kostenlosen Dienst wie Netlify oder Cloudflare Pages nehmen.

## 4. Anmelde-Link erlauben

In Supabase **Authentication → URL Configuration**:
- **Site URL**: eure App-Adresse aus Schritt 3, z. B. `https://sk-larsinho.github.io/Urlaubsplaner/`
- unter **Redirect URLs** dieselbe Adresse noch einmal hinzufügen.

## 5. App mit der Datenbank verbinden

1. In Supabase **Project Settings → API** (bzw. **Data API**) zwei Werte kopieren:
   - **Project URL** (z. B. `https://abcd1234.supabase.co`)
   - **anon public** Key (langer Text, beginnt mit `eyJ…`)
2. Diese beiden Werte in [`config.js`](../config.js) eintragen (oder an Claude schicken, dann werden sie eingetragen).

Der **anon**-Schlüssel ist dafür gedacht, im Browser zu stehen. Die Daten schützen die Zugriffsregeln aus `setup.sql`: Nur angemeldete E-Mails aus `members` sehen oder ändern etwas. Den **service_role**-Schlüssel niemals in die App oder ins Repo schreiben.

## 6. Loslegen

App-Adresse am Handy öffnen → E-Mail eingeben → Link in der Mail antippen → fertig.
Tipp: Im Browser-Menü „Zum Home-Bildschirm“ wählen, dann startet die App wie eine normale App.

## Gut zu wissen

- Ohne Einträge in `config.js` zeigt die App eine **Vorschau** mit den Daten aus `daten/*.json`, nur zum Lesen.
- `daten/*.json` sind nur die **Startdaten**. Nach der Einrichtung ist die Supabase-Datenbank maßgeblich, Änderungen landen nicht mehr in den JSON-Dateien.
- Supabase pausiert kostenlose Projekte nach 7 Tagen ganz ohne Nutzung. Dann im Supabase-Dashboard auf **Restore** klicken, die Daten bleiben erhalten.
- Die Startdaten neu erzeugen (nach Änderungen an `daten/*.json`): `node tools/setup-sql.mjs`.
