(() => {
"use strict";
/* Urlaubsplaner Kristen – eigenständige Web-App.
   Daten: gemeinsame Supabase-Datenbank (Tabelle "docs"), sonst Vorschau aus daten/*.json (nur lesen). */

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "text") e.textContent = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
};
const eur = n => (n == null || n === "" || isNaN(n)) ? "–" : new Intl.NumberFormat("de-DE", {style:"currency", currency:"EUR", maximumFractionDigits:0}).format(n);
const fmtD = s => { if (!s) return "–"; const d = new Date(s + "T12:00:00"); return d.toLocaleDateString("de-DE", {day:"2-digit", month:"2-digit", year:"numeric"}); };
const localISO = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const daysUntil = s => Math.round((new Date(s + "T12:00:00") - new Date(localISO() + "T12:00:00")) / 864e5);
const hours = h => String(h).replace(".", ",") + " h";

const BOARD = {AI:"All Inclusive", HP:"Halbpension", VP:"Vollpension", F:"Frühstück", UF:"ohne Verpflegung"};
const GYM = {frei:"Gym mit Freihanteln", hotel:"Gym im Hotel (klein)", fuss:"Gym fußläufig", keins:"kein Gym"};
const KIDS = ["kaum", "etwas", "gut", "top"];
const STATUS = {ideen:"Ideen sammeln", angebote:"Angebote vergleichen", gebucht:"Gebucht"};
const AIRPORTS = {STR:"Stuttgart (STR)", FRA:"Frankfurt (FRA)", MUC:"München (MUC)", FKB:"Karlsruhe/Baden-Baden (FKB)", ZRH:"Zürich (ZRH)"};
const COLLS = ["trips", "options", "milestones", "history"];

const state = { trips: [], options: [], milestones: [], history: [], me: null, view: "reisen", trip: null, editing: null, canWrite: false, loaded: false, mode: "demo", sb: null, session: null };

/* ---------- Passt-Score (Simons Kriterien) ----------
   Jeder Punkt: grün = 2, gelb = 1, rot = 0. Blaue Infos (Flughafen) zählen nicht. */
function fit(o, t) {
  const c = [];
  const b = o.board;
  c.push(b === "AI" || b === "HP" || b === "VP" ? ["ok", BOARD[b]] : b ? ["bad", BOARD[b] || b] : ["warn", "Verpflegung ?"]);
  c.push(o.gym === "frei" ? ["ok", GYM.frei] : o.gym === "fuss" ? ["ok", GYM.fuss] : o.gym === "hotel" ? ["warn", GYM.hotel] : o.gym === "keins" ? ["bad", GYM.keins] : ["warn", "Gym ?"]);
  const age = t && t.larsAge != null && t.larsAge !== "" ? Number(t.larsAge) : 3;
  const ca = o.clubAge == null || o.clubAge === "" ? null : Number(o.clubAge);
  c.push(ca == null ? ["warn", "Kinderclub ab ?"] : ca <= age ? ["ok", "Kinderclub ab " + ca + " J."] : ["bad", "Kinderclub erst ab " + ca + " J."]);
  const k = o.kids == null || o.kids === "" ? null : Number(o.kids);
  c.push(k == null ? ["warn", "Für Lars ?"] : k >= 2 ? ["ok", "Für Lars: " + KIDS[k]] : ["bad", "Für Lars: " + KIDS[k]]);
  c.push(o.familyRoom ? ["ok", "Familienzimmer"] : ["warn", "Familienzimmer ?"]);
  if (t) {
    const n = Number(o.nights);
    if (n) c.push(n >= (t.nightsMin || 0) && n <= (t.nightsMax || 99) ? ["ok", n + " Nächte"] : ["warn", n + " Nächte"]);
    if (o.price && t.budget) { const r = o.price / t.budget; c.push(r <= 1 ? ["ok", "im Budget"] : r <= 1.1 ? ["warn", "+" + eur(o.price - t.budget) + " über Budget"] : ["bad", "+" + eur(o.price - t.budget) + " über Budget"]); }
  }
  if (o.flightH) { const lbl = "Flug " + (o.flightEst ? "ca. " : "") + hours(o.flightH); c.push(o.flightH <= 5 ? ["ok", lbl] : ["warn", lbl]); }
  const scored = c.slice();
  if (o.airport) c.push(["info", "ab " + o.airport]);
  const score = scored.reduce((s, [v]) => s + (v === "ok" ? 2 : v === "warn" ? 1 : 0), 0);
  return { chips: c, score, max: scored.length * 2 };
}

