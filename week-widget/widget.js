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
      HStack({ spacing: 4, ...LEFT }, tick(x), t(when(x), 13, "regular", { color: muted, privacy: true, ...LEFT })));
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
          second(sayDay(view, L, { weekday: "short" }) + ", " + sayDay(view, L, { month: "short" }), 15, { minScale: 0.8 }), t(partsOf(view).n, 34, "bold", { color: red }))),
        Spacer(), Link(addUrl(view), HStack({ spacing: 6, height: 32, padding: { horizontal: 10 }, margin: { leading: -4 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, cornerRadius: 16 },
          Icon("plus", { font: 17, weight: "semibold", color: ink }), t("Add", 15, "semibold", { fixedSize: true }))));
      return HStack({ ...base, spacing: 12, align: "top" }, rail, list(Math.floor((ctx.height - 72) / 2), 13));
    }
    const top = HStack({ height: 52, ...LEFT },
      Button({ action: "pick", args: { day: today } }, VStack({ align: "leading", spacing: 2, width: 180, frameAlign: "leading" }, second(sayDay(view, L, { month: "long", day: "numeric", year: "numeric" }), 15, { minScale: 0.8 }), t(sayDay(view, L, { weekday: "long" }), 28, "bold", { color: red, minScale: 0.8 }))),
      Spacer(), HStack({ spacing: 8, margin: { trailing: -4 } }, nav(7), Link(addUrl(view), Icon("plus", { label: "Add task", font: 17, weight: "bold", color: ink, width: 32, height: 32 }))));
    const strip = HStack({ spacing: 0, height: 56, ...LEFT }, weekOf(view, 1).map(d => Button({ action: "pick", args: { day: d }, maxWidth: "infinity" },
      VStack({ spacing: 2, maxWidth: "infinity" }, t(sayDay(d, L, { weekday: "narrow" }), 13, "regular", { color: muted }),
        t(partsOf(d).n, 15, "semibold", { color: d === view ? ground : d === today ? accent : ink, width: 32, height: 32, background: d === view ? ink : "clear", clip: "circle" }),
        Circle({ fill: accent, width: 4, height: 4, hidden: !s.events.some(x => on(x, d)), privacy: true })))));
    // The week's progress: each item on each of its days, ticked or not.
    const wk = weekOf(view, 1).flatMap(d => itemsOf(s, d)), wdone = wk.filter(x => x.done).length;
    const week = VStack({ align: "leading", spacing: 8, height: 40, ...LEFT },
      HStack({ ...LEFT }, t("This week", 15, "semibold", LEFT), t(wk.length ? wdone + " of " + wk.length + (s.more ? "+" : "") + " done" : "Nothing yet", 15, "regular", { color: muted, fixedSize: true, contentTransition: "numericText", privacy: true })),
      Progress({ value: wdone, total: Math.max(1, wk.length), tint: accent, privacy: true }));
    const fit = (room, min) => { const n = Math.max(1, Math.floor((room - 32) / min)); return Math.floor((room - 32) / n); };
    if (f === "extraWide") return HStack({ ...base, spacing: 32, align: "top" }, VStack({ align: "leading", spacing: 12, ...FULL }, top, strip, Spacer(), week), VStack({ ...FULL }, list(fit(ctx.height - 40, 56), 13)));
    const xl = f === "extraLarge", room = ctx.height - 40 - 52 - 56 - 24 - (xl ? 52 : 0);
    return VStack({ ...base, align: "leading", spacing: 12 }, top, strip, VStack({ maxWidth: "infinity", height: room }, list(fit(room, xl ? 48 : 37), 13)), xl ? week : null);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const d = dayOf(ctx.now, ctx.timeZone), n = itemsOf(ctx.state, d).filter(x => !x.done).length;
      return VStack({ spacing: 0 }, Icon("calendar-check", { font: 17, label: "Today" }), Text(String(n), { font: 20, weight: "semibold", lineLimit: 1, minScale: 0.6, privacy: true })); },
    rectangular: ctx => { const d = dayOf(ctx.now, ctx.timeZone), all = itemsOf(ctx.state, d), left = all.filter(x => !x.done), nx = left.find(x => x.a && x.b > ctx.now) || left[0];
      const hm = x => formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", hour12: ctx.units.hours === 12, timeZone: ctx.timeZone }).format(new Date(x));
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text(left.length ? count(left.length, "item") + " today" : "Nothing left today", { font: 15, weight: "semibold", lineLimit: 1 }),
        nx ? Text(nx.t, { font: 15, lineLimit: 1, privacy: true }) : Text("Free time", { font: 15, color: "secondary" }),
        nx && nx.a ? Text(hm(nx.a), { font: 15, color: "secondary", lineLimit: 1, privacy: true }) : null); },
    inline: ctx => { const n = itemsOf(ctx.state, dayOf(ctx.now, ctx.timeZone)).filter(x => !x.done).length; return Text(n ? count(n, "item") + " today" : "Day clear"); },
  },
};
