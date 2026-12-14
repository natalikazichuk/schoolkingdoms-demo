/* ============================================================
   sk-schedule.js — РОЗКЛАД ГЕРОЯ (уроки, гуртки, репетитори).

   Чисті функції без DOM і без бази — спільні для кабінету батьків
   (parent.html, вкладка «Розклад» і «Огляд») та сторінки Героя (hero.html).

   Документ у базі: heroes/{heroId}/schedule/week (пише лише батько,
   читають батько й сам Герой — див. firestore.rules / server/app/src/rules.js):
     items:  [{ id, title, kind, days:[1..7], from:'HH:MM', to:'HH:MM', place, note }]
             days: 1 = понеділок … 7 = неділя; запис повторюється щотижня.
     breaks: [{ id, title, from:'YYYY-MM-DD', to:'YYYY-MM-DD' }]
             канікули: у ці дні ховаються записи типу «урок» (гуртки лишаються).

   Дати й дні тижня рахуємо за Києвом (Europe/Kyiv), як і вкладка «Час».
   ============================================================ */
(function () {
'use strict';

var VERSION = 1;
var MAX_ITEMS = 150, MAX_BREAKS = 20;

var KINDS = [
  { k: 'lesson', ic: '📚', name: 'Урок' },
  { k: 'club',   ic: '⚽', name: 'Гурток / секція' },
  { k: 'tutor',  ic: '🧑‍🏫', name: 'Репетитор' },
  { k: 'other',  ic: '📌', name: 'Інше' }
];
var KIND = {}; KINDS.forEach(function (x) { KIND[x.k] = x; });

var DAYS = ['', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
var DAYS_FULL = ['', 'Понеділок', 'Вівторок', 'Середа', 'Четвер', 'Пʼятниця', 'Субота', 'Неділя'];

function str(v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max); }

// '8:5' / '08:05' / '0805' → '08:05'; неправильне → ''
function normTime(v) {
  var s = String(v == null ? '' : v).trim();
  var m = /^(\d{1,2})[:.\s]?(\d{2})$/.exec(s);
  if (!m) return '';
  var h = +m[1], mi = +m[2];
  if (h > 23 || mi > 59) return '';
  return (h < 10 ? '0' : '') + h + ':' + (mi < 10 ? '0' : '') + mi;
}
function mins(t) { var n = normTime(t); return n ? (+n.slice(0, 2)) * 60 + (+n.slice(3)) : -1; }

function normDate(v) {
  var s = String(v == null ? '' : v).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  var d = new Date(s + 'T00:00:00Z');
  return isNaN(d) || d.toISOString().slice(0, 10) !== s ? '' : s;
}

function newId() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

function normItem(x) {
  x = x || {};
  var days = [];
  (Array.isArray(x.days) ? x.days : []).forEach(function (d) {
    d = Math.floor(+d);
    if (d >= 1 && d <= 7 && days.indexOf(d) < 0) days.push(d);
  });
  days.sort();
  var from = normTime(x.from), to = normTime(x.to);
  if (from && to && mins(to) <= mins(from)) to = '';
  return {
    id:    str(x.id, 40) || newId(),
    title: str(x.title, 60),
    kind:  KIND[x.kind] ? x.kind : 'other',
    days:  days,
    from:  from,
    to:    to,
    place: str(x.place, 60),
    note:  str(x.note, 120),
    // з якого дня заняття в розкладі ('YYYY-MM-DD'; '' — давно): раніших днів не відмічаємо
    since: normDate(x.since)
  };
}
// чи можна зберегти запис (для форми)
function itemError(it) {
  if (!it.title) return 'Вкажіть назву.';
  if (!it.days.length) return 'Оберіть хоча б один день.';
  if (!it.from) return 'Вкажіть, о котрій починається.';
  return '';
}

function normBreak(x) {
  x = x || {};
  var from = normDate(x.from), to = normDate(x.to) || from;
  if (from && to < from) { var t = from; from = to; to = t; }
  return { id: str(x.id, 40) || newId(), title: str(x.title, 60) || 'Канікули', from: from, to: to };
}

function normDoc(d) {
  d = d || {};
  var items = (Array.isArray(d.items) ? d.items : []).map(normItem)
    .filter(function (it) { return it.title && it.days.length && it.from; }).slice(0, MAX_ITEMS);
  var breaks = (Array.isArray(d.breaks) ? d.breaks : []).map(normBreak)
    .filter(function (b) { return b.from; })
    .sort(function (a, b) { return a.from < b.from ? -1 : a.from > b.from ? 1 : 0; })
    .slice(0, MAX_BREAKS);
  return { items: items, breaks: breaks };
}

/* ---------- Київський час ---------- */
function kyivParts(ts) {
  try {
    var p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' })
      .formatToParts(new Date(ts)).forEach(function (x) { p[x.type] = x.value; });
    var wd = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday];
    return { day: p.year + '-' + p.month + '-' + p.day, wd: wd, min: (+p.hour) * 60 + (+p.minute) };
  } catch (e) {
    var d = new Date(ts);
    return { day: d.toISOString().slice(0, 10), wd: d.getDay() || 7, min: d.getHours() * 60 + d.getMinutes() };
  }
}

function sortItems(arr) {
  return arr.slice().sort(function (a, b) { return mins(a.from) - mins(b.from) || (a.title < b.title ? -1 : 1); });
}

// канікули, що припадають на день 'YYYY-MM-DD'
function breakOn(doc, day) {
  var bs = (doc && doc.breaks) || [];
  for (var i = 0; i < bs.length; i++) if (bs[i].from <= day && day <= bs[i].to) return bs[i];
  return null;
}

// записи на день тижня 1..7 (без урахування канікул)
function forWeekday(doc, wd) {
  return sortItems(((doc && doc.items) || []).filter(function (it) { return it.days.indexOf(wd) >= 0; }));
}

/* Що на конкретний день (ts — будь-який момент того дня):
   { day, wd, brk, items:[{...item, state:'past'|'now'|'next'|'later'}] }
   state рахується лише для сьогодні; 'next' — найближчий, що ще не почався. */
function forDate(doc, ts, nowTs) {
  var P = kyivParts(ts), N = kyivParts(nowTs == null ? Date.now() : nowTs);
  var brk = breakOn(doc, P.day);
  var items = forWeekday(doc, P.wd).filter(function (it) { return !(brk && it.kind === 'lesson'); });
  var isToday = P.day === N.day, nextSet = false;
  items = items.map(function (it) {
    var st = 'later';
    if (isToday) {
      var a = mins(it.from), b = it.to ? mins(it.to) : a + 45;
      if (N.min >= b) st = 'past';
      else if (N.min >= a) st = 'now';
      else if (!nextSet) { st = 'next'; nextSet = true; }
    }
    var o = {}; for (var k in it) o[k] = it[k]; o.state = st;
    return o;
  });
  return { day: P.day, wd: P.wd, brk: brk, items: items };
}

// {1:[…], …, 7:[…]}
function byWeek(doc) {
  var out = {};
  for (var d = 1; d <= 7; d++) out[d] = forWeekday(doc, d);
  return out;
}

// id записів, що накладаються в часі в один день (підсвітити батькам)
function overlaps(doc) {
  var bad = {};
  for (var d = 1; d <= 7; d++) {
    var list = forWeekday(doc, d);
    for (var i = 0; i < list.length; i++) for (var j = i + 1; j < list.length; j++) {
      var a = list[i], b = list[j];
      var aEnd = a.to ? mins(a.to) : mins(a.from) + 45, bEnd = b.to ? mins(b.to) : mins(b.from) + 45;
      if (mins(b.from) < aEnd && mins(a.from) < bEnd) { bad[a.id] = 1; bad[b.id] = 1; }
    }
  }
  return bad;
}

function timeLabel(it) { return it.from + (it.to ? '–' + it.to : ''); }
function kindOf(k) { return KIND[k] || KIND.other; }

// '2026-12-24' → '24.12'
function shortDate(day) { return day ? day.slice(8, 10) + '.' + day.slice(5, 7) : ''; }

/* ============================================================
   ВІДВІДУВАННЯ гуртків / репетиторів / «іншого» (уроки не відмічаємо).
   Документ heroes/{heroId}/schedule/attendance: { marks: { 'YYYY-MM-DD|itemId': 'was'|'miss'|'cancel' } }
   (ті самі правила, що й розклад: пише батько, читає Герой).
   ============================================================ */
var MARKS = [
  { k: 'was',    ic: '✅', name: 'був(ла)' },
  { k: 'miss',   ic: '❌', name: 'пропустив(ла)' },
  { k: 'cancel', ic: '🚫', name: 'скасовано' }
];
var MARK = {}; MARKS.forEach(function (m) { MARK[m.k] = m; });
var MARKS_KEEP_DAYS = 400;

function keyUTC(day) { return Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)); }
function dayOfUTC(t) { return new Date(t).toISOString().slice(0, 10); }
function wdOfDay(day) { return new Date(keyUTC(day)).getUTCDay() || 7; }
function addDays(day, n) { return dayOfUTC(keyUTC(day) + n * 864e5); }
function attKey(day, itemId) { return day + '|' + itemId; }
function tracked(it) { return it.kind !== 'lesson'; }