/* ---------- Status ---------- */
function setStatus(msg, kind) { const s = $("#status"); s.hidden = !msg; s.replaceChildren(); if (msg) s.append(msg); if (kind) s.dataset.kind = kind; else delete s.dataset.kind; }

/* ---------- Daten ---------- */
const strip = o => { const c = {...o}; delete c.id; return c; };
const newId = p => p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function applyLocal(coll, id, data) {
  const list = state[coll], i = list.findIndex(x => x.id === id);
  if (data == null) { if (i >= 0) list.splice(i, 1); }
  else if (i >= 0) list[i] = {id, ...data}; else list.push({id, ...data});
}
async function save(coll, id, data) {
  if (state.mode !== "live" || !state.canWrite) { setStatus("In der Vorschau wird nichts gespeichert.", "warn"); return false; }
  const { error } = await state.sb.from("docs").upsert({collection: coll, id, data, updated_by: state.me});
  if (error) { setStatus("Nicht gespeichert: " + error.message + ". Bitte nochmal versuchen.", "warn"); return false; }
  applyLocal(coll, id, data); render(); return true;
}
async function remove(coll, id) {
  if (state.mode !== "live" || !state.canWrite) return false;
  if (!confirmDelete()) return false;
  const { error } = await state.sb.from("docs").delete().match({collection: coll, id});
  if (error) { setStatus("Löschen hat nicht geklappt: " + error.message, "warn"); return false; }
  applyLocal(coll, id, null); return true;
}
// Zweistufiges Löschen ohne Browser-Dialog: erster Klick fragt nach, zweiter löscht.
let armed = null;
function confirmDelete() { const now = Date.now(); if (armed && now - armed < 4000) { armed = null; return true; } armed = now; setStatus("Zum Löschen bitte noch einmal tippen.", "warn"); return false; }

async function loadDemo() {
  try {
    const res = await Promise.all(COLLS.map(c => fetch("daten/" + c + ".json", {cache: "no-cache"}).then(r => { if (!r.ok) throw new Error(c); return r.json(); })));
    COLLS.forEach((c, i) => state[c] = res[i]);
  } catch (e) {
    setStatus("Die Daten aus daten/ ließen sich nicht laden. Die App muss über einen Webserver laufen (z. B. GitHub Pages), nicht als Datei.", "warn");
  }
  state.loaded = true; render();
}
async function loadLive() {
  const { data, error } = await state.sb.from("docs").select("collection,id,data");
  if (error) { setStatus("Die Daten lassen sich gerade nicht laden (" + error.message + ").", "warn"); return; }
  for (const c of COLLS) state[c] = [];
  for (const r of data) if (state[r.collection]) state[r.collection].push({id: r.id, ...r.data});
  state.loaded = true;
  if (!state.editing) render();
}
let reloadTimer = null;
function subscribeLive() {
  state.sb.channel("docs-live")
    .on("postgres_changes", {event: "*", schema: "public", table: "docs"}, () => { clearTimeout(reloadTimer); reloadTimer = setTimeout(loadLive, 300); })
    .subscribe();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) loadLive(); });
}

