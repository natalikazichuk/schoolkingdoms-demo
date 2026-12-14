/* ============================================================
   sk-trlog.js — журнал спроб і помилок у тренажерах (для тижневого звіту батькам).

   Тести (test.html) уже пишуть sk_testlog_<id>; тренажери з 10 рівнями писали лише
   зірки й рекорди (sk_game_*). Цей модуль додає до них журнал — у той самий простір
   sk_*, тож firebase-config сам синхронізує його в heroes/{id}.progress.

   Підключення в тренажері (3 виклики, усі під if(window.SKTR)):
     startLevel(i) → SKTR.start(LS_KEY, i, LEVELS[i].t)
     помилка       → SKTR.wrong(ex, Q, val)   — завдання, поточне питання, обрана відповідь
     після завдання → SKTR.tick(correct, qi)  — скільки без помилки / скільки розв'язано
     endLevel()    → SKTR.end(correct, QN(L))
   Рівень, перерваний (закінчились ❤️, вихід на карту, закриття сторінки), теж
   зберігається — якщо в ньому були відповіді: помилки в ньому найцікавіші.

   Ключ: sk_trlog_<назва з LS_KEY без sk_game_> → JSON:
     { v:1, title:'назва тренажера', href:'klas-2/do100.html', a:[ { at:мс_початку, lv:№ рівня (з 1), t:'назва рівня',
         c:без_помилки, n:усього, k:відповіли, d:сек, f:1 якщо рівень завершено,
         w:[ { q:'завдання', g:'відповідь дитини', r:'правильно' } ] } ] }
   Зберігаємо останні 40 спроб; у спробі — до 12 помилок.
   ============================================================ */
(function () {
  'use strict';
  if (window.SKTR) return;
  var KEEP = 40, WMAX = 12, QLEN = 90, MAXLEN = 40000;
  var cur = null;                                       // відкрита спроба

  function keyOf(lsKey) { return 'sk_trlog_' + String(lsKey || 'x').replace(/^sk_(game_)?/, ''); }
  function clip(s, n) { s = String(s == null ? '' : s).replace(/<[^>]*>/g, ' ').replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function pageTitle() { return clip(String(document.title || '').split(/\s+[—–-]\s+/)[0], 60); }
  function load(k) { try { var o = JSON.parse(localStorage.getItem(k) || 'null'); if (o && Array.isArray(o.a)) return o; } catch (e) {} return { v: 1, title: pageTitle(), a: [] }; }
  function pageHref() { var m = /(klas-\d+\/[^/?#]+\.html|doshkillya\/[^/?#]+\.html)$/.exec(location.pathname || ''); return m ? m[1] + (location.search || '') : ''; }
  function save(k, o) {
    o.title = pageTitle() || o.title; o.href = pageHref() || o.href || ''; o.a = o.a.slice(-KEEP);
    // значення, більші за 64 КБ, firebase-config не синхронізує — тримаємо журнал до ~40 КБ, старі спроби відкидаємо
    var s = JSON.stringify(o);
    while (s.length > MAXLEN && o.a.length > 1) { o.a = o.a.slice(Math.ceil(o.a.length / 4)); s = JSON.stringify(o); }
    try { localStorage.setItem(k, s); } catch (e) {}
  }

  /* текст завдання: умова + що на дошці (вираз, слово з пропуском…) */
  function describe(ex, Q) {
    ex = ex || {}; Q = Q || {};
    var S = function (x) { return (typeof x === 'string' || typeof x === 'number') ? String(x) : ''; };
    var detail = S(ex.expr) || S(ex.big) || S(ex.gap) || S(ex.eq) || S(ex.say) || (S(ex.word) && !/\[/.test(ex.word) ? ex.word : '') || S(ex.html) || '';
    var task = S(ex.task) || S(Q.task) || S(ex.q) || S(ex.ask) || '';
    if (detail && task && task.indexOf(detail.replace(/_/g, '')) < 0) return clip(task + ' · ' + detail, QLEN);
    return clip(task || detail, QLEN);
  }
  function show(v) { if (v == null) return ''; if (typeof v === 'object') return clip(v.t || v.v || JSON.stringify(v), 30); return clip(v, 30); }

  function flush(finished, c, n) {
    if (!cur) return;
    var o = load(cur.key);
    var rec = { at: cur.at, lv: cur.lv + 1, t: cur.t, c: finished ? c : cur.ok, n: finished ? n : cur.k, k: cur.k, d: Math.max(0, Math.round((Date.now() - cur.at) / 1000)), w: cur.w };
    if (finished) rec.f = 1;
    if (finished || cur.k > 0 || cur.w.length) { o.a.push(rec); save(cur.key, o); }
    cur = null;
  }

  var API = {
    start: function (lsKey, lv, title) {
      flush(false);
      cur = { key: keyOf(lsKey), lv: Number(lv) || 0, t: clip(title, 50), at: Date.now(), k: 0, ok: 0, w: [] };
    },
    /* після кожного завдання: скільки без помилки (c) і скільки розв'язано (k) — для перерваного рівня */
    tick: function (c, k) { if (cur) { cur.ok = Number(c) || 0; cur.k = Math.max(cur.k, Number(k) || 0); } },
    wrong: function (ex, Q, given) {
      if (!cur || cur.w.length >= WMAX) return;
      var right = (Q && Q.ans != null) ? Q.ans : (ex && ex.ans != null ? ex.ans : '');
      var rec = { q: describe(ex, Q), g: show(given), r: show(right) };
      if (rec.q && !cur.w.some(function (x) { return x.q === rec.q && x.g === rec.g; })) cur.w.push(rec);
    },
    end: function (c, n) { flush(true, Number(c) || 0, Number(n) || 0); },
    keyOf: keyOf, describe: describe
  };
  window.SKTR = API;
  // перервана спроба: вихід зі сторінки / вкладка схована надовго
  window.addEventListener('pagehide', function () { flush(false); });
})();