function normMarks(m) {
  var out = {};
  if (m && typeof m === 'object') Object.keys(m).forEach(function (k) {
    if (/^\d{4}-\d{2}-\d{2}\|[\w-]{1,40}$/.test(k) && MARK[m[k]]) out[k] = m[k];
  });
  return out;
}
// поставити / зняти позначку; старші за MARKS_KEEP_DAYS — прибираємо
function setMark(marks, key, val, nowTs) {
  var out = normMarks(marks);
  if (MARK[val]) out[key] = val; else delete out[key];
  var cut = addDays(kyivParts(nowTs == null ? Date.now() : nowTs).day, -MARKS_KEEP_DAYS);
  Object.keys(out).forEach(function (k) { if (k.slice(0, 10) < cut) delete out[k]; });
  return out;
}

// усі заняття (крім уроків) з fromDay по toDay включно → [{day, item}]
function occurrences(doc, fromDay, toDay) {
  var out = [];
  for (var d = fromDay; d <= toDay; d = addDays(d, 1)) {
    forWeekday(doc, wdOfDay(d)).forEach(function (it) {
      if (tracked(it) && !(it.since && d < it.since)) out.push({ day: d, item: it });
    });
  }
  return out;
}

// підсумок за місяць 'YYYY-MM' (лише дні до сьогодні включно) → [{item, was, miss, cancel, none, total}]
function monthStats(doc, marks, ym, nowTs) {
  var today = kyivParts(nowTs == null ? Date.now() : nowTs).day;
  var from = ym + '-01', last = dayOfUTC(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0));
  var to = last < today ? last : today;
  var by = {};
  ((doc && doc.items) || []).forEach(function (it) {
    if (tracked(it)) by[it.id] = { item: it, was: 0, miss: 0, cancel: 0, none: 0, total: 0 };
  });
  if (from <= to) occurrences(doc, from, to).forEach(function (o) {
    var r = by[o.item.id], m = (marks || {})[attKey(o.day, o.item.id)];
    r.total++; r[m || 'none']++;
  });
  return Object.keys(by).map(function (k) { return by[k]; })
    .sort(function (a, b) { return a.item.title < b.item.title ? -1 : 1; });
}