/* ---------- Anmeldung ---------- */
function renderWho() {
  const w = $("#who"); w.replaceChildren();
  if (state.mode === "live" && state.session) {
    w.append(el("span", {text: state.me ? "Angemeldet als " + state.me : state.session.user.email}),
      el("button", {class:"btn small ghost", onclick: async () => { await state.sb.auth.signOut(); location.reload(); }}, "Abmelden"));
  } else if (state.mode === "demo") w.append(el("span", {class:"status", text:"Vorschau"}));
}
function renderLogin() {
  const msg = el("p", {class:"sub", "aria-live":"polite"});
  const f = el("form", {class:"login"},
    el("h2", {text:"Anmelden"}),
    el("p", {class:"sub", text:"Gib deine E-Mail ein. Du bekommst einen Link, mit dem du direkt angemeldet bist. Ein Passwort gibt es nicht."}),
    el("label", {}, "E-Mail", el("input", {type:"email", name:"email", required:true, autocomplete:"email", inputmode:"email"})),
    el("div", {class:"row"}, el("button", {class:"btn", type:"submit"}, "Anmelde-Link schicken")),
    msg);
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const email = new FormData(f).get("email").trim().toLowerCase();
    msg.textContent = "Wird gesendet …";
    const { error } = await state.sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
    msg.textContent = error ? "Hat nicht geklappt: " + error.message : "Link ist unterwegs. Öffne die E-Mail auf diesem Gerät und tippe auf den Link.";
  });
  return f;
}

/* ---------- Ansichten ---------- */
function render() {
  renderWho();
  const needLogin = state.mode === "live" && !state.session;
  $("#nav").hidden = needLogin;
  for (const b of document.querySelectorAll("#nav button")) b.setAttribute("aria-pressed", b.dataset.view === state.view ? "true" : "false");
  const v = $("#view"); v.replaceChildren();
  if (needLogin) { v.append(renderLogin()); return; }
  if (!state.loaded) { v.append(el("div", {class:"empty"}, "Lade eure Reisen …")); return; }
  const views = { reisen: renderTrips, vergleich: renderCompare, fristen: renderMilestones, rueckblick: renderHistory };
  v.append(views[state.view]());
}
const tripsSorted = () => [...state.trips].sort((a, b) => (a.start || "").localeCompare(b.start || ""));
const curTrip = () => state.trips.find(t => t.id === state.trip) || tripsSorted().find(t => !t.start || daysUntil(t.end || t.start) >= 0) || tripsSorted()[0];
const favOf = t => t && t.favorite ? state.options.find(o => o.id === t.favorite && o.tripId === t.id) : null;

