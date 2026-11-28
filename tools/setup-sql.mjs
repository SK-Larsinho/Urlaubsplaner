// Erzeugt supabase/setup.sql aus daten/*.json.  Aufruf: node tools/setup-sql.mjs
import { readFileSync, writeFileSync } from "node:fs";
const colls = ["trips", "options", "milestones", "history"];
const q = s => "'" + String(s).replace(/'/g, "''") + "'";
let rows = [];
for (const c of colls) for (const d of JSON.parse(readFileSync(`daten/${c}.json`, "utf8"))) {
  const { id, ...data } = d;
  rows.push(`  (${q(c)}, ${q(id)}, ${q(JSON.stringify(data))}::jsonb)`);
}
const sql = `-- Urlaubsplaner Kristen: Einrichtung der gemeinsamen Datenbank in Supabase.
-- In Supabase unter „SQL Editor“ → „New query“ komplett einfügen und „Run“ drücken.
-- Vorher unten bei „members“ eure beiden E-Mail-Adressen eintragen.
-- Das Skript kann gefahrlos mehrfach laufen: bestehende Einträge werden nicht überschrieben.

-- 1) Wer darf rein (nur diese E-Mails sehen und ändern Daten)
create table if not exists public.members (
  email text primary key,
  name  text not null
);
insert into public.members (email, name) values
  (lower('SIMON@BEISPIEL.DE'),  'Simon'),
  (lower('REGINA@BEISPIEL.DE'), 'Regina')
on conflict (email) do update set name = excluded.name;

-- 2) Alle Daten (Reisen, Angebote, Fristen, Rückblick) als JSON-Dokumente
create table if not exists public.docs (
  collection text not null check (collection in ('trips','options','milestones','history')),
  id         text not null,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text,
  primary key (collection, id)
);

create or replace function public.touch_docs() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists docs_touch on public.docs;
create trigger docs_touch before insert or update on public.docs for each row execute function public.touch_docs();

-- 3) Zugriffsregeln: nur angemeldete Mitglieder
create or replace function public.is_member() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where email = lower(auth.jwt() ->> 'email'));
$$;

alter table public.members enable row level security;
alter table public.docs    enable row level security;

drop policy if exists "members: eigene Zeile lesen" on public.members;
create policy "members: eigene Zeile lesen" on public.members for select to authenticated
  using (email = lower(auth.jwt() ->> 'email'));

drop policy if exists "docs: Mitglieder lesen"   on public.docs;
drop policy if exists "docs: Mitglieder anlegen" on public.docs;
drop policy if exists "docs: Mitglieder ändern"  on public.docs;
drop policy if exists "docs: Mitglieder löschen" on public.docs;
create policy "docs: Mitglieder lesen"   on public.docs for select to authenticated using (public.is_member());
create policy "docs: Mitglieder anlegen" on public.docs for insert to authenticated with check (public.is_member());
create policy "docs: Mitglieder ändern"  on public.docs for update to authenticated using (public.is_member()) with check (public.is_member());
create policy "docs: Mitglieder löschen" on public.docs for delete to authenticated using (public.is_member());

-- 4) Live-Aktualisierung, damit Simon und Regina Änderungen sofort sehen
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'docs') then
    alter publication supabase_realtime add table public.docs;
  end if;
end $$;

-- 5) Startdaten (Stand 28.11.2026, aus daten/*.json inkl. Shortlist aus PROJEKT.md)
insert into public.docs (collection, id, data) values
${rows.join(",\n")}
on conflict (collection, id) do nothing;
`;
writeFileSync("supabase/setup.sql", sql);
console.log(rows.length + " Datensätze → supabase/setup.sql");
