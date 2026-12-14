/* ============================================================
   sk-k5-report.js — звіти перевірок 5 класу: повний — батькам, коротко — дитині.

   Сторінки (діагностика, Випробування, контрольна) після завершення кличуть
       SKK5.save(rep)        — записати звіт у localStorage['sk_k5_reports'];
       SKK5.childCard(rep)   — HTML короткої картки для дитини.

   Ключ sk_* сам їде в heroes/{id}.progress (trackProgress у firebase-config.js),
   а кабінет батьків (parent.html → «📊 Статистика» → «📨 Звіти перевірок»)
   читає його звідти. Окремих правил бази не треба.

   Формат звіту:
     { id, kind:'diag'|'vyprob'|'fix'|'kontrolna', title, at, date,
       score, total, grade|null, verdict,
       repeat:[{name, tip?, book?, links?:[[href,label]]}],   // що повторити (найважливіше спершу)
       strong:[name], better:[name],                          // знає / знає краще, ніж думає
       over:[name],                                           // впевнений, але помиляється (діагностика)
       wrong:[{topic, q, given, right}],                      // помилки, текст без розмітки
       key? }                                                 // однаковий key — звіт замінюється, а не дублюється
   Зберігаємо останні 12; якщо раптом задовго — у старих звітах прибираємо деталі помилок.
   ============================================================ */
(function(){
  'use strict';
  if(window.SKK5) return;
  var KEY = 'sk_k5_reports', KEEP = 12, MAX = 56000;

  function plain(html){
    var d = document.createElement('div'); d.innerHTML = String(html == null ? '' : html);
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function today(){ var d = new Date(); return ('0'+d.getDate()).slice(-2)+'.'+('0'+(d.getMonth()+1)).slice(-2)+'.'+d.getFullYear(); }

  function list(){
    try{ var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; }catch(e){ return []; }
  }
  function save(rep){
    rep = Object.assign({}, rep);
    rep.at = Date.now(); rep.date = today();
    rep.id = rep.kind + '-' + rep.at.toString(36);
    rep.wrong = (rep.wrong || []).slice(0, 25).map(function(w){
      return { topic: plain(w.topic).slice(0, 80), q: plain(w.q).slice(0, 220), given: plain(w.given).slice(0, 60), right: plain(w.right).slice(0, 80) };
    });
    // той самий key (напр. контрольна того ж варіанта після правки відповідей) — замінює попередній звіт
    var all = [rep].concat(list().filter(function(r){ return !(rep.key && r.key === rep.key); })).slice(0, KEEP);
    var s = JSON.stringify(all);
    for(var i = all.length - 1; s.length > MAX && i > 0; i--){ all[i].wrong = []; s = JSON.stringify(all); }
    while(s.length > MAX && all.length > 1){ all.pop(); s = JSON.stringify(all); }
    try{ localStorage.setItem(KEY, s); }catch(e){}
    // одразу в базу, не чекаючи таймера (якщо сторінка має firebase-config.js)
    try{ if(window.SK && SK.flushProgress) setTimeout(function(){ SK.flushProgress(false); }, 300); }catch(e){}
    return rep;
  }

  /* чи звіт піде батькам: на пристрої увійшов Герой (його прогрес синхронізується) */
  function synced(){ try{ return !!localStorage.getItem('sk_active_child'); }catch(e){ return false; } }

  var CSS = ''
    + '.k5c{background:#fff;border:3px solid #cfe3fb;border-radius:20px;padding:14px 16px;display:flex;flex-direction:column;gap:8px;'
    +   'box-shadow:0 5px 16px rgba(44,43,58,.08);font-family:"Nunito",system-ui,sans-serif;color:#2c2b3a}'
    + '.k5c .t{display:flex;align-items:center;gap:12px}'
    + '.k5c .em{font-size:42px;line-height:1}'
    + '.k5c .sc{font-family:"Fredoka","Nunito",sans-serif;font-weight:700;font-size:26px}'
    + '.k5c .v{font-weight:800;font-size:16.5px;line-height:1.35}'
    + '.k5c .rp{background:#fff4dc;border-radius:14px;padding:8px 12px}'
    + '.k5c .rp b{display:block;margin-bottom:2px}'
    + '.k5c ul{margin:0;padding-left:20px}.k5c li{margin:2px 0}'
    + '.k5c .gd{background:#e4f7ec;border-radius:14px;padding:8px 12px}'
    + '.k5c .snt{font-size:13.5px;font-weight:800;color:#6b6a7d}';
  function css(){ if(document.getElementById('k5c-css')) return; var s = document.createElement('style'); s.id = 'k5c-css'; s.textContent = CSS; document.head.appendChild(s); }

  function childCard(rep){
    css();
    var pct = rep.total ? rep.score / rep.total : 0;
    var em = pct >= .9 ? '🏆' : pct >= .7 ? '💪' : pct >= .5 ? '🙂' : '📚';
    var sc = String(rep.score).replace('.', ',') + ' з ' + rep.total + (rep.grade ? ' · ' + rep.grade + ' б.' : '');
    var rp = (rep.repeat || []).slice(0, 4), gd = (rep.strong || []).concat(rep.better || []).slice(0, 3);
    return '<div class="k5c"><div class="t"><span class="em">' + em + '</span><div><div class="sc">' + esc(sc) + '</div><div class="v">' + esc(rep.verdict) + '</div></div></div>'
      + (rp.length ? '<div class="rp"><b>📌 Що повторити:</b><ul>' + rp.map(function(r){ return '<li>' + esc(r.name) + (r.book ? ' <span class="snt">(' + esc(r.book) + ')</span>' : '') + '</li>'; }).join('') + '</ul>'
          + ((rep.repeat || []).length > 4 ? '<span class="snt">…і ще ' + ((rep.repeat || []).length - 4) + ' — у звіті батьків</span>' : '') + '</div>'
        : '<div class="gd"><b>🎉 Повторювати нічого не треба!</b></div>')
      + (gd.length ? '<div class="gd"><b>✅ Добре виходить:</b> ' + gd.map(esc).join(', ') + '</div>' : '')
      + '<div class="snt">' + (synced() ? '📨 Повний звіт уже надіслано батькам у кабінет.' : '📨 Покажи цей екран батькам. Щоб звіт сам приходив у кабінет батьків, проходь перевірки, увійшовши в гру.') + '</div>'
      + '</div>';
  }

  window.SKK5 = { save: save, list: list, childCard: childCard, plain: plain };
})();