function nextMilestone(tid) {
  return state.milestones.filter(m => m.tripId === tid && !m.done).sort((a, b) => (a.date || "9").localeCompare(b.date || "9"))[0];
}
function renderTrips() {
  const box = el("div", {class:"offers"});
  if (!state.trips.length) box.append(el("div", {class:"empty"}, "Noch keine Reise angelegt. Lege die erste an, z. B. „Pfingsten 2027“."));
  for (const t of tripsSorted()) {
    const opts = state.options.filter(o => o.tripId === t.id);
    const best = opts.map(o => ({o, f: fit(o, t)})).sort((a, b) => b.f.score - a.f.score)[0];
    const fav = favOf(t);
    const nm = nextMilestone(t.id);
    const d = t.start ? daysUntil(t.start) : null;
    box.append(el("article", {class:"pass"},
      el("div", {class:"pass-main"},
        el("div", {class:"row"}, el("h2", {text:t.name}), el("span", {class:"status", "data-s":t.status || "ideen", text:STATUS[t.status || "ideen"]})),
        el("div", {class:"facts num"},
          el("div", {}, el("span", {class:"lbl", text:"Zeitraum"}), el("b", {text:fmtD(t.start) + " – " + fmtD(t.end)})),
          el("div", {}, el("span", {class:"lbl", text:"Dauer"}), el("b", {text:(t.nightsMin || "?") + "–" + (t.nightsMax || "?") + " Nächte"})),
          el("div", {}, el("span", {class:"lbl", text:"Budget"}), el("b", {text:eur(t.budget)})),
          el("div", {}, el("span", {class:"lbl", text:"Angebote"}), el("b", {text:String(opts.length)}))),
        nm ? el("div", {class:"note", "data-kind": nm.date && daysUntil(nm.date) <= 14 ? "warn" : null}, el("b", {text:"Nächste Frist: "}), (nm.date ? fmtD(nm.date) + " · " : "") + nm.title) : null,
        fav ? el("div", {}, el("span", {class:"favtag", text:"★ Favorit "}), el("b", {text:fav.hotel}), el("span", {class:"sub num", text:" · " + [fav.airport, eur(fav.price)].filter(Boolean).join(" · ")})) : null,
        best && (!fav || best.f.score > fit(fav, t).score) ? el("div", {class:"sub"}, "Beste Passung: ", el("b", {text:best.o.hotel}), " (" + best.f.score + "/" + best.f.max + ")") : null,
        t.notes ? el("div", {class:"sub", text:t.notes}) : null,
        el("div", {class:"row"},
          el("button", {class:"btn small", onclick:() => { state.trip = t.id; go("vergleich"); }}, "Angebote ansehen"),
          state.canWrite ? el("button", {class:"btn small ghost", onclick:() => { state.editing = {kind:"trip", data:t}; render(); }}, "Bearbeiten") : null)),
      el("div", {class:"pass-stub"},
        el("span", {class:"lbl", text: d == null ? "" : d >= 0 ? "noch" : "vorbei"}),
        el("span", {class:"big num", text: d == null ? "–" : Math.abs(d)}),
        el("span", {class:"sub", text:"Tage"}))));
  }
  if (state.editing && state.editing.kind === "trip") box.append(tripForm(state.editing.data));
  else if (state.canWrite) box.append(el("div", {}, el("button", {class:"btn ghost", onclick:() => { state.editing = {kind:"trip", data:{}}; render(); }}, "+ Reise anlegen")));
  return box;
}
function field(lbl, name, val, type = "text", extra = {}) {
  return el("label", {class: extra.full ? "full" : null}, lbl, el("input", {name, type, value: val ?? "", step: extra.step, placeholder: extra.ph, inputmode: extra.im, min: extra.min}));
}
function select(lbl, name, val, opts) {
  const s = el("select", {name}, el("option", {value:"", text:"–"}), ...Object.entries(opts).map(([k, v]) => el("option", {value:k, text:v})));
  s.value = val ?? ""; return el("label", {}, lbl, s);
}
function formButtons(onDelete) {
  return el("div", {class:"row full"}, el("button", {class:"btn", type:"submit"}, "Speichern"),
    el("button", {class:"btn ghost", type:"button", onclick:() => { state.editing = null; render(); }}, "Abbrechen"),
    onDelete ? el("button", {class:"btn danger", type:"button", onclick:onDelete}, "Löschen") : null);
}
function tripForm(t) {
  const f = el("form", {class:"panel"},
    el("h3", {class:"full", text: t.id ? "Reise bearbeiten" : "Neue Reise"}),
    field("Name", "name", t.name, "text", {full:true, ph:"z. B. Pfingsten 2027"}),
    field("Frühester Abflug", "start", t.start, "date"), field("Spätester Rückflug", "end", t.end, "date"),
    field("Nächte min.", "nightsMin", t.nightsMin, "number", {im:"numeric"}), field("Nächte max.", "nightsMax", t.nightsMax, "number", {im:"numeric"}),
    field("Budget gesamt (€)", "budget", t.budget, "number", {im:"numeric"}),
    field("Alter Lars bei Reise", "larsAge", t.larsAge ?? 3, "number", {im:"numeric", min:"0"}),
    select("Status", "status", t.status, STATUS),
    el("label", {class:"full"}, "Notizen", el("textarea", {name:"notes", rows:"2"}, t.notes || "")),
    formButtons(t.id ? async () => { if (await remove("trips", t.id)) { state.editing = null; render(); } } : null));
  f.addEventListener("submit", async e => {
    e.preventDefault(); const fd = new FormData(f); const n = k => fd.get(k) === "" ? null : Number(fd.get(k));
    const data = {...strip(t), name: fd.get("name") || "Neue Reise", start: fd.get("start") || null, end: fd.get("end") || null, nightsMin: n("nightsMin"), nightsMax: n("nightsMax"), budget: n("budget"), larsAge: n("larsAge"), status: fd.get("status") || "ideen", notes: fd.get("notes") || ""};
    if (await save("trips", t.id || newId("t"), data)) { state.editing = null; render(); }
  });
  return f;
}

