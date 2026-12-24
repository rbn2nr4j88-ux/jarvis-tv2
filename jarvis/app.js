"use strict";
const $ = id => document.getElementById(id), KEY = "jarvis-telefon-1", body = document.body;
const S = { notes: [], voice: true, voiceName: "", color: "#5ad7ff", city: null, noMic: false, last: "" };
try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) for (const k in S) if (k in d) S[k] = d[k]; } catch (e) { /* pierwszy start */ }
if (!Array.isArray(S.notes)) S.notes = [];
S.last = "";
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...S, last: undefined })); } catch (e) { /* tryb prywatny */ } };
const mk = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };

const ctx = {
  now: () => new Date(), store: S, save,
  async get(url, ms = 10000) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    try { const r = await fetch(url, { signal: c.signal, credentials: "omit", referrerPolicy: "origin" }); if (!r.ok) throw new Error(r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }
};

/* ---------- stan i zegar ---------- */
let state = "idle", mic = window.SpeechRecognition || window.webkitSpeechRecognition;
const HINT = { idle: () => mic && !S.noMic ? "Dotknij kółka i mów" : "Dotknij kółka i pisz albo dyktuj", listen: () => "Słucham…", think: () => "Szukam…", speak: () => "Dotknij, żeby przerwać" };
function set(s) { state = s; body.dataset.s = s; $("hint").textContent = HINT[s](); }
const NS = "http://www.w3.org/2000/svg";
for (let i = 0; i < 60; i++) { const l = document.createElementNS(NS, "line"), a = i * Math.PI / 30, r = i % 5 ? 109 : 105; for (const [k, v] of Object.entries({ x1: 120 + Math.sin(a) * r, y1: 120 - Math.cos(a) * r, x2: 120 + Math.sin(a) * 116, y2: 120 - Math.cos(a) * 116 })) l.setAttribute(k, v.toFixed(2)); $("ticks").append(l); }
let shown = "";
function clock() {
  const d = new Date(), t = `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  if (t === shown) return;
  shown = t; $("clock").textContent = t;
  [...$("ticks").children].forEach((l, i) => l.classList.toggle("on", i <= d.getMinutes()));
}
clock(); setInterval(clock, 1000);

/* ---------- głos ---------- */
const TTS = "speechSynthesis" in window;
const voices = () => TTS ? speechSynthesis.getVoices().filter(v => /^pl/i.test(v.lang)) : [];
const best = () => { const v = voices(); return v.find(x => x.name === S.voiceName) || v.find(x => /krzysztof|marek/i.test(x.name)) || v[0]; };
let cur = null, primed = false;
function prime() {                          // iPhone pozwala mówić dopiero po dotknięciu ekranu
  if (primed || !TTS) return;
  primed = true; const u = new SpeechSynthesisUtterance(" "); u.volume = 0; u.lang = "pl-PL"; speechSynthesis.speak(u);
}
function hush() { cur = null; if (TTS) speechSynthesis.cancel(); }
function say(text) {
  if (!S.voice || !TTS || !text) return set("idle");
  const u = new SpeechSynthesisUtterance(text.replace(/(\d)\u00a0(?=\d)/g, "$1").replace(/−/g, "minus ").replace(/[„”]/g, "").replace(/ – /g, ", "));
  const v = best(); u.lang = "pl-PL"; if (v) u.voice = v; u.rate = 1.03; u.pitch = .92;
  let started = false; const end = () => { if (cur === u) { cur = null; set("idle"); } };
  u.onstart = () => { started = true; }; u.onend = u.onerror = end;
  speechSynthesis.cancel(); cur = u; set("speak"); speechSynthesis.speak(u);
  setTimeout(() => { if (!started && !speechSynthesis.speaking) end(); }, 2500);
}

let rec = null;
function type() { set("idle"); $("in").focus(); }
function listen() {
  if (!mic || S.noMic) return type();
  hush(); $("in").blur();
  const r = rec = new mic(); let text = "", quiet;
  const wait = ms => { clearTimeout(quiet); quiet = setTimeout(() => r.stop(), ms); };
  r.lang = "pl-PL"; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  r.onresult = e => { text = [...e.results].map(x => x[0].transcript).join(" ").replace(/\s+/g, " ").trim(); $("q").textContent = text; body.classList.add("talk"); $("a").replaceChildren(); wait(1500); };
  r.onerror = e => {
    if (e.error === "service-not-allowed" || e.error === "language-not-supported" || e.error === "audio-capture") { S.noMic = true; save(); show({ text: "Tutaj iPhone nie daje mi mikrofonu. Dotknij kółka i użyj mikrofonu na klawiaturze, zadziała tak samo." }); }
    else if (e.error === "not-allowed") show({ text: "Nie mam zgody na mikrofon. Możesz dotknąć pola na dole i użyć mikrofonu na klawiaturze." });
    else if (e.error === "network") show({ text: "Rozpoznawanie mowy potrzebuje internetu. Możesz do mnie napisać." });
    text = "";
  };
  r.onend = () => { clearTimeout(quiet); if (rec !== r) return; rec = null; if (text) setTimeout(() => ask(text), 180); else if (state === "listen") set("idle"); };
  try { r.start(); set("listen"); wait(8000); } catch (e) { rec = null; type(); }
}
$("ring").onclick = () => {
  prime();
  if (state === "listen") return rec && rec.stop();
  if (state === "speak" || state === "think") { job++; hush(); return set("idle"); }
  listen();
};

/* ---------- odpowiedzi ---------- */
let job = 0, pending = null;
async function ask(text) {
  const me = ++job; text = text.trim(); hush();
  if (rec) { const r = rec; rec = null; r.abort(); }
  body.classList.add("talk"); $("q").textContent = text; $("a").replaceChildren(); set("think");
  let r;
  try {
    if (pending && pending.ask === "city") {
      const p = pending; pending = null;
      const c = await Brain.findCity(Brain.clean(text).replace(/^(?:w|we|dla|miasto) /, ""), ctx);
      if (c) { S.city = c; save(); r = await Brain.answer(p.then, ctx); }
    }
    pending = null;
    if (!r) r = await Brain.answer(text, ctx);
  } catch (e) {
    r = { text: navigator.onLine === false ? "Do tego potrzebuję internetu. Bez niego działa liczenie, daty, notatki i żarty." : "Nie mogę się teraz połączyć ze źródłem. Spróbuj za chwilę." };
  }
  if (me !== job) return;
  if (r.ask) pending = r;
  show(r); say(r.speak || r.text);
}
function show(r) {
  body.classList.add("talk"); S.last = r.text; apply();
  const out = []; if (r.head) out.push(mk("h3", r.head)); out.push(mk("p", r.text));
  if (r.notes && S.notes.length) {
    const ol = mk("ol");
    S.notes.forEach((n, i) => { const li = mk("li"), x = mk("button", "×"); x.type = "button"; x.setAttribute("aria-label", `Usuń: ${n}`); x.onclick = () => { const old = S.notes.slice(); S.notes.splice(i, 1); save(); show({ text: `Usunięte: ${n}`, notes: true, undo: old }); }; li.append(mk("b", i + 1), mk("span", n), x); ol.append(li); });
    out.push(ol);
  }
  const b = mk("div", null, "btns");
  for (const l of r.links || []) { const a = mk("a", l.t); a.href = l.u; if (/^https:/.test(l.u)) { a.target = "_blank"; a.rel = "noopener"; } b.append(a); }
  const button = (t, fn) => { const x = mk("button", t); x.type = "button"; x.onclick = fn; b.append(x); };
  if (r.save) button("Zapisz w notatkach", () => { S.notes.push(r.save); save(); show({ text: `Zapisane: ${r.save}`, notes: true }); });
  if (r.undo) button("Cofnij", () => { S.notes.splice(0, S.notes.length, ...r.undo); save(); show({ text: "Przywrócone.", notes: true }); });
  if (b.children.length) out.push(b);
  $("a").replaceChildren(...out); $("talk").scrollTop = 0;
}

/* ---------- pisanie i podpowiedzi ---------- */
const typed = () => { const t = !!$("in").value.trim(); body.classList.toggle("typed", t); $("go").setAttribute("aria-label", t ? "Wyślij" : "Mów"); };
$("in").addEventListener("input", typed);
$("bar").onsubmit = e => { e.preventDefault(); prime(); const t = $("in").value; if (!t.trim()) return $("ring").click(); $("in").value = ""; typed(); $("in").blur(); ask(t); };
const alone = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
const ideas = [["Jaka pogoda?"], ["Ile dni do wakacji?"], ["Kto to był Kopernik?"], ["Kurs euro"], ["Opowiedz żart"], ["Co mam zapisane?"], ["Otwórz YouTube"], ["15% z 240"], ["Rzuć kostką"], ["Co umiesz?"]];
if (/iPhone|iPad|iPod/.test(navigator.userAgent) && !alone) { const b = mk("button", "Zrób ikonkę na telefonie", "key"); b.type = "button"; b.onclick = () => { $("q").textContent = ""; show({ text: "Stuknij Udostępnij (kwadrat ze strzałką, w nowszym iPhonie pod trzema kropkami), potem „Do ekranu początkowego” i „Dodaj”." }); }; $("row").append(b); }
for (const [t] of ideas) { const b = mk("button", t); b.type = "button"; b.onclick = () => { prime(); ask(t); }; $("row").append(b); }

/* ---------- ustawienia ---------- */
function apply() {
  document.documentElement.style.setProperty("--c", S.color);
  $("voice").checked = S.voice;
  for (const b of $("colors").children) b.setAttribute("aria-pressed", b.dataset.k === S.color);
  if (state === "idle") $("hint").textContent = HINT.idle();
}
for (const [n, k] of Object.entries(Brain.KOLORY).filter(([, k], i, a) => a.findIndex(x => x[1] === k) === i)) { const b = mk("button"); b.type = "button"; b.dataset.k = k; b.style.setProperty("--k", k); b.setAttribute("aria-label", n); b.onclick = () => { S.color = k; save(); apply(); }; $("colors").append(b); }
$("voice").onchange = () => { S.voice = $("voice").checked; if (!S.voice) { hush(); if (state === "speak") set("idle"); } save(); };
$("vname").onchange = () => { S.voiceName = $("vname").value; save(); prime(); say("Tak teraz brzmię."); };
$("gear").onclick = () => {
  const v = voices(), now = best(); $("vrow").hidden = v.length < 2;
  $("vname").replaceChildren(...v.map(x => { const o = mk("option", x.name); o.value = x.name; o.selected = x === now || !!now && x.name === now.name; return o; }));
  $("city").value = S.city ? S.city.name : ""; $("cityerr").textContent = ""; apply(); $("opts").showModal();
};
async function close() {
  const t = $("city").value.trim();
  if (t && t !== (S.city && S.city.name)) {
    $("cityerr").textContent = "";
    try { const c = await Brain.findCity(t, ctx); if (!c) { $("cityerr").textContent = "Nie znalazłem takiego miasta."; return; } S.city = c; }
    catch (e) { $("cityerr").textContent = "Nie mogę teraz sprawdzić miasta, brak połączenia."; return; }
  } else if (!t) S.city = null;
  save(); $("opts").close();
}
$("done").onclick = close;
$("opts").querySelector("form").onsubmit = e => { e.preventDefault(); close(); };

/* ---------- klawiatura iPhone'a zmniejsza ekran, więc pasek ma iść za nią ---------- */
const vv = window.visualViewport;
if (vv) {
  const fit = () => { const st = document.documentElement.style; st.setProperty("--h", vv.height + "px"); st.setProperty("--o", vv.offsetTop + "px"); body.classList.toggle("kb", document.activeElement === $("in") && vv.height < screen.height * .68); };
  vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); $("in").addEventListener("blur", () => setTimeout(fit, 60)); fit();
}
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}
if (TTS && speechSynthesis.addEventListener) speechSynthesis.addEventListener("voiceschanged", () => {});
apply(); set("idle");
