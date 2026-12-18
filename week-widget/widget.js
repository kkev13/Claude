const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
// The moon (Meeus, Astronomical Algorithms, chapter 49: right to about 3 minutes). moonPhase(k) is the moment in ms of phase k: whole numbers are new moons, + 0.25 the first quarter, + 0.5 the full moon, + 0.75 the last quarter.
const moonPhase = k => {
  const T = k / 1236.85, E = 1 - 0.002516 * T, r = Math.PI / 180, q = Math.round((k % 1 + 1) % 1 * 4);
  const M = (2.5534 + 29.1053567 * k) * r, A = (201.5643 + 385.81693528 * k + 0.0107582 * T * T) * r, F = (160.7108 + 390.67050284 * k - 0.0016118 * T * T) * r, O = (124.7746 - 1.56375588 * k) * r, s = Math.sin, c = Math.cos;
  const fix = q % 2 === 0
    ? (q ? -0.40614 : -0.4072) * s(A) + (q ? 0.17302 : 0.17241) * E * s(M) + (q ? 0.01614 : 0.01608) * s(2 * A) + (q ? 0.01043 : 0.01039) * s(2 * F) + (q ? 0.00734 : 0.00739) * E * s(A - M) - (q ? 0.00515 : 0.00514) * E * s(A + M) + (q ? 0.00209 : 0.00208) * E * E * s(2 * M)
      - 0.00111 * s(A - 2 * F) - 0.00057 * s(A + 2 * F) + 0.00056 * E * s(2 * A + M) - 0.00042 * s(3 * A) + 0.00042 * E * s(M + 2 * F) + 0.00038 * E * s(M - 2 * F) - 0.00024 * E * s(2 * A - M) - 0.00017 * s(O)
    : -0.62801 * s(A) + 0.17172 * E * s(M) - 0.01183 * E * s(A + M) + 0.00862 * s(2 * A) + 0.00804 * s(2 * F) + 0.00454 * E * s(A - M) + 0.00204 * E * E * s(2 * M) - 0.0018 * s(A - 2 * F) - 0.0007 * s(A + 2 * F) - 0.0004 * s(3 * A)
      - 0.00034 * E * s(2 * A - M) + 0.00032 * E * s(M + 2 * F) + 0.00032 * E * s(M - 2 * F) - 0.00028 * E * E * s(A + 2 * M) + 0.00027 * E * s(2 * A + M) - 0.00017 * s(O)
      + (q === 1 ? 1 : -1) * (0.00306 - 0.00038 * E * c(M) + 0.00026 * c(A));
  return (2451550.09766 + 29.530588861 * k + 0.00015437 * T * T + fix - 2440587.5) * DAY - 70000;   // the tables give Terrestrial Time, which is about 70 s ahead of the clocks
};
const MOON_0 = 10962.76, MOON_MONTH = 29.530588861;   // the new moon of k = 0 (Jan 6 2000), in days since 1970, and the mean month in days: only to find the k near a moment
// The Vietnamese lunar calendar, on the new moons of moonPhase (parts.js), in Vietnam's zone (UTC+7).
// A lunar month starts on the day of its new moon there. Month 11 holds the winter solstice; a year of 13 months repeats the first month with no new solar term.
const INT = Math.floor, PI = Math.PI, DR = PI / 180, VN = 7 / 24;
const nm = k => INT(moonPhase(k) / DAY + VN), kOf = day => INT((day - MOON_0) / MOON_MONTH);
const sunLong = jdn => { const T = (jdn - 2451545) / 36525, T2 = T * T, M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L = (280.46645 + 36000.76983 * T + 0.0003032 * T2 + (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(DR * M) + (0.019993 - 0.000101 * T) * Math.sin(DR * 2 * M) + 0.00029 * Math.sin(DR * 3 * M)) * DR;
  return L - PI * 2 * INT(L / (PI * 2)); };
const termOf = day => INT(sunLong(day + 2440588 - 0.5 - VN) / PI * 6);   // the solar term in force at the start of that day, 0 to 11
const month11 = y => { const k = kOf(dayAt(y, 12, 31)), a = nm(k); return termOf(a) >= 9 ? nm(k - 1) : a; };
const leapOff = a11 => { const k = Math.round((a11 - MOON_0) / MOON_MONTH); let last, i = 1, arc = termOf(nm(k + i)); do { last = arc; arc = termOf(nm(k + ++i)); } while (arc !== last && i < 14); return i - 1; };
const LUNAR = new Map(), lunarOf = day => { if (LUNAR.has(day)) return LUNAR.get(day);   // [day, month, leap]
  const k = kOf(day), y = partsOf(day).year;
  let start = nm(k + 1); if (start > day) start = nm(k); if (start > day) start = nm(k - 1);
  let a11 = month11(y), b11 = a11; if (a11 >= start) a11 = month11(y - 1); else b11 = month11(y + 1);
  const diff = Math.round((start - a11) / MOON_MONTH); let m = diff + 11, leap = false;
  if (b11 - a11 > 365) { const lo = leapOff(a11); if (diff >= lo) { m = diff + 10; leap = diff === lo; } }
  const r = [day - start + 1, m > 12 ? m - 12 : m, leap]; LUNAR.set(day, r); return r; };
// Under a date, as Vietnamese calendars write it: the lunar day, and "Thg 11" on the first of a lunar month.
const lunarShort = day => { const [d, m, leap] = lunarOf(day); return d === 1 ? "Thg " + m + (leap ? "n" : "") : String(d); };
const lunarFull = day => { const [d, m, leap] = lunarOf(day); return "ÂL " + d + "/" + m + (leap ? " nhuận" : ""); };
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);

