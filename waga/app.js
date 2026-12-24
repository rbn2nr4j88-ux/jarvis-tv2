"use strict";
const $ = id => document.getElementById(id);
const KEY = "waga-opakowan-1", NB = "\u00a0";

/* ---------- liczenie: na liczbach całkowitych, więc bez błędów zaokrągleń ---------- */
const pow = k => 10n ** BigInt(k);
const strip = s => String(s).replace(/[\s\u00a0\u202f]/g, "");
function dec(s) {                         // "8,5" -> {n:85n, d:1}
  s = strip(s).replace(",", ".");
  if (!/^\d*\.?\d*$/.test(s) || !/\d/.test(s)) return null;
  let [i, f = ""] = s.split(".");
  f = f.replace(/0+$/, "");
  return { n: BigInt((i || "0") + f), d: f.length };
}
function whole(s) {                       // ilość: "1 200" i "1.200" to 1200
  s = strip(s);
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return /^\d+$/.test(s) ? { n: BigInt(s), d: 0 } : null;
}
const mul = (a, b) => ({ n: a.n * b.n, d: a.d + b.d });
const add = (a, b) => { const d = Math.max(a.d, b.d); return { n: a.n * pow(d - a.d) + b.n * pow(d - b.d), d }; };
const thousandth = a => ({ n: a.n, d: a.d + 3 });
function show(a, max = 99) {              // zaokrągla do "max" miejsc i zapisuje po polsku
  let { n, d } = a;
  if (d > max) { const p = pow(d - max); n = (n + p / 2n) / p; d = max; }
  let s = n.toString().padStart(d + 1, "0");
  const i = s.slice(0, s.length - d).replace(/\B(?=(\d{3})+$)/g, NB), f = d ? s.slice(-d).replace(/0+$/, "") : "";
  return f ? i + "," + f : i;
}
const grams = (q, w, u) => mul(whole(q), u === "kg" ? mul(dec(w), { n: 1000n, d: 0 }) : dec(w));
const kg = g => { const k = thousandth(g); return show(k, k.n < pow(k.d) ? 6 : 3); };   // od 1 kg do grama, poniżej co do miligrama
const tons = g => show(thousandth(thousandth(g)), 6);
const ok = x => x && x.n > 0n;

/* ---------- pamięć telefonu ---------- */
let S = { items: [], saved: [], draft: {} }, editing = null;
try {
  const d = JSON.parse(localStorage.getItem(KEY));
  const good = x => x && whole(x.q) && dec(x.w) && (x.u === "g" || x.u === "kg");
  if (d) S = { items: (d.items || []).filter(good), saved: (d.saved || []).filter(x => x && x.name && dec(x.w)), draft: d.draft || {}, noInst: d.noInst };
} catch (e) { /* pierwszy start albo brak pamięci */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* tryb prywatny */ } };

/* ---------- wyświetlacz ---------- */
const SEG = {
  A: "3,0 37,0 29,8 11,8", D: "11,64 29,64 37,72 3,72", G: "8,36 12,32 28,32 32,36 28,40 12,40",
  F: "0,3 8,11 8,31 4,35 0,31", E: "0,69 8,61 8,41 4,37 0,41", B: "40,3 32,11 32,31 36,35 40,31", C: "40,69 32,61 32,41 36,37 40,41"
};
const LIT = ["ABCDEF", "BC", "ABDEG", "ABCDG", "BCFG", "ACDFG", "ACDEFG", "ABC", "ABCDEFG", "ABCDFG"];
const el = (t, a) => { const e = document.createElementNS("http://www.w3.org/2000/svg", t); for (const k in a) e.setAttribute(k, a[k]); return e; };
function digits(text) {
  const svg = $("digits"), g = el("g", { transform: "skewX(-5)" }), cells = [];
  for (const c of text) {
    const last = cells[cells.length - 1];
    if (c === ",") last.comma = 1; else if (c === NB) last.gap = 1; else cells.push({ v: +c });
  }
  while (cells.length < 6) cells.unshift({ v: null });
  let x = 7;
  for (const c of cells) {
    const on = c.v === null ? "" : LIT[c.v];
    for (const s in SEG) g.append(el("polygon", { points: SEG[s], transform: `translate(${x} 0)`, class: on.includes(s) ? "on" : "off" }));
    if (c.comma) g.append(el("polygon", { points: "44,64 52,64 52,73 47,82 43,82 45,73 44,73", transform: `translate(${x} 0)`, class: "on" }));
    x += 52 + (c.gap ? 9 : 0) + (c.comma ? 5 : 0);
  }
  svg.setAttribute("viewBox", `0 0 ${x - 12} 82`);
  svg.setAttribute("preserveAspectRatio", "xMaxYMax meet");
  svg.replaceChildren(g);
}
const unit = () => $("ukg").checked ? "kg" : "g";
function display() {
  const q = $("q").value, w = $("w").value, u = unit(), Q = whole(q), W = dec(w), full = ok(Q) && ok(W);
  $("echo").textContent = Q || W ? `${Q ? show(Q) : "…"}${NB}szt. × ${W ? show(W) : "…"}${NB}${u}` : "Wpisz ilość i wagę sztuki";
  if (full) {
    const g = grams(q, w, u);
    digits(kg(g));
    $("grams").textContent = show(g, 3) + NB + "g";
    $("tons").textContent = tons(g) + NB + "t";
    $("say").textContent = `Wynik: ${kg(g)} kg`;
  } else {
    digits("0");
    $("grams").textContent = $("tons").textContent = $("say").textContent = "";
  }
  for (const i of [$("q"), $("w")]) i.classList.toggle("long", i.value.length > 6);
  S.draft = { q, w, u, name: $("n").value };
}