// минулі заняття за останні n днів без позначки (сьогоднішні — лише ті, що вже почались)
function unmarked(doc, marks, nowTs, n) {
  var P = kyivParts(nowTs == null ? Date.now() : nowTs);
  return occurrences(doc, addDays(P.day, -(n || 14)), P.day).filter(function (o) {
    if ((marks || {})[attKey(o.day, o.item.id)]) return false;
    return o.day < P.day || mins(o.item.from) <= P.min;
  }).reverse();
}

/* ============================================================
   СПРАВИ ВДОМА, що повторюються (завдання типу deed з repeat:[1..7]).
   Кожен день — окремий «випадок» із власним статусом у taskState під
   ключем '<taskId>@YYYY-MM-DD'. Використовує firebase-config.js.
   ============================================================ */
function normRepeat(v) {
  var out = [];
  (Array.isArray(v) ? v : []).forEach(function (d) {
    d = Math.floor(+d); if (d >= 1 && d <= 7 && out.indexOf(d) < 0) out.push(d);
  });
  return out.sort();
}
function occId(taskId, day) { return taskId + '@' + day; }
function parseOcc(id) {
  var m = /^(.+)@(\d{4}-\d{2}-\d{2})$/.exec(String(id || ''));
  return m ? { base: m[1], day: m[2] } : null;
}
// чи припадає справа на день 'YYYY-MM-DD'
function choreOn(task, day) { return normRepeat(task && task.repeat).indexOf(wdOfDay(day)) >= 0; }
function repeatLabel(days) {
  days = normRepeat(days);
  if (days.length === 7) return 'щодня';
  if (days.join() === '1,2,3,4,5') return 'у будні';
  if (days.join() === '6,7') return 'у вихідні';
  return days.map(function (d) { return DAYS[d]; }).join(', ');
}
// наступний день справи після today (для «сьогодні не треба — наступного разу …»)
function nextChoreDay(task, today) {
  for (var i = 1; i <= 7; i++) { var d = addDays(today, i); if (choreOn(task, d)) return d; }
  return '';
}
// прибрати статуси випадків, старших за keep днів
function pruneOcc(state, nowTs, keep) {
  var out = {}, cut = addDays(kyivParts(nowTs == null ? Date.now() : nowTs).day, -(keep || 60));
  Object.keys(state || {}).forEach(function (k) {
    var o = parseOcc(k);
    if (!o || o.day >= cut) out[k] = state[k];
  });
  return out;
}
/* Термін завдання (due 'YYYY-MM-DD') відносно сьогодні:
   { cls:'overdue'|'today'|'soon'|'', label } */