const { ground, ink, muted, accent, t, second, root: base } = system({ ground: { light: "#FFFFFF", dark: "#111214" }, well: { light: "#F2F2F4", dark: "#1E1F22" }, ink: { light: "#111111", dark: "#F2F2F2" }, gray: { light: "#111111B3", dark: "#F2F2F2B3" }, muted: { light: "#1111119E", dark: "#F2F2F28C" }, accent: { light: "#C8262E", dark: "#FF6B6B" } });
const SPAN = 28, CAP = 150, TEN = 600000, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
// Keep only the event's id from its link, to save room: the Link is built again in render().
const LINK = "https://www.google.com/calendar/event?eid=", eidOf = u => { const m = typeof u === "string" && /^https:\/\/www\.google\.com\/calendar\/event\?eid=([A-Za-z0-9_-]+)(&|$)/.exec(u); return m ? m[1] : ""; };
// "+" opens Google Calendar's new-event page for that day, as an all-day item: the widget cannot take typing.
const ymd = d => { const p = partsOf(d); return p.year + String(p.month).padStart(2, "0") + String(p.n).padStart(2, "0"); };
const addUrl = d => "https://calendar.google.com/calendar/r/eventedit?dates=" + ymd(d) + "/" + ymd(d + 1);
const iso = d => { const p = partsOf(d), two = n => String(n).padStart(2, "0"); return p.year + "-" + two(p.month) + "-" + two(p.n) + "T00:00:00"; };

// Google leaves the list out when there is no event. Another shape is a failure.
const rowsOf = ({ data: d }, zone) => {
  if (d && d.timeZone && d.events === undefined && !d.nextPageToken) return [];
  if (!d || !Array.isArray(d.events)) throw new Error("list_events gave another shape");
  return d.events.filter(e => e && e.status !== "cancelled" && !/^working/i.test(e.eventType || "") && !e.attendees?.some?.(p => p?.self && p.responseStatus === "declined")).map(e => {
    const allDay = !e.start?.dateTime, a = allDay ? 0 : Date.parse(e.start.dateTime), b = allDay ? 0 : Date.parse(e.end?.dateTime);
    const s = dayOf(allDay ? e.start?.date : a, zone), end = allDay ? dayOf(e.end?.date, zone) - 1 : dayOf(Math.max(a, b - 1), zone);
    return { id: String(e.id || e.summary || s), t: String(e.summary || "Busy"), s, e: isNaN(end) ? s : Math.max(s, end), a, b: isNaN(b) ? a : b, u: eidOf(e.htmlLink) };
  }).filter(x => !isNaN(x.s));
};
const on = (x, d) => x.s <= d && x.e >= d;
// Open first, then to-dos of the whole day, then by time.
const itemsOf = (s, d) => s.events.filter(x => on(x, d)).map(x => ({ ...x, d, key: x.id + "@" + d, done: !!s.done[x.id + "@" + d] }))
  .sort((p, q) => (p.a && p.s === d ? 1 : 0) - (q.a && q.s === d ? 1 : 0) || p.a - q.a);