/* ---------- lista ---------- */
const sum = () => S.items.reduce((a, i) => add(a, grams(i.q, i.w, i.u)), { n: 0n, d: 0 });
const line = i => `${show(whole(i.q))}${NB}szt. × ${show(dec(i.w))}${NB}${i.u}`;
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
function delButton(label, fn) {
  const b = mk("button", "del"); b.type = "button"; b.setAttribute("aria-label", label);
  const s = el("svg", { viewBox: "0 0 18 18", "aria-hidden": "true" }); s.append(el("path", { d: "M3 3l12 12M15 3L3 15" })); b.append(s); b.onclick = fn; return b;
}
const title = (i, k) => i.name || `Opakowanie ${k + 1}`;
function render() {
  $("items").replaceChildren(...S.items.map((i, k) => {
    const li = mk("li", k === editing ? "now" : ""), b = mk("button", "item"); b.type = "button";
    b.append(mk("span", "nm", title(i, k)), mk("span", "kg", kg(grams(i.q, i.w, i.u)) + NB + "kg"), mk("span", "dt", line(i)));
    b.setAttribute("aria-label", `Popraw: ${b.textContent}`);
    b.onclick = () => edit(k);
    li.append(b, delButton(`Usuń: ${title(i, k)}`, () => change(`Usunięto: ${title(i, k)}`, () => S.items.splice(k, 1))));
    return li;
  }));
  const any = S.items.length > 0, g = sum();
  $("empty").hidden = any; $("sum").hidden = !any;
  $("total").textContent = kg(g) + NB + "kg";
  $("total2").textContent = `${show(g, 3)}${NB}g, czyli ${tons(g)}${NB}t`;
  $("savedbar").hidden = $("mem").hidden = !S.saved.length;
  $("chips").replaceChildren(...S.saved.map(p => {
    const b = mk("button"); b.type = "button";
    b.append(mk("span", "", p.name), mk("small", "", `${show(dec(p.w))}${NB}${p.u}`));
    b.onclick = () => { fill({ ...p, q: whole($("q").value) ? $("q").value : "" }); save(); if (!$("q").value) $("q").focus(); };
    return b;
  }));
  $("saved").replaceChildren(...S.saved.map((p, k) => {
    const li = mk("li"); li.append(mk("span", "", `${p.name}, ${show(dec(p.w))}${NB}${p.u}`),
      delButton(`Usuń z zapisanych: ${p.name}`, () => change(`Usunięto: ${p.name}`, () => S.saved.splice(k, 1))));
    return li;
  }));
  $("add").textContent = editing === null ? "Dodaj do listy" : "Zapisz zmianę";
  $("cancel").hidden = editing === null;
  $("inst").hidden = !wantInst();
  if (any) $("mem").before($("inst")); else $("list").before($("inst"));   // lista ma pierwszeństwo przed podpowiedzią
  save();
}
function fill(p) {
  $("q").value = p.q ? show(whole(p.q)) : ""; $("w").value = p.w ? show(dec(p.w)) : ""; $("n").value = p.name || "";
  $(p.u === "kg" ? "ukg" : "ug").checked = true; $("err").textContent = ""; display();
}
function edit(k) { editing = k; fill(S.items[k]); render(); scrollTo({ top: 0, behavior: "smooth" }); }
function stop() { editing = null; fill({}); render(); }