function tripPicker() {
  const s = el("select", {id:"trip-pick", "aria-label":"Reise wählen", onchange: e => { state.trip = e.target.value; state.editing = null; render(); }}, ...tripsSorted().map(t => el("option", {value:t.id, text:t.name})));
  const ct = curTrip(); if (ct) s.value = ct.id; return s;
}
function renderCompare() {
  const box = el("div", {class:"offers"});
  const t = curTrip();
  if (!t) return el("div", {class:"empty"}, "Lege zuerst unter „Reisen“ eine Reise an.");
  box.append(el("div", {class:"row"}, tripPicker(), el("span", {class:"sub num", text: "Budget " + eur(t.budget) + " · " + (t.nightsMin || "?") + "–" + (t.nightsMax || "?") + " Nächte · Lars " + (t.larsAge ?? 3) + " J."})));
  const opts = state.options.filter(o => o.tripId === t.id).map(o => ({o, f: fit(o, t)}))
    .sort((a, b) => (b.o.id === t.favorite) - (a.o.id === t.favorite) || b.f.score - a.f.score || (a.o.price || 9e9) - (b.o.price || 9e9));
  if (!opts.length) box.append(el("div", {class:"empty"}, "Noch keine Angebote für " + t.name + ". Trag ein Angebot vom Reisebüro ein."));
  else box.append(el("p", {class:"sub", text: opts.length + " Angebote, sortiert nach Passt-Score. Grün = passt (2 Punkte), Gelb = offen oder knapp (1), Rot = passt nicht (0)."}));
  if (state.editing && state.editing.kind === "offer" && !state.editing.data.id) box.append(offerForm(state.editing.data, t));
  for (const {o, f} of opts) box.append(state.editing && state.editing.kind === "offer" && state.editing.data.id === o.id ? offerForm(o, t) : offerCard(o, f, t));
  if (state.canWrite && !(state.editing && state.editing.kind === "offer")) box.append(el("div", {}, el("button", {class:"btn ghost", onclick:() => { state.editing = {kind:"offer", data:{tripId:t.id}}; render(); }}, "+ Angebot eintragen")));
  return box;
}
function offerCard(o, f, t) {
  const perNight = o.price && o.nights ? o.price / o.nights : null;
  const votes = o.votes || {};
  const names = Object.keys(votes).filter(k => votes[k]);
  const myVote = state.me ? votes[state.me] || 0 : 0;
  const isFav = t.favorite === o.id;
  return el("article", {class:"offer", "data-fav": isFav ? "1" : null},
    isFav ? el("div", {class:"favtag", text:"★ Euer Favorit"}) : null,
    el("div", {class:"offer-top"},
      el("div", {}, el("h3", {text:o.hotel || "Hotel ohne Namen"}), el("div", {class:"sub", text:[o.place, o.provider, o.dates, o.airport ? "ab " + (AIRPORTS[o.airport] || o.airport) : null].filter(Boolean).join(" · ")})),
      el("div", {class:"price num"}, el("div", {class:"big", text:eur(o.price)}), el("div", {class:"sub", text: perNight ? eur(perNight) + " / Nacht" : ""}))),
    el("div", {class:"chips"}, ...f.chips.map(([v, txt]) => el("span", {class:"chip", "data-v":v, text:txt}))),
    el("div", {class:"votes"},
      el("span", {class:"fit", text:"Passt zu euch: " + f.score + "/" + f.max}),
      state.me && state.canWrite ? el("span", {class:"stars", "aria-label":"Deine Bewertung"}, el("span", {class:"lbl", text:"Deine Wertung "}),
        ...[1,2,3,4,5].map(n => el("button", {type:"button", "data-on": n <= myVote ? "1" : "0", "aria-label": n + " Sterne", onclick: () => {
          save("options", o.id, {...strip(o), votes: {...votes, [state.me]: n === myVote ? 0 : n}}); }}, "★"))) : null,
      el("span", {class:"sub", text: names.length ? names.map(k => (k === state.me ? "Du" : k) + " " + votes[k] + "★").join(" · ") : "noch keine Wertung"})),
    o.notes ? el("div", {class:"sub", text:o.notes}) : null,
    el("div", {class:"row"},
      state.canWrite ? el("button", {class:"fav", type:"button", "aria-pressed": isFav ? "true" : "false", onclick: () => save("trips", t.id, {...strip(t), favorite: isFav ? null : o.id})}, isFav ? "★ Favorit" : "☆ Als Favorit markieren") : null,
      o.link ? el("a", {href:o.link, target:"_blank", rel:"noopener", text:"Angebot öffnen ↗"}) : null,
      state.canWrite ? el("button", {class:"btn small ghost", onclick:() => { state.editing = {kind:"offer", data:o}; render(); }}, "Bearbeiten") : null));
}
function offerForm(o, t) {
  const f = el("form", {class:"panel"},
    el("h3", {class:"full", text: o.id ? "Angebot bearbeiten" : "Neues Angebot für " + t.name}),
    field("Hotel", "hotel", o.hotel, "text", {full:true}),
    field("Ort / Insel", "place", o.place), field("Anbieter / Reisebüro", "provider", o.provider, "text", {ph:"z. B. TUI über Euro Lloyd"}),
    field("Reisedaten", "dates", o.dates, "text", {ph:"20.05.–31.05."}), field("Nächte", "nights", o.nights, "number", {im:"numeric"}),
    field("Gesamtpreis (€)", "price", o.price, "number", {im:"numeric"}),
    select("Abflughafen", "airport", o.airport, AIRPORTS),
    field("Flugzeit (h)", "flightH", o.flightH, "number", {step:"0.1", im:"decimal"}),
    select("Verpflegung", "board", o.board, BOARD), select("Fitness", "gym", o.gym, GYM),
    field("Kinderclub ab Alter (Jahre)", "clubAge", o.clubAge, "number", {im:"numeric", min:"0"}),
    select("Angebot für Lars insgesamt", "kids", o.kids, {0:KIDS[0], 1:KIDS[1], 2:KIDS[2], 3:KIDS[3]}),
    el("label", {class:"check"}, el("input", {type:"checkbox", name:"familyRoom", checked: o.familyRoom ? true : null}), "Familienzimmer mit eigenem Raum"),
    el("label", {class:"check"}, el("input", {type:"checkbox", name:"flightEst", checked: o.flightEst ? true : null}), "Flugzeit nur geschätzt"),
    field("Link", "link", o.link, "url", {full:true}),
    el("label", {class:"full"}, "Notizen", el("textarea", {name:"notes", rows:"3"}, o.notes || "")),
    formButtons(o.id ? async () => { if (await remove("options", o.id)) { state.editing = null; render(); } } : null));
  f.addEventListener("submit", async e => {
    e.preventDefault(); const fd = new FormData(f); const n = k => fd.get(k) === "" ? null : Number(fd.get(k));
    const data = {...strip(o), tripId: t.id, hotel: fd.get("hotel"), place: fd.get("place"), provider: fd.get("provider"), dates: fd.get("dates"), nights: n("nights"), price: n("price"), airport: fd.get("airport") || null, flightH: n("flightH"), flightEst: fd.get("flightEst") === "on", board: fd.get("board") || null, gym: fd.get("gym") || null, clubAge: n("clubAge"), kids: n("kids"), familyRoom: fd.get("familyRoom") === "on", link: fd.get("link") || null, notes: fd.get("notes"), votes: o.votes || {}};
    if (!o.id) { data.createdBy = state.me; data.createdAt = new Date().toISOString(); }
    if (await save("options", o.id || newId("o"), data)) { state.editing = null; render(); }
  });
  return f;
}