// The picked day whole, then each later item once, on the day it starts.
const agenda = (s, d) => [...itemsOf(s, d), ...daysFrom(d + 1, SPAN).flatMap(n => itemsOf(s, n).filter(x => x.s === n))].slice(0, 40);
const viewOf = (s, today) => (s.selOn === today && typeof s.sel === "number" ? s.sel : today);

widget = {
  layout: 2,
  initialState: { events: [], from: 0, at: 0, done: {}, sel: null, selOn: 0, more: false },
  refreshMinutes: 5,
  leftOut: { small: ["shift", "pick", "refresh"], medium: ["shift"] },
  async load(ctx) {
    const s = ctx.state, today = dayOf(ctx.now, ctx.timeZone), from = weekOf(today, 1)[0] - 7;
    // Every calendar of the account, as the Calendar app shows them: 1 list, then their events side by side.
    const c = await connector.call("list_calendars", {}), cd = c.data;
    if (!cd || (cd.calendars !== undefined && !Array.isArray(cd.calendars))) throw new Error("list_calendars gave another shape");
    const ids = [...new Set((cd.calendars || []).map(k => String(k?.id || "")).filter(Boolean))].slice(0, 6);
    const got = await Promise.allSettled((ids.length ? ids : ["primary"]).map(calendarId =>
      connector.call("list_events", { calendarId, startTime: iso(from), endTime: iso(from + SPAN), timeZone: ctx.timeZone, orderBy: "startTime", pageSize: 100 })));
    const ok = got.filter(g => g.status === "fulfilled").map(g => g.value);
    if (!ok.length) throw got[0].reason;
    const seen = new Set(), all = ok.flatMap(r => rowsOf(r, ctx.timeZone)).filter(x => x.e >= from && !seen.has(x.id) && seen.add(x.id)).sort((p, q) => p.s - q.s || p.a - q.a);
    s.events = all.slice(0, CAP); s.more = all.length > CAP || ok.length < got.length || ok.some(r => r.data?.nextPageToken); s.from = from; s.at = ctx.now;
    for (const k of Object.keys(s.done)) if (+k.split("@").pop() < from) delete s.done[k];
  },
  timeline(ctx) { const at = ctx.state.events.filter(x => x.a > ctx.now + TEN).slice(0, 4).flatMap(x => [x.a - TEN, x.a + TEN]);
    return [...midnights(ctx.now).map(m => m.at), ...at].sort((p, q) => p - q).map(at => ({ at, state: {} })); },
  relevantNow(ctx) { return ctx.state.events.some(x => x.a && ctx.now >= x.a - TEN && ctx.now < x.a + TEN); },
  actions: {
    async tick(ctx, args) { const d = ctx.state.done, k = String(args?.key || ""); if (!k) return; if (d[k]) delete d[k]; else d[k] = true; },
    async pick(ctx, args) { ctx.state.sel = args.day; ctx.state.selOn = dayOf(ctx.now, ctx.timeZone); },
    async shift(ctx, args) { const s = ctx.state, today = dayOf(ctx.now, ctx.timeZone), v = viewOf(s, today) + (args?.by || 0);
      s.sel = Math.min(Math.max(v, s.from || today - 7), (s.from || today - 7) + SPAN - 1); s.selOn = today; },
    async refresh(ctx) { await widget.load(ctx); },
  },
  render(ctx) {
    const f = ctx.family, s = ctx.state, z = ctx.timeZone, L = ctx.locale, today = dayOf(ctx.now, z), view = viewOf(s, today);
    const clock = formatOf(L, { hour: "numeric", minute: "2-digit", hour12: ctx.units.hours === 12, timeZone: z }), hm = x => clock.format(new Date(x));
    const items = agenda(s, view), open = itemsOf(s, view).filter(x => !x.done).length, red = view === today ? accent : ink;
    // Nothing on the day but more later: say what the list below holds.
    const short = f === "small" || f === "medium", dayN = itemsOf(s, view).length, later = items.length - dayN;
    const head = open ? (short ? open + " left" : count(open, "item") + " left") : dayN ? (short ? "Done" : "All done")
      : later ? later + (short ? " ahead" : " coming up") : short ? "Free" : "Free day";
    const wd = x => (x.d === view ? "" : sayDay(x.d, L, { weekday: "short" }) + " ");
    const when = x => wd(x) + (!x.a ? "All day" : dayOf(x.a, z) === x.d ? hm(x.a) : dayOf(x.b, z) === x.d ? "to " + hm(x.b) : "All day");
    const tick = x => Button({ action: "tick", args: { key: x.key }, layoutPriority: 1 }, Icon(x.done ? "check-square" : "square", { font: 20, color: x.done ? muted : ink, width: 32, height: 32, fixedSize: true, label: x.done ? "Done" : "Not done" }));
    const row = (x, h, font) => {
      const words = VStack({ height: h, ...LEFT }, Text(when(x) + " · " + x.t, { font, color: x.done ? muted : ink, lineLimit: 2, privacy: true, ...LEFT }));
      return HStack({ spacing: 4, height: h, ...LEFT }, tick(x), x.u ? Link(LINK + x.u, words) : words);
    };
    // Small: 1 item a page, its whole title, its time beside the tick.
    const card = (x, h) => VStack({ align: "leading", spacing: 4, height: h, ...LEFT },
      t(x.t, 15, "semibold", { color: x.done ? muted : ink, lineLimit: 3, privacy: true, ...LEFT }), Spacer({ minLength: 0 }),
      HStack({ spacing: 4, ...LEFT }, tick(x), VStack({ align: "leading", spacing: 0, ...LEFT },
        t(when(x), 13, "regular", { color: muted, privacy: true, ...LEFT }), t(lunarFull(x.d), 13, "regular", { color: muted, minScale: 0.8, ...LEFT }))));
    const empty = () => VStack({ spacing: 6, ...FULL }, Icon("calendar-check", { font: 28, style: "duotone", color: ink, fill: accent, label: "Calendar" }), second(s.at ? "Nothing planned" : "Opening", 15));
    const list = (h, font) => ZStack({ align: "topTrailing", ...FULL }, items.length ? List({ id: "day", spacing: 0 }, Header({ height: 32, padding: { trailing: 36 } }, t(head, f === "medium" ? 13 : 17, "semibold", { ...LEFT, minScale: 0.8 })), items.map(x => row(x, h, font))) : empty(),
      btn("arrow-clockwise", "Refresh", "refresh", {}, false, { margin: { trailing: -4 } }));
    const btn = (icon, label, action, args, hidden, o = {}) => Button({ action, args, hidden, ...o }, Icon(icon, { label, font: 17, color: muted, width: 32, height: 32 }));
    const lo = s.from || today - 7, hi = lo + SPAN - 1;
    const nav = by => [btn("caret-left", "Back", "shift", { by: -by }, view - by < lo && view <= lo), btn("caret-right", "Forward", "shift", { by }, view >= hi)];
    if (f === "small") {
      return items.length ? List({ ...base, id: "day", spacing: 0 }, Header({ height: 32 }, t(head, 15, "semibold", { ...LEFT, color: red })), items.map(x => card(x, ctx.height - 72)))
        : VStack({ ...base, align: "leading", spacing: 0 }, t(head, 15, "semibold", { height: 32, color: red, ...LEFT }), empty());
    }
    if (f === "medium") {
      const rail = VStack({ align: "leading", spacing: 0, width: 84, maxHeight: "infinity" },
        Button({ action: "pick", args: { day: today } }, VStack({ align: "leading", spacing: 2, width: 84, frameAlign: "leading" },
          second(sayDay(view, L, { weekday: "short" }) + ", " + sayDay(view, L, { month: "short" }), 15, { minScale: 0.8 }), t(partsOf(view).n, 34, "bold", { color: red }), second(lunarFull(view), 13, { color: muted, minScale: 0.8 }))),
        Spacer(), Link(addUrl(view), HStack({ spacing: 6, height: 32, padding: { horizontal: 10 }, margin: { leading: -4 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, cornerRadius: 16 },
          Icon("plus", { font: 17, weight: "semibold", color: ink }), t("Add", 15, "semibold", { fixedSize: true }))));
      return HStack({ ...base, spacing: 12, align: "top" }, rail, list(Math.floor((ctx.height - 72) / 2), 13));
    }
    const top = HStack({ height: 52, ...LEFT },
      Button({ action: "pick", args: { day: today } }, VStack({ align: "leading", spacing: 2, width: 180, frameAlign: "leading" }, second(sayDay(view, L, { month: "long", day: "numeric", year: "numeric" }), 15, { minScale: 0.8 }), t(sayDay(view, L, { weekday: "long" }), 28, "bold", { color: red, minScale: 0.8 }))),
      Spacer(), HStack({ spacing: 8, margin: { trailing: -4 } }, nav(7), Link(addUrl(view), Icon("plus", { label: "Add task", font: 17, weight: "bold", color: ink, width: 32, height: 32 }))));
    // Weekday, the date (a dot at its corner on days with events), the lunar day under it.
    const strip = HStack({ spacing: 0, height: 62, ...LEFT }, weekOf(view, 1).map(d => Button({ action: "pick", args: { day: d }, maxWidth: "infinity" },
      VStack({ spacing: 0, maxWidth: "infinity" }, t(sayDay(d, L, { weekday: "narrow" }), 13, "regular", { color: muted }),
        ZStack({ align: "topTrailing", width: 30, height: 30 },
          t(partsOf(d).n, 15, "semibold", { color: d === view ? ground : d === today ? accent : ink, width: 30, height: 30, background: d === view ? ink : "clear", clip: "circle" }),
          Circle({ fill: accent, width: 5, height: 5, offset: { x: 3, y: 1 }, hidden: !s.events.some(x => on(x, d)), privacy: true })),
        HStack(HStack(t(lunarShort(d), 13, "regular", { color: muted, minScale: 0.8 })))))));
    // The week's progress: each item on each of its days, ticked or not.
    const wk = weekOf(view, 1).flatMap(d => itemsOf(s, d)), wdone = wk.filter(x => x.done).length;
    const week = VStack({ align: "leading", spacing: 8, height: 40, ...LEFT },
      HStack({ ...LEFT }, t("This week", 15, "semibold", LEFT), t(wk.length ? wdone + " of " + wk.length + (s.more ? "+" : "") + " done" : "Nothing yet", 15, "regular", { color: muted, fixedSize: true, contentTransition: "numericText", privacy: true })),
      Progress({ value: wdone, total: Math.max(1, wk.length), tint: accent, privacy: true }));
    const fit = (room, min) => { const n = Math.max(1, Math.floor((room - 32) / min)); return Math.floor((room - 32) / n); };
    if (f === "extraWide") return HStack({ ...base, spacing: 32, align: "top" }, VStack({ align: "leading", spacing: 12, ...FULL }, top, strip, Spacer(), week), VStack({ ...FULL }, list(fit(ctx.height - 40, 56), 13)));
    const xl = f === "extraLarge", room = ctx.height - 40 - 52 - 62 - 24 - (xl ? 52 : 0);
    return VStack({ ...base, align: "leading", spacing: 12 }, top, strip, VStack({ maxWidth: "infinity", height: room }, list(fit(room, xl ? 48 : 37), 13)), xl ? week : null);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const d = dayOf(ctx.now, ctx.timeZone), n = itemsOf(ctx.state, d).filter(x => !x.done).length;
      const [ld, lm] = lunarOf(d);
      return VStack({ spacing: 0 }, Text(ld + "/" + lm, { font: 13, color: "secondary", lineLimit: 1, minScale: 0.6 }), Text(String(n), { font: 20, weight: "semibold", lineLimit: 1, minScale: 0.6, privacy: true })); },
    rectangular: ctx => { const d = dayOf(ctx.now, ctx.timeZone), all = itemsOf(ctx.state, d), left = all.filter(x => !x.done), nx = left.find(x => x.a && x.b > ctx.now) || left[0];
      const hm = x => formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units.hours === 12, timeZone: ctx.timeZone }).format(new Date(x));
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text(left.length ? count(left.length, "item") + " today" : "Nothing left today", { font: 15, weight: "semibold", lineLimit: 1 }),
        nx ? Text(nx.t, { font: 15, lineLimit: 1, privacy: true }) : Text("Free time", { font: 15, color: "secondary" }),
        Text((nx && nx.a ? hm(nx.a) + " · " : "") + lunarFull(d), { font: 15, color: "secondary", lineLimit: 1, minScale: 0.6, privacy: !!(nx && nx.a) })); },
    inline: ctx => { const n = itemsOf(ctx.state, dayOf(ctx.now, ctx.timeZone)).filter(x => !x.done).length; const [ld, lm] = lunarOf(dayOf(ctx.now, ctx.timeZone)); return Text((n ? count(n, "item") : "Day clear") + " · ÂL " + ld + "/" + lm); },
  },
};
