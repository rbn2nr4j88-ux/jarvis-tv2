"use strict";
/* Jarvis bez AI: rozumie polecenia według reguł, a wiedzę bierze z darmowych źródeł bez konta:
   Wikipedia (hasła), Open-Meteo i zapasowo MET Norway (pogoda), NBP (kursy walut). */
(function (root) {
  const NB = "\u00a0";
  const MIES = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"];
  const DNI = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
  const DNI_B = ["niedzielę", "poniedziałek", "wtorek", "środę", "czwartek", "piątek", "sobotę"];     // w (kogo, co)
  const DNI_D = ["niedzieli", "poniedziałku", "wtorku", "środy", "czwartku", "piątku", "soboty"];      // do (kogo, czego)
  const enc = encodeURIComponent;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

  /* ---------- liczby i odmiana ---------- */
  function num(x, places = 6) {
    if (!isFinite(x)) return "";
    if (Math.abs(x) >= 1e15) return x.toExponential(4).replace(".", ",").replace("e+", " razy 10 do potęgi ");
    const small = x !== 0 && Math.abs(x) < 10 ** -places;
    const s = small ? Number(x.toPrecision(3)).toFixed(12).replace(/0+$/, "") : String(+x.toFixed(places));
    const [i, f] = s.replace("-", "").split(".");
    return (x < 0 ? "−" : "") + i.replace(/\B(?=(\d{3})+$)/g, NB) + (f ? "," + f : "");
  }
  const form = (n, [one, few, many, part]) => {
    const a = Math.abs(n);
    if (!Number.isInteger(a)) return part || few;
    if (a === 1) return one;
    return a % 10 >= 2 && a % 10 <= 4 && !(a % 100 >= 12 && a % 100 <= 14) ? few : many;
  };
  const deg = n => (n < 0 ? "minus " : "") + Math.abs(n) + " " + form(n, ["stopień", "stopnie", "stopni"]);
  const dni = n => n === 1 ? "1 dzień" : num(n) + " dni";

  const SLOWA = { zero: 0, jeden: 1, jedna: 1, jedno: 1, dwa: 2, dwie: 2, trzy: 3, cztery: 4, pięć: 5, sześć: 6, siedem: 7, osiem: 8, dziewięć: 9, dziesięć: 10, jedenaście: 11, dwanaście: 12, trzynaście: 13, czternaście: 14, piętnaście: 15, szesnaście: 16, siedemnaście: 17, osiemnaście: 18, dziewiętnaście: 19, dwadzieścia: 20, trzydzieści: 30, czterdzieści: 40, pięćdziesiąt: 50, sześćdziesiąt: 60, siedemdziesiąt: 70, osiemdziesiąt: 80, dziewięćdziesiąt: 90, sto: 100, dwieście: 200, trzysta: 300, czterysta: 400, pięćset: 500, sześćset: 600, siedemset: 700, osiemset: 800, dziewięćset: 900 };
  const MNOZ = { tysiąc: 1e3, tysiące: 1e3, tysięcy: 1e3, milion: 1e6, miliony: 1e6, milionów: 1e6 };
  function wordsToDigits(t) {
    const out = []; let cur = null, sum = 0;
    const flush = () => { if (cur !== null) out.push(String(sum + cur)); cur = null; sum = 0; };
    for (const w of t.split(" ")) {
      if (w in SLOWA) { const v = SLOWA[w]; if (cur !== null && !(cur % 1000 >= 100 && v < 100) && !(cur % 100 >= 20 && v < 10) && cur !== 0) flush(); cur = (cur || 0) + v; }
      else if (w in MNOZ) { if (cur === null && /^\d+(\.\d+)?$/.test(out[out.length - 1] || "")) out.push(String(+out.pop() * MNOZ[w])); else { sum += (cur === null ? 1 : cur) * MNOZ[w]; cur = 0; } }
      else { flush(); out.push(w); }
    }
    flush();
    return out.join(" ");
  }

  /* ---------- kalkulator (bez eval) ---------- */
  function evaluate(s) {
    const tok = s.match(/\d+(?:\.\d+)?|sqrt|[-+*/^()]/g) || []; let i = 0;
    const expr = () => { let v = term(); while (tok[i] === "+" || tok[i] === "-") v = tok[i++] === "+" ? v + term() : v - term(); return v; };
    const term = () => { let v = pow(); while (tok[i] === "*" || tok[i] === "/") { if (tok[i++] === "*") v *= pow(); else { const d = pow(); if (d === 0) throw new RangeError("zero"); v /= d; } } return v; };
    const pow = () => { const b = unary(); return tok[i] === "^" ? (i++, Math.pow(b, pow())) : b; };
    const unary = () => {
      const t = tok[i++];
      if (t === "-") return -pow();
      if (t === "+") return pow();
      if (t === "sqrt") { const v = unary(); if (v < 0) throw new RangeError("minus"); return Math.sqrt(v); }
      if (t === "(") { const v = expr(); if (tok[i++] !== ")") throw new SyntaxError(); return v; }
      if (t === undefined || !/^\d/.test(t)) throw new SyntaxError();
      return parseFloat(t);
    };
    const v = expr();
    if (i !== tok.length) throw new SyntaxError();
    return v;
  }
  function math(t) {
    let s = " " + t.replace(/^(?:a )?(?:ile (?:to jest |to |jest |będzie |wynosi )?|policz |oblicz |podaj wynik )/, "").replace(/=\s*$/, "") + " ";
    s = s.replace(/(\d)[ \u00a0](?=\d{3}(?:\D|$))/g, "$1").replace(/(\d),(?=\d)/g, "$1.")
      .replace(/ do kwadratu(?= )/g, " ^ 2").replace(/ do sześcianu(?= )/g, " ^ 3").replace(/ do potęgi drugiej(?= )/g, " ^ 2").replace(/ do potęgi trzeciej(?= )/g, " ^ 3").replace(/ do potęgi(?= )/g, " ^")
      .replace(/ pierwiastek (?:kwadratowy |drugiego stopnia )?(?:z |ze )?/g, " sqrt ").replace(/ (?:połowa|pół) (?:z |ze )?/g, " 0.5 * ")
      .replace(/(\d+(?:\.\d+)?) ?(?:%|procent\p{L}*) (?:z|ze|od) /gu, "$1 / 100 * ")
      .replace(/(\d) ?[x×·] ?(?=\d)/g, "$1 * ").replace(/ (?:razy|pomnożyć przez|pomnożone przez)(?= )/g, " * ").replace(/ (?:plus|dodać)(?= )/g, " + ").replace(/ (?:minus|odjąć)(?= )/g, " - ")
      .replace(/ (?:podzielić|podzielone|dzielone|dzielić) (?:przez|na)(?= )/g, " / ").replace(/ przez(?= )/g, " / ").replace(/[÷:]/g, "/").replace(/[−–]/g, "-");
    if (!/^(?:[\d.+\-*/^() ]|sqrt)+$/.test(s) || !/\d/.test(s) || !/[+\-*/^]|sqrt/.test(s) || /^\s*-?\s*\d+(\.\d+)?\s*$/.test(s)) return null;
    try { return "To " + num(evaluate(s)) + "."; }
    catch (e) { return e instanceof RangeError ? (e.message === "zero" ? "Przez zero nie da się dzielić." : "Nie ma pierwiastka z liczby ujemnej.") : null; }
  }

  /* ---------- zamiana jednostek ---------- */
  const J = {
    km: ["d", 1000, "kilometr\\p{L}*|km", ["kilometr", "kilometry", "kilometrów", "kilometra"]], cm: ["d", .01, "centymetr\\p{L}*|cm", ["centymetr", "centymetry", "centymetrów", "centymetra"]],
    mm: ["d", .001, "milimetr\\p{L}*|mm", ["milimetr", "milimetry", "milimetrów", "milimetra"]], m: ["d", 1, "metr\\p{L}*|m", ["metr", "metry", "metrów", "metra"]],
    mila: ["d", 1609.344, "mil(?:a|e|ę|i|ach)?", ["mila", "mile", "mil", "mili"]], stopa: ["d", .3048, "stop(?:a|y|ę|ach)|stóp", ["stopa", "stopy", "stóp", "stopy"]], cal: ["d", .0254, "cal(?:a|e|i|ach)?", ["cal", "cale", "cali", "cala"]], jard: ["d", .9144, "jard\\p{L}*", ["jard", "jardy", "jardów", "jarda"]],
    kg: ["w", 1, "kilogram\\p{L}*|kilo|kg", ["kilogram", "kilogramy", "kilogramów", "kilograma"]], dag: ["w", .01, "dekagram\\p{L}*|deko|dag", ["dekagram", "dekagramy", "dekagramów", "dekagrama"]], g: ["w", .001, "gram\\p{L}*|g", ["gram", "gramy", "gramów", "grama"]],
    t: ["w", 1000, "ton\\p{L}*|t", ["tona", "tony", "ton", "tony"]], funt: ["w", .45359237, "funt\\p{L}*", ["funt", "funty", "funtów", "funta"]], uncja: ["w", .028349523125, "uncj\\p{L}*", ["uncja", "uncje", "uncji", "uncji"]],
    ml: ["v", .001, "mililitr\\p{L}*|ml", ["mililitr", "mililitry", "mililitrów", "mililitra"]], l: ["v", 1, "litr\\p{L}*|l", ["litr", "litry", "litrów", "litra"]], szkl: ["v", .25, "szklan\\p{L}*", ["szklanka", "szklanki", "szklanek", "szklanki"]], galon: ["v", 3.785411784, "galon\\p{L}*", ["galon", "galony", "galonów", "galona"]],
    s: ["t", 1, "sekund\\p{L}*", ["sekunda", "sekundy", "sekund", "sekundy"]], min: ["t", 60, "minut\\p{L}*", ["minuta", "minuty", "minut", "minuty"]], h: ["t", 3600, "godzin\\p{L}*", ["godzina", "godziny", "godzin", "godziny"]], dzien: ["t", 86400, "dni|dzień|dnia|dob\\p{L}*", ["dzień", "dni", "dni", "dnia"]], tydz: ["t", 604800, "tydzień|tygodni\\p{L}*|tygodnie", ["tydzień", "tygodnie", "tygodni", "tygodnia"]]
  };
  const unitOf = w => { for (const k in J) if (new RegExp(`^(?:${J[k][2]})$`, "u").test(w)) return k; return null; };
  function convert(t) {
    t = t.replace(/(\d)[ \u00a0](?=\d{3}(?:\D|$))/g, "$1").replace(/(\d),(?=\d)/g, "$1.").replace(/(\d)(?=\p{L})/gu, "$1 ");
    let m = t.match(/^(?:ile (?:to jest |to |jest )?|zamień |przelicz )?(-?\d+(?:\.\d+)?) ?(?:stopni\p{L}* |stopień |° ?)?(celsjusza|c|fahrenheita|f) (?:na|w|to ile) (?:stopnie )?(celsjusza|c|fahrenheita|f)$/u);
    if (m) {
      const v = +m[1], c = m[2][0] === "c";
      if (c === (m[3][0] === "c")) return null;
      return `${num(v)} ${c ? "stopni Celsjusza" : "stopni Fahrenheita"} to ${num(c ? v * 9 / 5 + 32 : (v - 32) * 5 / 9, 1)} ${c ? "stopni Fahrenheita" : "stopni Celsjusza"}.`;
    }
    let v, a, b;
    if ((m = t.match(/^(?:ile (?:to jest |to |jest )?|zamień |przelicz )?(\d+(?:\.\d+)?) (\p{L}+) (?:na|w|to ile|ile to) (\p{L}+)$/u))) [v, a, b] = [+m[1], unitOf(m[2]), unitOf(m[3])];
    else if ((m = t.match(/^ile (?:jest )?(\p{L}+) (?:to|ma|mają|jest w|w|jest) (?:(\d+(?:\.\d+)?) )?(?:jedn\p{L}+ )?(\p{L}+)$/u))) [v, a, b] = [m[2] ? +m[2] : 1, unitOf(m[3]), unitOf(m[1])];
    if (!a || !b || a === b || J[a][0] !== J[b][0]) return null;
    const r = +(v * J[a][1] / J[b][1]).toPrecision(12), shown = Math.abs(r) >= 100 ? +r.toFixed(1) : +r.toFixed(3) || r;
    return `${num(v)} ${form(v, J[a][3])} to ${num(shown)} ${form(shown, J[b][3])}.`;
  }

  /* ---------- daty ---------- */
  const day0 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
  const shift = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const dmy = (d, y) => `${d.getDate()} ${MIES[d.getMonth()]}${y ? " " + d.getFullYear() : ""}`;
  function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return new Date(y, Math.floor(n / 31) - 1, n % 31 + 1); }
  const schoolEnd = y => { let d = new Date(y, 5, 21); while (d.getDay() !== 5) d = shift(d, 1); return d; };      // pierwszy piątek po 20 czerwca
  const nextOf = (now, f) => { const t = day0(now); let d = f(t.getFullYear()); return d < t ? f(t.getFullYear() + 1) : d; };
  const fixed = (m, d) => y => new Date(y, m - 1, d);
  const SWIETA = [
    [/^(?:letnich )?wakacj\p{L}*|^końca (?:roku szkolnego|szkoły)/u, "końca roku szkolnego", schoolEnd], [/^(?:wigili\p{L}*|świąt(?: bożego narodzenia)?|bożego narodzenia|gwiazdki)$/u, "Wigilii", fixed(12, 24)],
    [/^sylwestra$/, "sylwestra", fixed(12, 31)], [/^nowego roku|^końca roku$/, "Nowego Roku", fixed(1, 1)], [/^wielkanocy|^świąt wielkanocnych/, "Wielkanocy", easter], [/^mikołajek|^mikołaja/, "mikołajek", fixed(12, 6)],
    [/^walentynek/, "walentynek", fixed(2, 14)], [/^halloween/, "Halloween", fixed(10, 31)], [/^dnia dziecka/, "Dnia Dziecka", fixed(6, 1)], [/^dnia (?:matki|mamy)/, "Dnia Matki", fixed(5, 26)], [/^dnia (?:ojca|taty)/, "Dnia Ojca", fixed(6, 23)],
    [/^dnia babci/, "Dnia Babci", fixed(1, 21)], [/^dnia dziadka/, "Dnia Dziadka", fixed(1, 22)], [/^dnia kobiet/, "Dnia Kobiet", fixed(3, 8)], [/^(?:początku )?roku szkolnego|^szkoły/, "1 września", fixed(9, 1)], [/^majówki/, "majówki", fixed(5, 1)],
    [/^wiosny/, "wiosny", fixed(3, 21)], [/^lata$/, "lata", fixed(6, 21)], [/^jesieni/, "jesieni", fixed(9, 23)], [/^zimy/, "zimy", fixed(12, 21)]
  ];
  const MRX = MIES.join("|");
  const strictDate = (y, m, d) => { const x = new Date(y, m, d); return x.getMonth() === m ? x : null; };
  function readDate(t, now) {                 // "5 maja", "5 maja 2027", "5.05"
    let m = t.match(new RegExp(`^(\\d{1,2}) (${MRX})(?: (\\d{4}))?(?: roku)?$`)), mo, y;
    if (m) { mo = MIES.indexOf(m[2]); y = m[3]; }
    else if ((m = t.match(/^(\d{1,2})[./](\d{1,2})(?:[./](\d{4}))?$/))) { mo = m[2] - 1; y = m[3]; if (mo > 11) return null; }
    else return null;
    if (y) return strictDate(+y, mo, +m[1]);
    const t0 = day0(now), d = strictDate(t0.getFullYear(), mo, +m[1]);
    if (d && d >= t0) return d;
    for (let k = 1; k < 9; k++) { const x = strictDate(t0.getFullYear() + k, mo, +m[1]); if (x) return x; }
    return null;
  }
  function countdown(what, now) {
    what = what.replace(/^(?:najbliższ\p{L}+ |moich |naszych )/u, "");
    const t = day0(now); let name, d;
    if (/^(?:świąt|bożego|wigili|gwiazdki)/.test(what) && !/wielkan/.test(what) && t.getMonth() === 11 && t.getDate() >= 24 && t.getDate() <= 26) return t.getDate() === 24 && /wigili/.test(what) ? "Wigilia jest dzisiaj. Wesołych Świąt!" : "Święta są właśnie teraz. Wesołych Świąt!";
    if (/^weekendu/.test(what)) { if (t.getDay() === 6 || t.getDay() === 0) return "Weekend jest właśnie teraz."; name = "weekendu"; d = shift(t, 6 - t.getDay()); }
    else if (DNI_D.includes(what)) { const k = DNI_D.indexOf(what); name = what; d = shift(t, ((k - t.getDay() + 7) % 7) || 7); }
    else {
      const s = SWIETA.find(x => x[0].test(what));
      if (s) { name = s[1]; d = nextOf(now, s[2]); } else if ((d = readDate(what, now))) name = dmy(d, d.getFullYear() !== t.getFullYear());
    }
    if (!d) return null;
    const n = diff(t, d);
    if (n === 0) return "To dzisiaj!";
    if (n < 0) return `${cap(dmy(d, true))} już minął. To było ${dni(-n)} temu.`;
    const when = /\d/.test(name) ? DNI[d.getDay()] : `${DNI[d.getDay()]}, ${dmy(d)}`;
    return n === 1 ? `Do ${name} został 1 dzień. To jutro!` : `Do ${name} zostało ${dni(n)}. To ${when}.`;
  }

  /* ---------- miasta ---------- */
  const MIASTA = { elblągu: "Elbląg", gdańsku: "Gdańsk", gdyni: "Gdynia", sopocie: "Sopot", warszawie: "Warszawa", krakowie: "Kraków", wrocławiu: "Wrocław", poznaniu: "Poznań", łodzi: "Łódź", szczecinie: "Szczecin", bydgoszczy: "Bydgoszcz", lublinie: "Lublin", białymstoku: "Białystok", katowicach: "Katowice", olsztynie: "Olsztyn", toruniu: "Toruń", malborku: "Malbork", zakopanem: "Zakopane", kielcach: "Kielce", rzeszowie: "Rzeszów", opolu: "Opole", gliwicach: "Gliwice", częstochowie: "Częstochowa", radomiu: "Radom", koszalinie: "Koszalin", słupsku: "Słupsk", iławie: "Iława", ostródzie: "Ostróda", tczewie: "Tczew", braniewie: "Braniewo", fromborku: "Frombork", pasłęku: "Pasłęk", ełku: "Ełk", suwałkach: "Suwałki", "krynicy morskiej": "Krynica Morska", helu: "Hel", władysławowie: "Władysławowo", "nowym jorku": "Nowy Jork", londynie: "Londyn", paryżu: "Paryż", berlinie: "Berlin", rzymie: "Rzym", madrycie: "Madryt", barcelonie: "Barcelona", pradze: "Praga", wiedniu: "Wiedeń", atenach: "Ateny", lizbonie: "Lizbona", sztokholmie: "Sztokholm", kopenhadze: "Kopenhaga", amsterdamie: "Amsterdam", brukseli: "Bruksela", hamburgu: "Hamburg", dubaju: "Dubaj", stambule: "Stambuł", kairze: "Kair", hurghadzie: "Hurghada", antalyi: "Antalya", antalii: "Antalya", budapeszcie: "Budapeszt", bratysławie: "Bratysława", wilnie: "Wilno", kijowie: "Kijów", lwowie: "Lwów", zurychu: "Zurych", mediolanie: "Mediolan", wenecji: "Wenecja", neapolu: "Neapol", dublinie: "Dublin", helsinkach: "Helsinki", pekinie: "Pekin", seulu: "Seul", moskwie: "Moskwa" };
  const STREFY = { londynie: "Europe/London", "nowym jorku": "America/New_York", "los angeles": "America/Los_Angeles", chicago: "America/Chicago", miami: "America/New_York", tokio: "Asia/Tokyo", sydney: "Australia/Sydney", dubaju: "Asia/Dubai", pekinie: "Asia/Shanghai", seulu: "Asia/Seoul", moskwie: "Europe/Moscow", kijowie: "Europe/Kiev", stambule: "Europe/Istanbul", atenach: "Europe/Athens", lizbonie: "Europe/Lisbon", dublinie: "Europe/Dublin" };
  const cityNames = q => {
    if (MIASTA[q]) return [MIASTA[q]];
    const c = [cap(q)];
    if (/ie$/.test(q)) c.push(cap(q.slice(0, -2)), cap(q.slice(0, -2) + "a"), cap(q.slice(0, -2) + "o"));
    else if (/ach$/.test(q)) c.push(cap(q.slice(0, -3) + "e"), cap(q.slice(0, -3) + "y"), cap(q.slice(0, -3) + "i"));
    else if (/[uiy]$/.test(q)) c.push(cap(q.slice(0, -1)), cap(q.slice(0, -1) + "a"));
    else if (/a$/.test(q)) c.push(cap(q.slice(0, -1)));
    return c;
  };
  async function findCity(q, ctx) {
    for (const name of cityNames(q)) {
      const r = await ctx.get(`https://geocoding-api.open-meteo.com/v1/search?name=${enc(name)}&count=1&language=pl&format=json`);
      if (r.results && r.results[0]) { const x = r.results[0]; return { name: x.name, lat: x.latitude, lon: x.longitude, tz: x.timezone }; }
    }
    return null;
  }
  const NIEBO = { 0: "bezchmurnie", 1: "prawie bezchmurnie", 2: "częściowe zachmurzenie", 3: "pochmurno", 45: "mgła", 48: "mgła ze szronem", 51: "lekka mżawka", 53: "mżawka", 55: "gęsta mżawka", 56: "marznąca mżawka", 57: "marznąca mżawka", 61: "lekki deszcz", 63: "deszcz", 65: "ulewny deszcz", 66: "marznący deszcz", 67: "marznący deszcz", 71: "lekki śnieg", 73: "śnieg", 75: "obfity śnieg", 77: "drobny śnieg", 80: "przelotny deszcz", 81: "przelotny deszcz", 82: "gwałtowna ulewa", 85: "przelotny śnieg", 86: "śnieżyca", 95: "burza", 96: "burza z gradem", 99: "burza z gradem" };
  /* drugie źródło pogody (MET Norway), gdy pierwsze nie odpowiada */
  const MET = [[/thunder/, "burza", 9], [/heavysnow/, "obfity śnieg", 8], [/heavyrain|heavysleet/, "ulewny deszcz", 7], [/snowshowers/, "przelotny śnieg", 5], [/sleet/, "deszcz ze śniegiem", 6], [/lightsnow/, "lekki śnieg", 5], [/snow/, "śnieg", 6], [/rainshowers/, "przelotny deszcz", 4], [/lightrain/, "lekki deszcz", 4], [/rain/, "deszcz", 5], [/fog/, "mgła", 2], [/partlycloudy/, "częściowe zachmurzenie", 1], [/cloudy/, "pochmurno", 1], [/fair/, "prawie bezchmurnie", 1], [/clearsky/, "bezchmurnie", 1]];
  const metSky = c => { const m = MET.find(x => x[0].test(c || "")); return m ? { w: m[1], r: m[2] } : { w: "pogoda zmienna", r: 0 }; };
  function fromMet(r, tz, now) {
    const F = new Intl.DateTimeFormat("sv-SE", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }), by = {};
    for (const x of r.properties.timeseries) {
      const k = F.format(new Date(x.time)), d = by[k] = by[k] || { t: [], sky: {}, mm: 0 }, n = x.data.next_1_hours || x.data.next_6_hours;
      d.t.push(x.data.instant.details.air_temperature);
      if (n) { const s = metSky(n.summary.symbol_code), mm = n.details.precipitation_amount || 0; d.mm += mm; const o = d.sky[s.w] = d.sky[s.w] || { n: 0, r: s.r, mm: 0 }; o.n += x.data.next_1_hours ? 1 : 6; o.mm += mm; }
    }
    const days = []; let day = new Date(F.format(now) + "T12:00:00Z");
    for (let i = 0; i < 7; i++, day = new Date(+day + 864e5)) {
      const d = by[day.toISOString().slice(0, 10)]; if (!d) { days.push(null); continue; }
      const wet = d.mm >= .3, list = Object.entries(d.sky).filter(([, o]) => !wet || o.mm > 0).sort((a, b) => wet ? b[1].r - a[1].r || b[1].n - a[1].n : b[1].n - a[1].n);
      days.push({ min: Math.min(...d.t), max: Math.max(...d.t), sky: list.length ? list[0][0] : "pogoda zmienna", rain: wet ? `opady około ${num(d.mm, 1)} mm` : "bez opadów" });
    }
    const c = r.properties.timeseries[0].data;
    return { t: c.instant.details.air_temperature, sky: metSky((c.next_1_hours || c.next_6_hours).summary.symbol_code).w, days, rest: true };
  }
  async function forecast(city, ctx) {
    try {
      const r = await ctx.get(`https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,apparent_temperature,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=7`, 6000);
      const D = r.daily, sky = c => NIEBO[c] || "pogoda zmienna";
      return { t: r.current.temperature_2m, feels: r.current.apparent_temperature, sky: sky(r.current.weather_code), days: D.weather_code.map((c, i) => ({ min: D.temperature_2m_min[i], max: D.temperature_2m_max[i], sky: sky(c), rain: `szansa opadów ${D.precipitation_probability_max[i] ?? 0}%` })) };
    } catch (e) {
      return fromMet(await ctx.get(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${city.lat.toFixed(2)}&lon=${city.lon.toFixed(2)}`), city.tz || Intl.DateTimeFormat().resolvedOptions().timeZone, ctx.now());
    }
  }
  async function weather(t, ctx) {
    const now = ctx.now(); let off = 0, label = "Dziś";
    if (/pojutrze/.test(t)) [off, label] = [2, "Pojutrze"]; else if (/jutr/.test(t)) [off, label] = [1, "Jutro"];
    else { const k = DNI_B.findIndex(d => new RegExp(` we? ${d}(?: |$)`).test(" " + t)); if (k >= 0) { off = (k - now.getDay() + 7) % 7; label = off ? `W ${DNI_B[k]}`.replace("W wtorek", "We wtorek") : "Dziś"; } }
    const rest = (" " + t + " ").replace(new RegExp(` we? (?:${DNI_B.join("|")})(?= )`, "g"), " ").replace(/ (?:w weekend|na weekend|na dworze|na zewnątrz|na polu|(?:na )?(?:dziś|dzisiaj|jutro|pojutrze|teraz)|rano|wieczorem|po południu|w nocy|proszę)(?= )/g, " ").replace(/\s+/g, " ").trim();
    const m = rest.match(/(?:^| )(?:w|we|dla|na) (.+)$/) || rest.match(/^pogoda (.+)$/);
    let city = ctx.store.city;
    if (m && !(city = await findCity(m[1], ctx))) return { text: `Nie znalazłem miejsca „${m[1]}”. Spróbuj z nazwą miasta w mianowniku, np. „pogoda Gdańsk”.` };
    if (!city) return { text: "Dla jakiego miasta? Napisz albo powiedz jego nazwę, a zapamiętam ją na przyszłość.", ask: "city", then: t };
    const F = await forecast(city, ctx), R = x => Math.round(x) || 0, bare = n => (n < 0 ? "minus " : "") + Math.abs(n), upTo = n => deg(n).replace("stopień", "stopnia").replace("stopnie", "stopni");
    const line = (k, l) => { const d = F.days[k]; if (!d) return `${l}: brak prognozy.`; const a = R(d.min), b = R(d.max); return `${l} ${a === b ? "około " : `od ${bare(a)} do `}${upTo(b)}, ${d.sky}, ${d.rain}.`; };
    const sat = (6 - now.getDay() + 7) % 7;
    const text = /weekend/.test(t) ? `${city.name}. ${line(sat, "W sobotę")}${sat < 6 ? " " + line(sat + 1, "W niedzielę") : ""}` : off ? `${city.name}. ${line(off, label)}` : `${city.name}: teraz ${deg(R(F.t))}${F.feels == null ? "" : `, odczuwalnie ${bare(R(F.feels))}`}, ${F.sky}. ${line(0, F.rest ? "Do końca dnia" : "Dziś")} ${line(1, "Jutro")}`;
    return { text, speak: text.replace(/(\d+)%/g, "$1 procent").replace(/ mm\b/g, " milimetrów") };
  }

  /* ---------- waluty ---------- */
  const WALUTY = [["EUR", "euro", "euro"], ["USD", "dolar\\p{L}*(?: amerykańsk\\p{L}*)?", "dolar"], ["GBP", "funt\\p{L}*(?: szterling\\p{L}*| brytyjsk\\p{L}*)?", "funt"], ["CHF", "frank\\p{L}*(?: szwajcarsk\\p{L}*)?", "frank szwajcarski"], ["CZK", "koron\\p{L}* czesk\\p{L}*", "korona czeska"], ["NOK", "koron\\p{L}* norwesk\\p{L}*", "korona norweska"], ["SEK", "koron\\p{L}* szwedzk\\p{L}*", "korona szwedzka"], ["DKK", "koron\\p{L}* duńsk\\p{L}*", "korona duńska"], ["UAH", "hrywn\\p{L}*|hrywien", "hrywna"]];
  const ZL = "złot\\p{L}*|zł|pln|złotówk\\p{L}*|polskie";
  async function money(t, ctx) {
    t = t.replace(/(\d)[ \u00a0](?=\d{3}(?:\D|$))/g, "$1").replace(/(\d),(?=\d)/g, "$1.");
    for (const [code, rx, name] of WALUTY) {
      let m, back = false, v = 1;
      if (new RegExp(`^(?:jaki (?:jest )?)?kurs (?:${rx})$|^po ile (?:jest |stoi )?(?:${rx})$|^ile (?:kosztuje|stoi) (?:${rx})$`, "u").test(t)) m = 1;
      else if ((m = t.match(new RegExp(`^(?:ile (?:to jest |to |jest )?|zamień |przelicz )?(\\d+(?:\\.\\d+)?) ?(?:${rx})(?: (?:na|w|to ile) (?:${ZL})(?: \\p{L}+)?)?$`, "u")))) v = +m[1];
      else if ((m = t.match(new RegExp(`^(?:ile (?:to jest |to |jest )?|zamień |przelicz )?(\\d+(?:\\.\\d+)?) ?(?:${ZL}) (?:na|w|to ile) (?:${rx})$`, "u")))) { v = +m[1]; back = true; }
      if (!m) continue;
      const r = await ctx.get(`https://api.nbp.pl/api/exchangerates/rates/a/${code.toLowerCase()}/?format=json`), k = r.rates[0].mid, d = new Date(r.rates[0].effectiveDate + "T12:00:00");
      const zl = x => x.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+,)/g, NB);
      return { text: (back ? `${num(v)} zł to ${zl(v / k)} ${code}.` : v === 1 ? `1 ${name} to ${k.toFixed(4).replace(".", ",").replace(/0{1,2}$/, "")} zł.` : `${num(v)} ${code} to ${zl(v * k)} zł.`) + ` To średni kurs NBP z ${dmy(d)}, w kantorze będzie trochę inny.` };
    }
    return null;
  }

  /* ---------- Wikipedia ---------- */
  const SKROTY = /(?:^|[ (])(?:ur|zm|np|m\.in|tzw|ok|im|św|ks|dr|prof|gen|al|ul|łac|ang|niem|fr|gr|wł|hiszp|ros|właśc|pol|tj|itp|itd|in|r|w|wg|n\.e|p\.n\.e|nr|pw|ww|jr|[\p{L}])\.$/iu;
  function sentences(s, max) {
    const out = []; let cur = "";
    for (const part of s.split(/(?<=[.!?]) (?=[\p{Lu}„\d])/u)) { cur += (cur ? " " : "") + part; if (!SKROTY.test(cur)) { out.push(cur); cur = ""; } }
    if (cur) out.push(cur);
    let r = out[0] || "";
    for (let i = 1; i < out.length && r.length + out[i].length < max; i++) r += " " + out[i];
    return r;
  }
  const spoken = s => { let p; do { p = s; s = s.replace(/ ?\([^()]*\)/g, ""); } while (s !== p); return s.replace(/ ?\[[^\]]*\]/g, "").replace(/ ,/g, ","); };
  const google = q => ({ t: "Szukaj w Google", u: "https://www.google.com/search?q=" + enc(q) });
  async function wiki(q, ctx, sure) {
    const s = await ctx.get(`https://pl.wikipedia.org/w/api.php?action=query&list=search&srsearch=${enc(q)}&srlimit=4&srnamespace=0&format=json&origin=*`);
    for (const h of (s.query && s.query.search || []).slice(0, 3)) {
      if (/ujednoznacznienie/.test(h.title)) continue;
      const p = await ctx.get(`https://pl.wikipedia.org/api/rest_v1/page/summary/${enc(h.title.replace(/ /g, "_"))}`);
      if (p.type === "disambiguation" || !p.extract) continue;
      const text = sentences(p.extract, 430);
      return { head: sure ? "" : `Najbliższe hasło: ${p.title}`, text, speak: sentences(spoken(p.extract), 330), links: [{ t: "Czytaj w Wikipedii", u: p.content_urls && p.content_urls.mobile ? p.content_urls.mobile.page : "https://pl.wikipedia.org/wiki/" + enc(h.title) }, google(q)] };
    }
    return { text: "Nie znalazłem tego w Wikipedii.", links: [google(q)] };
  }

  /* ---------- aplikacje ---------- */
  const APKI = [["YouTube", /^(?:youtube|you tube|jutub\p{L}*|yt)$/u, "youtube://", "https://m.youtube.com"], ["Spotify", /^spotify$/, "spotify://", "https://open.spotify.com"], ["TikTok", /^(?:tiktok\p{L}*|tik tok\p{L}*)$/u, "snssdk1233://", "https://www.tiktok.com"], ["Instagram", /^(?:instagram\p{L}*|insta|ig)$/u, "instagram://app", "https://www.instagram.com"],
    ["Roblox", /^roblox\p{L}*$/u, "roblox://", "https://www.roblox.com"], ["Discord", /^discord\p{L}*$/u, "discord://", "https://discord.com/app"], ["WhatsApp", /^whats ?app\p{L}*$/u, "whatsapp://", "https://web.whatsapp.com"], ["Messenger", /^messenger\p{L}*$/u, "fb-messenger://", "https://www.messenger.com"], ["Snapchat", /^snap(?:chat)?\p{L}*$/u, "snapchat://", "https://www.snapchat.com"],
    ["Netflix", /^netflix\p{L}*$/u, "nflx://", "https://www.netflix.com"], ["Mapy Google", /^(?:google maps|mapy google|google mapy)$/, "comgooglemaps://", "https://maps.google.com"], ["Mapy", /^map[yę]$/, "maps://", "https://maps.apple.com"], ["Zdjęcia", /^(?:zdjęcia|galeri\p{L}*)$/u, "photos-redirect://"], ["Muzyka", /^(?:muzykę|muzyka|apple music)$/, "music://"], ["Kalendarz", /^kalendarz$/, "calshow://"], ["Wiadomości", /^(?:wiadomości|smsy?|imessage)$/, "sms:"], ["Skróty", /^skróty$/, "shortcuts://"],
    ["Gmail", /^gmail\p{L}*$/u, "googlegmail://", "https://mail.google.com"], ["Facebook", /^(?:facebook\p{L}*|fb)$/u, "fb://", "https://m.facebook.com"], ["Twitch", /^twitch\p{L}*$/u, "twitch://", "https://m.twitch.tv"], ["GitHub", /^github\p{L}*$/u, "https://github.com"], ["Google", /^google$/, "https://www.google.com"], ["Wikipedia", /^wikipedi\p{L}*$/u, "https://pl.wikipedia.org"]];
  const JEZYKI = { angielsk: "en", niemieck: "de", hiszpańsk: "es", francusk: "fr", włosk: "it", rosyjsk: "ru", ukraińsk: "uk", czesk: "cs", polsk: "pl", japońsk: "ja", chińsk: "zh-CN", koreańsk: "ko", szwedzk: "sv", norwesk: "no", portugalsk: "pt", łacińsk: "la", łacin: "la" };
  const lang = w => { for (const k in JEZYKI) if (w.startsWith(k)) return JEZYKI[k]; return null; };
  const translate = (text, to) => ({ text: `Najlepiej przetłumaczy to Tłumacz Google. Otwórz go, tekst jest już wpisany.`, links: [{ t: "Otwórz tłumaczenie", u: `https://translate.google.com/?sl=auto&tl=${to}&text=${enc(text)}&op=translate` }] });

  const KOLORY = { niebieski: "#5ad7ff", błękitny: "#5ad7ff", czerwony: "#ff7070", zielony: "#62e08c", fioletowy: "#b794ff", różowy: "#ff78c2", pomarańczowy: "#ffa552", żółty: "#ffdc5a", złoty: "#ffcf5a", biały: "#eef6fa", miętowy: "#6be8cb", turkusowy: "#55e3dc" };
  const ZARTY = ["Dlaczego komputer poszedł do lekarza? Bo złapał wirusa.", "Co mówi ściana do ściany? Spotkajmy się w rogu.", "Jak się nazywa bumerang, który nie wraca? Patyk.", "Co robi informatyk, kiedy mu zimno? Siada w kącie, bo tam jest 90 stopni.", "Dlaczego podręcznik do matematyki jest smutny? Bo ma same zadania i problemy.", "Co mówi zero do ósemki? Fajny pasek!", "Ilu programistów trzeba, żeby wkręcić żarówkę? Żadnego. To problem sprzętowy.", "Nauczyciel: Jasiu, podaj dwa zaimki. Jaś: Kto, ja? Nauczyciel: Brawo, piątka!", "Dlaczego duch nie umie kłamać? Bo widać go na wylot.", "Jak się nazywa latający kot? Kotlet.", "Mama pyta: Jasiu, czemu masz mokrą głowę? Dawałem rybkom buziaka na dobranoc.", "Co mówi jedno morze do drugiego? Nic. Tylko macha falą."];
  const UMIEM = "Umiem: pogodę, liczenie, zamianę jednostek i walut, daty i odliczanie, hasła z Wikipedii, notatki, losowanie, żarty oraz otwieranie aplikacji i tłumacza. Nie mam AI, więc nie porozmawiam o wszystkim jak Claude.";

  /* ---------- rozumienie ---------- */
  const clean = t => t.toLowerCase().replace(/[„”"'’!?…]/g, " ").replace(/[.,;:](?=\s|$)/g, " ").replace(/\s+/g, " ").trim();
  const WAKE = /^\s*(?:(?:hej|hey|ej|ok|okej|dobra)[ ,]+)?(?:jarvis\p{L}*|jarwis\p{L}*|dżarwis\p{L}*|dżarvis\p{L}*|javis)(?![\p{L}])[\s,:!.]*/iu;

  async function answer(raw, ctx) {
    const S = ctx.store, now = ctx.now();
    const said = raw.replace(WAKE, "").trim();
    let t = clean(said), m;
    if (!t) return { text: raw.trim() ? "Słucham." : "Nic nie usłyszałem. Spróbuj jeszcze raz.", ask: "any" };

    /* notatki: na oryginalnym tekście, żeby zostały wielkie litery */
    if ((m = said.match(/^(?:zapisz|zanotuj|zapamiętaj|dodaj (?:notatkę|zadanie|do listy|do notatek|do zadań))(?: (?:mi|sobie|notatkę|że|żeby|w notatkach))*\s*[:,]?\s+(.+)$/iu))) { S.notes.push(m[1].trim()); ctx.save(); return { text: `Zapisane: ${m[1].trim()}`, notes: true }; }
    if (/^(?:usuń|skasuj|wyczyść) (?:wszystkie |całą |moje )*(?:notatki|zadania|listę|wszystko)(?: zadań| notatek)?$/.test(t)) { if (!S.notes.length) return { text: "Lista jest pusta." }; const old = S.notes.slice(); S.notes.length = 0; ctx.save(); return { text: "Lista wyczyszczona.", undo: old }; }
    if ((m = t.match(/^(?:usuń|skreśl|skasuj|odhacz|zrobione)(?: (?:notatkę|zadanie|punkt|numer|nr|pozycję))* (\d+)$/))) { const i = m[1] - 1; if (!S.notes[i]) return { text: `Nie masz punktu ${m[1]}.`, notes: true }; const old = S.notes.slice(), x = S.notes.splice(i, 1)[0]; ctx.save(); return { text: `Usunięte: ${x}`, notes: true, undo: old }; }
    if (/^(?:co mam |co jest )?(?:zapisane|do zrobienia|na liście)$|^(?:pokaż |przeczytaj |jakie mam )?(?:moje |moją )?(?:notatki|notatkę|zadania|listę|listę zadań)$|^co (?:zapisałem|miałem zrobić|mam zapisane|mam do zrobienia)/.test(t)) return S.notes.length ? { text: S.notes.length === 1 ? "Masz zapisaną jedną rzecz:" : `Masz zapisane ${S.notes.length} ${form(S.notes.length, ["rzecz", "rzeczy", "rzeczy"])}:`, speak: S.notes.map((x, i) => `${i + 1}: ${x}`).join(". "), notes: true } : { text: "Nie masz nic zapisanego. Powiedz na przykład: zapisz, kupić chleb." };

    t = wordsToDigits(t);

    /* rozmowa */
    if (/^(?:hej|cześć|siema|siemka|elo|witaj|yo|hejka|hello|dzień dobry|dobry wieczór|dobry)$/.test(t)) return { text: `${now.getHours() < 5 || now.getHours() >= 18 ? "Dobry wieczór" : "Dzień dobry"}. Co robimy?` };
    if (/^(?:co (?:umiesz|potrafisz)|pomoc|help|jak (?:cię |z ciebie )?(?:używać|korzystać))/.test(t)) return { text: UMIEM, ideas: true };
    if (/^(?:kim jesteś|jak (?:masz na imię|się nazywasz)|co to za aplikacja|czym jesteś)$/.test(t)) return { text: "Jestem Jarvis, wersja na telefon. Działam bez komputera i bez Claude." };
    if (/^kto cię (?:stworzył|zrobił|zbudował)/.test(t)) return { text: "Ty mnie wymyśliłeś, a Claude napisał kod." };
    if (/^(?:dzięki|dziękuję|dziękuje|super|ekstra|spoko|ok|okej|dobra)(?: \p{L}+)?$/u.test(t)) return { text: pick(["Nie ma sprawy.", "Do usług.", "Polecam się."]) };
    if (/^(?:jak się masz|co tam|co słychać|jak leci|wszystko dobrze)/.test(t)) return { text: "Wszystkie systemy działają. A u ciebie?" };
    if (/^wesołych świąt/.test(t)) return { text: "Wesołych Świąt! Dużo prezentów i spokojnego odpoczynku." };
    if (/^szczęśliwego nowego roku/.test(t)) return { text: "Szczęśliwego Nowego Roku! Oby był lepszy od poprzedniego." };
    if (/^(?:dobranoc|do jutra|pa|na razie|do widzenia)$/.test(t)) return { text: now.getHours() >= 20 || now.getHours() < 5 ? "Dobranoc. Będę tu jutro." : "Do usłyszenia." };
    if (/^(?:powtórz|co mówiłeś|jeszcze raz)/.test(t)) return S.last ? { text: S.last } : { text: "Jeszcze nic nie mówiłem." };
    if (/żart|dowcip|suchar|rozśmiesz/.test(t)) { let j; do j = pick(ZARTY); while (j === S.last); return { text: j }; }

    /* ustawienia */
    if (/^(?:(?:bądź )?cicho|wycisz się|nie mów|wyłącz (?:swój )?głos|milcz)$/.test(t)) { S.voice = false; ctx.save(); return { text: "Dobrze, od teraz tylko piszę. Powiedz „mów”, żeby włączyć głos.", set: true }; }
    if (/^(?:mów|włącz (?:swój )?głos|odezwij się)$/.test(t)) { S.voice = true; ctx.save(); return { text: "Głos włączony.", set: true }; }
    if (/^(?:zmień |ustaw |daj )?kolor|^(?:zmień się na|bądź) /.test(t)) { const k = Object.keys(KOLORY).find(c => t.includes(c.slice(0, -1))); if (k) { S.color = KOLORY[k]; ctx.save(); return { text: `Kolor ${k} ustawiony.`, set: true }; } if (/kolor/.test(t)) return { text: `Znam kolory: ${Object.keys(KOLORY).join(", ")}.` }; }
    if ((m = t.match(/^(?:moje miasto to|ustaw miasto(?: na)?|mieszkam w|zmień miasto(?: na)?) (.+)$/))) { const c = await findCity(m[1], ctx); if (!c) return { text: "Nie znalazłem takiego miasta." }; S.city = c; ctx.save(); return { text: `Zapamiętałem: ${c.name}.`, set: true }; }

    /* czas i daty */
    if ((m = t.match(/^(?:która|jaka) (?:jest )?(?:teraz )?godzina(?: teraz)? w (.+)$/))) { const z = STREFY[m[1]] || (MIASTA[m[1]] ? "Europe/Warsaw" : null); if (z && (STREFY[m[1]] || true)) { if (!STREFY[m[1]] && !/^(?:elbl|gda|gdy|sop|war|kra|wro|poz|łodz|szcz|byd|lubl|biał|kat|ols|tor|berl|pary|rzym|madr|barc|prad|wied|brat|buda|amst|bruk|kope|szto|zury|medi|wene|neap)/.test(m[1])) return { text: "Tej strefy czasowej nie znam.", links: [google(t)] }; return { text: `Jest tam ${new Intl.DateTimeFormat("pl-PL", { hour: "2-digit", minute: "2-digit", timeZone: z }).format(now)}.` }; } return { text: "Tej strefy czasowej nie znam.", links: [google(t)] }; }
    if (/^(?:która|jaka) (?:jest )?(?:teraz )?godzina(?: teraz)?$|^(?:podaj |powiedz )?godzin[aęy]$|^która jest$/.test(t)) return { text: `Jest ${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}.` };
    if (/^(?:jaki|który) (?:jest |mamy )?(?:dzisiaj|dziś)?(?: jest| mamy)? ?(?:dzień|dzisiaj|dziś)?(?: tygodnia)?(?: dzisiaj| dziś)?$|^(?:jaka jest |jaką mamy |jaka |podaj )?(?:dzisiejsza |dzisiejszą |dzisiaj )?dat[aęy]$|^co (?:dzisiaj|dziś) (?:jest )?za dzień$/.test(t)) return { text: `Dziś jest ${DNI[now.getDay()]}, ${dmy(now, true)}.` };
    if ((m = t.match(/^(?:jaki|który) (?:to )?(?:dzień |dzień tygodnia )?(?:będzie|był|wypada|jest)?(?: dzień)?(?: tygodnia)? ?(jutro|pojutrze|wczoraj)$/))) { const d = shift(now, { jutro: 1, pojutrze: 2, wczoraj: -1 }[m[1]]); return { text: `${cap(m[1])} ${m[1] === "wczoraj" ? "była" : "będzie"} ${DNI[d.getDay()]}, ${dmy(d)}.`.replace(/była (poniedziałek|wtorek|czwartek|piątek)/, "był $1") }; }
    if ((m = t.match(/^(?:w )?jaki (?:to )?(?:dzień )?(?:tygodnia )?(?:będzie |był |wypada |jest |wypadnie )?(?:dzień )?(?:tygodnia )?(.+)$/)) || (m = t.match(/^kiedy (?:wypada|jest|będzie|są|wypadają) (.+)$/))) {
      const d = readDate(m[1], now); if (d) return { text: `${dmy(d, true)} to ${DNI[d.getDay()]}.` };
      if (/^kiedy/.test(t)) { const map = { wielkanoc: "wielkanocy", święta: "świąt", wakacje: "wakacji", "dzień matki": "dnia matki", "dzień mamy": "dnia matki", "dzień ojca": "dnia ojca", "dzień taty": "dnia ojca", "dzień dziecka": "dnia dziecka", "dzień kobiet": "dnia kobiet", "dzień babci": "dnia babci", "dzień dziadka": "dnia dziadka", majówka: "majówki", wigilia: "wigilii", sylwester: "sylwestra", walentynki: "walentynek", mikołajki: "mikołajek", "koniec roku szkolnego": "końca roku szkolnego", "początek roku szkolnego": "początku roku szkolnego" }, x = countdown(map[m[1]] || m[1], now); if (x) return { text: x }; }
    }
    if ((m = t.match(/^(?:za )?ile (?:jest |zostało |jeszcze )*(?:dni|czasu)?(?: jest| zostało| jeszcze| pozostało)* ?do (.+)$/)) || (m = t.match(/^(?:odliczanie|odlicz|dni) do (.+)$/))) {
      if (/^ferii/.test(m[1])) return { text: "Ferie zimowe zależą od województwa. Podaj datę, na przykład: ile dni do 1 lutego." };
      const x = countdown(m[1], now); return { text: x || "Nie znam tej daty. Podaj ją na przykład tak: ile dni do 5 maja." };
    }

    /* liczenie, jednostki, waluty */
    let x = math(t) || convert(t); if (x) return { text: x };
    const kasa = await money(t, ctx); if (kasa) return kasa;

    /* losowanie */
    if (/monet[ęąa]|orzeł czy reszka/.test(t)) return { text: pick(["Orzeł.", "Reszka."]) };
    if (/kostk[ęiąa]/.test(t) && /rzu|los|kul/.test(t)) return { text: `Wypadło ${1 + Math.floor(Math.random() * 6)}.` };
    if ((m = t.match(/(?:wylosuj|losuj|losowa) (?:mi )?(?:liczb[ęa] )?(?:od (\d+) )?do (\d+)/))) { const a = +(m[1] || 1), b = +m[2]; return b > a ? { text: `Wylosowałem ${num(a + Math.floor(Math.random() * (b - a + 1)))}.` } : { text: "Druga liczba musi być większa od pierwszej." }; }
    if ((m = t.match(/^(?:wybierz|co wybrać|wylosuj)(?: między)? (.+)$/)) && / (?:czy|albo|lub|i) |,/.test(m[1])) return { text: `${cap(pick(m[1].split(/ (?:czy|albo|lub|i) |, ?/).filter(Boolean)).trim())}.` };

    /* pogoda */
    if (/pogod|ile (?:jest )?stopni|jaka (?:jest )?temperatura|czy (?:będzie |jest |teraz |dziś |dzisiaj |jutro |pojutrze )*(?:pada|padać|padał|śnieg|deszcz|spadnie|zimno|ciepło|mróz|mroźno|ślisko)/.test(t)) return weather(t, ctx);

    /* sprzęt w domu i rzeczy, których strona na iPhonie nie potrafi */
    if (/(?:komp|komputer|laptop|telewizor|\btv\b)/.test(t) && /włącz|wyłącz|wycisz|uśpij|zablokuj|ścisz|głośniej|uruchom|zamknij|koniec na dziś/.test(t) || /^koniec na dziś$/.test(t)) return { text: "Sprzętem w domu steruje pilot Jarvisa. Otwórz go w domowym Wi‑Fi, a komputer musi być włączony." };
    if (/^(?:ustaw |włącz |nastaw )?(?:budzik|minutnik|alarm|stoper|timer)|^(?:obudź|przypomnij)/.test(t)) { const what = said.replace(/^(?:przypomnij)(?: mi)?(?: o| żeby|, żeby)?\s*/iu, ""); return { text: "Budzika ani przypomnień nie ustawię, bo iPhone nie pozwala na to stronom. Mogę to zapisać w notatkach.", save: /^przypomnij/i.test(said) && what ? what : null }; }
    if (/^(?:zadzwoń|wyślij|napisz do|sms do)/.test(t)) return { text: "Dzwonić ani wysyłać wiadomości nie umiem. Zrób to w telefonie." };

    /* otwieranie, muzyka, szukanie, tłumaczenie */
    if ((m = t.match(/^(?:otwórz|włącz|odpal|uruchom|przejdź do|wejdź na)(?: mi)?(?: (?:aplikację|apkę|stronę))? (.+)$/))) { const a = APKI.find(q => q[1].test(m[1])); if (a) return { text: `Stuknij przycisk, żeby otworzyć ${a[0]}.`, speak: `${a[0]} gotowe.`, links: [{ t: `Otwórz ${a[0]}`, u: a[2] }, ...(a[3] ? [{ t: "W przeglądarce", u: a[3] }] : [])] }; if (/^(?:otwórz|uruchom|odpal|przejdź|wejdź)/.test(t)) return { text: `Nie znam aplikacji „${m[1]}”.`, links: [google(m[1])] }; t = "puść " + m[1]; }
    if ((m = t.match(/^(?:puść|zagraj|odtwórz)(?: mi)?(?: (?:piosenkę|utwór|muzykę))? (.+)$/))) return { text: `Gdzie puścić: ${m[1]}?`, speak: "Wybierz, gdzie puścić.", links: [{ t: "YouTube", u: "https://www.youtube.com/results?search_query=" + enc(m[1]) }, { t: "Spotify", u: "https://open.spotify.com/search/" + enc(m[1]) }] };
    if ((m = t.match(/^(?:wyszukaj|szukaj|poszukaj|znajdź|wygoogluj|wygugluj)(?: mi)?(?: (?:w google|w internecie))? (.+)$/))) { const y = m[1].match(/^(?:na youtube|na yt) (.+)$|^(.+) na (?:youtube|yt)$/); return y ? { text: `Szukam na YouTube: ${y[1] || y[2]}.`, links: [{ t: "Otwórz YouTube", u: "https://www.youtube.com/results?search_query=" + enc(y[1] || y[2]) }] } : { text: `Szukam: ${m[1]}.`, links: [google(m[1])] }; }
    if ((m = said.match(/^przetłumacz(?: mi)?(?: to)?(?: na (\p{L}+))?\s*[:,]?\s+(.+)$/iu))) return translate(m[2], lang((m[1] || "angielski").toLowerCase()) || "en");
    if ((m = t.match(/^jak (?:jest|będzie|powiedzieć|się mówi|napisać) po (\p{L}+) (.+)$/u)) && lang(m[1])) return translate(m[2], lang(m[1]));
    if ((m = t.match(/^(?:jak (?:jest|będzie|powiedzieć|się mówi|napisać)|co (?:to )?znaczy) (.+) po (\p{L}+)$/u)) && lang(m[2])) return translate(m[1], lang(m[2]));

    /* wiedza */
    if ((m = t.match(/^(?:kto to(?: jest| był| była| są| byli)?|kim (?:jest|był|była|są|byli)|co to(?: jest| są| był| była| było| znaczy| za)?|czym (?:jest|są|był|była|było)|co (?:oznacza|znaczy)|opowiedz(?: mi)? (?:coś )?o|co (?:wiesz|wiadomo) o|wikipedia|wytłumacz(?: mi)?(?: co to)?(?: jest)?|wyjaśnij(?: mi)?(?: co to)?(?: jest)?) (.+)$/))) return wiki(m[1], ctx, true);
    const core = t.split(" ").filter(w => !/^(?:a|i|czy|co|jak|jaki|jaka|jakie|który|która|które|kto|kiedy|gdzie|dlaczego|czemu|po|ile|jest|są|był|była|było|ma|mają|lat|to|w|na|z|ze|do|od|o|się|mi|powiedz|podaj|proszę|największ\p{L}*x)$/u.test(w)).join(" ");
    if (core.length < 3) return { text: "Tego nie zrozumiałem. Zapytaj: co umiesz?", links: [google(said)] };
    return wiki(core, ctx, false);
  }

  root.Brain = { answer, findCity, KOLORY, clean, math, convert, countdown, num, wordsToDigits, sentences, spoken, easter, schoolEnd, DNI, MIES };
  if (typeof module !== "undefined") module.exports = root.Brain;
})(typeof globalThis !== "undefined" ? globalThis : this);