function dueInfo(due, nowTs) {
  if (!normDate(due)) return { cls: '', label: '' };
  var today = kyivParts(nowTs == null ? Date.now() : nowTs).day;
  if (due < today) return { cls: 'overdue', label: '⏰ мало бути до ' + shortDate(due) };
  if (due === today) return { cls: 'today', label: '📅 сьогодні' };
  if (due === addDays(today, 1)) return { cls: 'soon', label: '📅 до завтра' };
  return { cls: '', label: '📅 до ' + shortDate(due) };
}

var API = {
  VERSION: VERSION, KINDS: KINDS, DAYS: DAYS, DAYS_FULL: DAYS_FULL, MAX_ITEMS: MAX_ITEMS, MAX_BREAKS: MAX_BREAKS,
  normTime: normTime, normDate: normDate, normItem: normItem, normBreak: normBreak, normDoc: normDoc,
  itemError: itemError, kyivParts: kyivParts, breakOn: breakOn, forWeekday: forWeekday, forDate: forDate,
  byWeek: byWeek, overlaps: overlaps, timeLabel: timeLabel, kindOf: kindOf, shortDate: shortDate, newId: newId,
  addDays: addDays, wdOfDay: wdOfDay,
  MARKS: MARKS, MARK: MARK, attKey: attKey, tracked: tracked, normMarks: normMarks, setMark: setMark,
  occurrences: occurrences, monthStats: monthStats, unmarked: unmarked,
  normRepeat: normRepeat, occId: occId, parseOcc: parseOcc, choreOn: choreOn, repeatLabel: repeatLabel,
  nextChoreDay: nextChoreDay, pruneOcc: pruneOcc, dueInfo: dueInfo
};
window.SKSCHED = API;
})();