function renderMilestones() {
  const box = el("div", {class:"offers"});
  const items = [...state.milestones].sort((a, b) => (a.done - b.done) || (a.date || "9").localeCompare(b.date || "9"));
  const name = id => (state.trips.find(t => t.id === id) || {}).name || "";
  box.append(el("p", {class:"sub"}, "Rot = überfällig, Orange = in den nächsten 14 Tagen."));
  if (!items.length) box.append(el("div", {class:"empty"}, "Noch keine Fristen. Typisch: Frühbucher-Ende, Anzahlung, Restzahlung, kostenlose Stornierung."));
  else {
    const list = el("div", {class:"list"});
    for (const m of items) {
      const d = m.date ? daysUntil(m.date) : null;
      list.append(el("div", {class:"item", "data-done": m.done ? "1" : "0", "data-due": !m.done && d != null ? (d < 0 ? "over" : d <= 14 ? "soon" : null) : null},
        el("input", {type:"checkbox", "aria-label":"Erledigt", checked: m.done ? true : null, disabled: state.canWrite ? null : true, onchange: e => save("milestones", m.id, {...strip(m), done: e.target.checked})}),
        el("div", {}, el("div", {class:"t", text:m.title}), el("div", {class:"sub", text:[name(m.tripId), m.note].filter(Boolean).join(" · ")}),
          state.canWrite ? el("button", {class:"btn small ghost", style:"margin-top:6px", onclick: () => { state.editing = {kind:"milestone", data:m}; render(); }}, "Bearbeiten") : null),
        el("div", {class:"date num"}, m.date ? fmtD(m.date) : "offen", !m.done && d != null ? el("div", {class:"sub", text: d < 0 ? "vor " + -d + " T." : d === 0 ? "heute" : "in " + d + " T."}) : null)));
    }
    box.append(list);
  }
  if (state.canWrite) box.append(milestoneForm(state.editing && state.editing.kind === "milestone" ? state.editing.data : {}));
  return box;
}
function milestoneForm(m) {
  const s = el("select", {name:"tripId"}, ...tripsSorted().map(t => el("option", {value:t.id, text:t.name})));
  if (m.tripId) s.value = m.tripId;
  const f = el("form", {class:"panel"},
    el("h3", {class:"full", text: m.id ? "Frist bearbeiten" : "Frist hinzufügen"}),
    field("Was", "title", m.title, "text", {full:true, ph:"z. B. Frühbucher-Rabatt endet"}),
    field("Datum", "date", m.date, "date"),
    el("label", {}, "Reise", s),
    field("Notiz", "note", m.note, "text", {full:true}),
    m.id ? formButtons(async () => { if (await remove("milestones", m.id)) { state.editing = null; render(); } })
         : el("div", {class:"row full"}, el("button", {class:"btn", type:"submit"}, "Frist speichern")));
  f.addEventListener("submit", async e => { e.preventDefault(); const fd = new FormData(f); if (!fd.get("title")) return;
    const data = {...strip(m), title: fd.get("title"), date: fd.get("date") || null, tripId: fd.get("tripId"), note: fd.get("note") || "", done: !!m.done};
    if (await save("milestones", m.id || newId("m"), data)) { state.editing = null; render(); } });
  return f;
}