let undoTo = null, timer;
function toast(text, back) {
  undoTo = back || null; $("tmsg").textContent = text; $("undo").hidden = !back; $("toast").classList.add("up");
  clearTimeout(timer); timer = setTimeout(() => $("toast").classList.remove("up"), back ? 7000 : 2600);
}
function change(text, fn) {               // każde usunięcie można cofnąć
  const old = JSON.stringify([S.items, S.saved]);
  if (editing !== null) { editing = null; fill({}); }
  fn(); render(); toast(text, old);
}
$("undo").onclick = () => { if (!undoTo) return; [S.items, S.saved] = JSON.parse(undoTo); editing = null; undoTo = null; render(); $("toast").classList.remove("up"); };

$("form").onsubmit = e => {
  e.preventDefault();
  const q = $("q").value, w = $("w").value, u = unit(), name = $("n").value.trim();
  const bad = !ok(whole(q)) ? ["q", strip(q) ? "Ilość wpisz jako całą liczbę, np. 1200." : "Wpisz ilość."]
    : !ok(dec(w)) ? ["w", strip(w) ? "Wagę wpisz jako liczbę, np. 18 albo 8,5." : "Wpisz wagę jednej sztuki."] : null;
  if (bad) { $("err").textContent = bad[1]; $(bad[0]).focus(); return; }
  const it = { q: strip(q).replace(/\./g, ""), w: show(dec(w)), u, name };
  if (editing === null) S.items.push(it); else S.items[editing] = it;
  if (name) {                              // zapamiętaj wagę na następny raz
    S.saved = S.saved.filter(p => p.name.toLowerCase() !== name.toLowerCase());
    S.saved.unshift({ name, w: it.w, u }); S.saved.length = Math.min(S.saved.length, 60);
  }
  const was = editing; editing = null; document.activeElement.blur(); fill({}); render();   // jednostka wraca na gramy, żeby nikt nie wpisał 18 kg zamiast 18 g
  toast(was === null ? `Dodano. Razem ${kg(sum())}${NB}kg` : "Zapisano zmianę");
};
$("cancel").onclick = stop;
$("clear").onclick = () => change("Lista wyczyszczona", () => { S.items = []; });

/* ---------- wysyłanie ---------- */
function report() {
  const rows = S.items.map((i, k) => `${title(i, k)}: ${line(i)} = ${kg(grams(i.q, i.w, i.u))} kg`);
  return `Waga opakowań, ${new Date().toLocaleDateString("pl-PL")}\n\n${rows.join("\n")}\n\nRazem: ${kg(sum())} kg`.replace(/\u00a0/g, " ");
}
async function copy() {
  const t = report();
  try { await navigator.clipboard.writeText(t); }
  catch (e) {
    const a = mk("textarea"); a.value = t; a.style.position = "fixed"; document.body.append(a); a.select();
    const done = document.execCommand("copy"); a.remove();
    if (!done) return toast("Nie udało się skopiować. Użyj: Wyślij listę.");
  }
  toast("Skopiowano listę");
}
$("copy").onclick = copy;
$("send").onclick = async () => {
  if (!navigator.share) return copy();
  try { await navigator.share({ text: report() }); } catch (e) { if (e.name !== "AbortError") copy(); }
};

/* ---------- pola ---------- */
for (const id of ["q", "w", "n"]) $(id).addEventListener("input", () => { $("err").textContent = ""; display(); save(); });
for (const r of [$("ug"), $("ukg")]) r.addEventListener("change", () => { display(); save(); });
for (const id of ["q", "w"]) $(id).addEventListener("focus", () => setTimeout(() => { if (document.activeElement === $(id)) $(id).setSelectionRange(0, 99); }, 30));   // nowa liczba zastępuje starą
$("q").addEventListener("blur", () => { const x = whole($("q").value); if (x) $("q").value = show(x); });

/* ---------- ikonka i praca bez internetu ---------- */
const alone = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent);
const wantInst = () => apple && !alone && !S.noInst;
$("hide").onclick = () => { S.noInst = 1; render(); };
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then(() => { $("off").hidden = false; }).catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

fill(S.draft.q || S.draft.w || S.draft.name ? { q: whole(S.draft.q || "") ? S.draft.q : "", w: dec(S.draft.w || "") ? S.draft.w : "", u: S.draft.u, name: S.draft.name } : { u: S.draft.u });
render();
