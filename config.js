// Zugangsdaten der gemeinsamen Supabase-Datenbank.
// Beides steht in Supabase unter „Project Settings → API“.
// Der „anon public“-Schlüssel ist dafür gedacht, im Browser zu stehen. Den „service_role“-Schlüssel NIE hier eintragen.
// Solange beides leer ist, zeigt die App die Daten aus daten/*.json nur zum Lesen an.
window.URLAUB_CONFIG = {
  supabaseUrl: "",
  supabaseAnonKey: ""
};