function renderHistory() {
  const box = el("div", {class:"offers"});
  box.append(el("p", {class:"sub"}, "Eure bisherigen Familienurlaube als Maßstab für Preis, Dauer und Buchungszeitpunkt."));
  const rows = [...state.history].sort((a, b) => (b.year || 0) - (a.year || 0));
  if (!rows.length) { box.append(el("div", {class:"empty"}, "Noch kein Rückblick eingetragen.")); return box; }
  const tb = el("tbody");
  for (const h of rows) tb.append(el("tr", {},
    el("td", {class:"num"}, el("b", {text:String(h.year)}), el("div", {class:"sub", text:h.season || ""})),
    el("td", {}, el("b", {text:h.hotel || ""}), el("div", {class:"sub", text:h.place || ""})),
    el("td", {class:"num", text:(h.nights ? h.nights + " N" : "") + (h.board ? " · " + (BOARD[h.board] || h.board) : "")}),
    el("td", {class:"r num"}, el("b", {text:eur(h.price)}), el("div", {class:"sub", text: h.price && h.nights ? eur(h.price / h.nights) + "/N" : ""})),
    el("td", {}, el("div", {text:h.provider || ""}), el("div", {class:"sub", text:h.bookedAt ? "gebucht " + h.bookedAt : ""})),
    el("td", {class:"sub", text:h.verdict || ""})));
  box.append(el("div", {class:"hist"}, el("table", {}, el("thead", {}, el("tr", {}, ...["Jahr","Hotel","Dauer","Preis","Gebucht","Fazit"].map((x, i) => el("th", {class: i === 3 ? "r" : null, text:x})))), tb)));
  return box;
}

/* ---------- Navigation ---------- */
const VIEWS = ["reisen", "vergleich", "fristen", "rueckblick"];
function go(v) { state.view = v; state.editing = null; if (location.hash !== "#" + v) history.replaceState(null, "", location.pathname + location.search + "#" + v); render(); scrollTo(0, 0); }
$("#nav").addEventListener("click", e => { const b = e.target.closest("button[data-view]"); if (b) go(b.dataset.view); });
addEventListener("hashchange", () => { const h = location.hash.slice(1); if (VIEWS.includes(h)) { state.view = h; render(); } });
{ const h = location.hash.slice(1); if (VIEWS.includes(h)) state.view = h; }

/* ---------- Start ---------- */
(async () => {
  const cfg = window.URLAUB_CONFIG || {};
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase) {
    state.mode = "demo"; state.canWrite = false;
    setStatus(!window.supabase && cfg.supabaseUrl ? "Die Datenbank-Bibliothek ließ sich nicht laden. Vorschau mit den Daten aus daten/ (nur lesen)." : "Vorschau mit den Daten aus daten/ (nur lesen). Gemeinsames Speichern geht, sobald die Datenbank eingerichtet ist (siehe docs/EINRICHTUNG.md).");
    render(); return loadDemo();
  }
  state.mode = "live";
  state.sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const { data: { session } } = await state.sb.auth.getSession();
  state.session = session;
  state.sb.auth.onAuthStateChange((_e, s) => { const was = !!state.session; state.session = s; if (!was && s) start(); });
  if (!session) { render(); return; }
  start();
})();
let started = false;
async function start() {
  if (started) return; started = true;
  if (/access_token|error_description/.test(location.hash)) history.replaceState(null, "", location.pathname + "#" + state.view);
  const email = (state.session.user.email || "").toLowerCase();
  const { data, error } = await state.sb.from("members").select("name").eq("email", email).maybeSingle();
  if (error || !data) {
    state.canWrite = false; render();
    setStatus("Diese E-Mail (" + email + ") hat keinen Zugriff. Simon kann sie in Supabase in der Tabelle „members“ eintragen.", "warn");
    $("#view").replaceChildren(); $("#nav").hidden = true; return;
  }
  state.me = data.name; state.canWrite = true; setStatus("");
  render();
  await loadLive();
  subscribeLive();
}
})();
