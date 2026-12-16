/* ============================================================
   sk-demo-feedback.js — коротка анкета «💬 Відгук» у ДЕМО-версії (етап 1).

   Плаваюча кнопка зліва знизу → вікно з 8 питаннями → POST у той самий
   Google Apps Script, що й анкета бети (docs/beta/apps-script.gs):
   поле «Форма»: «demo» → рядок на аркуші «Демо-відгуки».
   Адресу (SHEET_URL) збирач бере з sk-beta.js; поки її немає —
   замість надсилання пропонуємо написати в Telegram-групу.
   Підвантажує sk-footer.js демо-версії.
   ============================================================ */
(function(){
  'use strict';
  if (window.__skDemoFb) return;
  window.__skDemoFb = true;

  var SHEET_URL = 'https://script.google.com/macros/s/AKfycbxSJfiKHEfe3L5k03Anf51sg9FayboDoJ1uZ5enr54YDZzC01Zn5OVKNeFck1oMNCc39Q/exec';
  var TG = 'https://t.me/schoolkingdoms';
  var KEY = 'sk_demo_fb';
  var WAIT = 10 * 60 * 1000;   // захист від повторних кліків: наступне надсилання не раніше ніж за 10 хв
  function ls(k, v){ try{ if(v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); }catch(e){ return null; } }
  var S; try{ S = JSON.parse(ls(KEY) || 'null') || {}; }catch(e){ S = {}; }
  if (!S.code) S.code = 'D-' + Math.random().toString(36).slice(2, 8).toUpperCase();
  S.pages = S.pages || {};
  var pg = location.pathname.replace(/^.*schoolkingdoms-demo\//, '').replace(/^\//, '') || 'index.html';
  S.pages[pg] = (S.pages[pg] || 0) + 1;
  S.ans = S.ans || {};
  function save(){ ls(KEY, JSON.stringify(S)); }
  save();

  var Q = [
    { id:'who',   type:'radio', q:'Хто заповнює?', opts:['Батьки','Вчитель','QA-тестер','Інше'], one:true },
    { id:'age',   type:'select', q:'Вік дитини', opts:['3 роки','4 роки','5 років','6 років','7 років','8 років','9 років','10 років','Більше 10','Без дитини'] },
    { id:'src',   type:'select', q:'Звідки дізналися про SchoolKingdoms?', opts:['Від знайомих','Реклама','LinkedIn','Telegram','Facebook','Instagram','Інше'] },
    { id:'like',  type:'area',  q:'Що сподобалось найбільше?' },
    { id:'bad',   type:'area',  q:'Що було незрозуміло або не працювало?' },
    { id:'fun',   type:'scale', q:'Наскільки дитині цікаво? (1 — нудно, 5 — дуже цікаво)' },
    { id:'beta',  type:'radio', q:'Хочете спробувати повну бета-версію (Герой, Арена, кабінет батьків)?', opts:['Так','Ні'] },
    { id:'tg',    type:'text',  q:'Ваш Telegram або інший контакт (якщо «так»)', ph:'@нік' }
  ];
  var LABEL = { who:'Хто заповнює', src:'Звідки дізнались', age:'Вік дитини', like:'Що сподобалось', bad:'Що незрозуміло / не працювало',
                fun:'Цікаво дитині (1–5)', beta:'Хоче в бету', tg:'Контакт' };

  var css = document.createElement('style');
  css.textContent =
    '.skdf-btn{position:fixed;left:12px;bottom:86px;z-index:9998;background:#f2c75c;color:#1f2f5c;border:0;border-radius:999px;'
  + 'padding:9px 14px;font:900 14px Nunito,system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.3);cursor:pointer}'
  + '.skdf-btn.mini{left:6px;padding:9px 10px}.skdf-btn.mini span{display:none}'
  + '.skdf-back{position:fixed;inset:0;z-index:9999;background:rgba(10,20,45,.55);display:flex;align-items:center;justify-content:center;padding:12px}'
  + '.skdf-win{background:#fff;color:#1f2f5c;max-width:460px;width:100%;max-height:90vh;overflow:auto;border-radius:18px;'
  + 'padding:16px 18px;font:600 15px Nunito,system-ui,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.35)}'
  + '.skdf-win h3{margin:0 0 4px;font-size:1.2rem}.skdf-win p.sub{margin:0 0 10px;color:#5a6b8c;font-size:.88rem}'
  + '.skdf-q{margin:12px 0 6px;font-weight:800}.skdf-opts{display:flex;flex-wrap:wrap;gap:6px}'
  + '.skdf-opts button{border:2px solid #cfd9ee;background:#f5f8ff;border-radius:999px;padding:6px 12px;font:700 14px Nunito,sans-serif;cursor:pointer;color:#1f2f5c}'
  + '.skdf-opts button.on{background:#1f2f5c;color:#fff;border-color:#1f2f5c}'
  + '.skdf-opts.one{flex-wrap:nowrap}.skdf-opts.one button{flex:1 1 auto;padding:6px 8px;white-space:nowrap}'
  + '.skdf-win select{width:100%;box-sizing:border-box;border:2px solid #cfd9ee;border-radius:12px;padding:8px 10px;font:600 15px Nunito,sans-serif;background:#fff;color:#1f2f5c}'
  + '.skdf-win input,.skdf-win textarea{width:100%;box-sizing:border-box;border:2px solid #cfd9ee;border-radius:12px;padding:8px 10px;font:600 15px Nunito,sans-serif}'
  + '.skdf-win textarea{min-height:64px}'
  /* кнопки завжди видно внизу вікна, навіть коли анкета не вміщується на екрані */
  + '.skdf-row{display:flex;gap:8px;margin:16px 0 -16px;align-items:center;position:sticky;bottom:-16px;background:#fff;padding:10px 0 14px;box-shadow:0 -10px 12px -10px rgba(31,47,92,.35)}'
  + '.skdf-row .go{background:#1f2f5c;color:#fff;border:0;border-radius:999px;padding:10px 18px;font:900 15px Nunito,sans-serif;cursor:pointer}'
  + '.skdf-row .x{margin-left:auto;background:none;border:0;color:#5a6b8c;font:800 14px Nunito,sans-serif;cursor:pointer}'
  + '.skdf-st{margin-top:8px;font-size:.88rem;color:#5a6b8c}.skdf-win a{color:#1f2f5c;font-weight:900}';
  document.head.appendChild(css);

  var btn = document.createElement('button');
  btn.className = 'skdf-btn'; btn.type = 'button';
  btn.setAttribute('aria-label', 'Залишити відгук');
  function label(){ btn.innerHTML = S.sent ? '💬<span> Відгук ✓</span>' : '💬<span> Залишити відгук</span>'; }
  label();
  btn.onclick = open;
  (document.body || document.documentElement).appendChild(btn);

  /* Кнопка не має закривати відповіді тесту. На сторінках без прокрутки (ігри, тренажери)
     піднімаємо її над тим, що натискають або перетягують; де є прокрутка — стоїть на місці. */
  var BASE = 86, STEP = 8, GAP = 6, held = false;
  var HIT = 'button,a,input,select,textarea,label,[role="button"],[onclick],.piece,.win';
  function busy(left, top, w, h){
    for (var i = 0; i <= 6; i++) for (var j = 0; j <= 4; j++){
      var els = document.elementsFromPoint(left - GAP + (w + 2 * GAP) * i / 6, top - GAP + (h + 2 * GAP) * j / 4);
      var e = els[0] === btn ? els[1] : els[0];
      if (e && (e.closest(HIT) || /pointer|grab|move/.test(getComputedStyle(e).cursor))) return true;
    }
    return false;
  }
  function spot(mini, max){
    btn.classList.toggle('mini', mini);
    var r = btn.getBoundingClientRect();
    for (var b = BASE; b <= max; b += STEP) if (!busy(r.left, window.innerHeight - b - r.height, r.width, r.height)) return b;
    return 0;
  }
  function place(){
    if (held || document.hidden || document.querySelector('.skdf-back')) return;
    var de = document.documentElement, H = window.innerHeight, b = BASE;
    var fixed = getComputedStyle(de).overflowY === 'hidden' || getComputedStyle(document.body).overflowY === 'hidden' || de.scrollHeight <= H + 2;
    if (fixed){
      /* спершу трохи вище з написом; якщо тісно — лише значок 💬 біля краю */
      b = spot(false, BASE + 90) || spot(true, H * .7) || BASE;
    } else btn.classList.remove('mini');
    if (btn.style.bottom !== b + 'px') btn.style.bottom = b + 'px';
  }
  /* поки дитина тягне цифру, кнопка не рухається */
  document.addEventListener('pointerdown', function(){ held = true; }, true);
  ['pointerup', 'pointercancel'].forEach(function(t){ window.addEventListener(t, function(){ held = false; setTimeout(place, 350); }, true); });
  window.addEventListener('resize', place);
  setInterval(place, 700);
  place();

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function field(q){
    var v = S.ans[q.id] || '';
    if (q.type === 'radio' || q.type === 'scale') {
      var opts = q.type === 'scale' ? ['1','2','3','4','5'] : q.opts;
      return '<div class="skdf-opts' + (q.one ? ' one' : '') + '" data-q="' + q.id + '">' + opts.map(function(o){
        return '<button type="button" class="' + (v === o ? 'on' : '') + '">' + esc(o) + '</button>'; }).join('') + '</div>';
    }
    if (q.type === 'select') return '<select data-q="' + q.id + '"><option value="">— оберіть —</option>' + q.opts.map(function(o){
        return '<option' + (v === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
    if (q.type === 'area') return '<textarea data-q="' + q.id + '">' + esc(v) + '</textarea>';
    return '<input data-q="' + q.id + '" value="' + esc(v) + '" placeholder="' + esc(q.ph || '') + '">';
  }
  function open(){
    var back = document.createElement('div');
    back.className = 'skdf-back';
    back.innerHTML = '<div class="skdf-win"><h3>💬 Відгук про демо</h3>'
      + '<p class="sub">1–2 хвилини. Відповіді зберігаються в цьому браузері, можна дописати пізніше.</p>'
      + Q.map(function(q){ return '<div class="skdf-q">' + esc(q.q) + '</div>' + field(q); }).join('')
      + '<div class="skdf-row"><button class="go" type="button">Надіслати</button><button class="x" type="button">Закрити</button></div>'
      + '<div class="skdf-st"></div></div>';
    document.body.appendChild(back);
    var st = back.querySelector('.skdf-st'), go = back.querySelector('.go');
    var left = S.sentAt ? WAIT - (Date.now() - S.sentAt) : 0;
    if (left > 0 && /^https:\/\//.test(SHEET_URL)) {
      go.disabled = true; go.textContent = 'Надіслано ✓';
      st.textContent = 'Відгук уже надіслано. Змінити відповіді й надіслати ще раз можна через ' + Math.ceil(left / 60000) + ' хв.';
    }
    if (!/^https:\/\//.test(SHEET_URL)) {
      go.textContent = 'Написати в Telegram';
      st.innerHTML = 'Надсилання ще налаштовується. Поділіться враженнями в групі <a href="' + TG + '" target="_blank" rel="noopener">t.me/schoolkingdoms</a>.';
    }
    back.addEventListener('click', function(e){
      var b = e.target.closest('.skdf-opts button');
      if (b) {
        var box = b.parentNode;
        Array.prototype.forEach.call(box.children, function(x){ x.classList.toggle('on', x === b); });
        S.ans[box.getAttribute('data-q')] = b.textContent; save(); return;
      }
      if (e.target === back || e.target.classList.contains('x')) back.remove();
    });
    back.addEventListener('input', function(e){
      var q = e.target.getAttribute && e.target.getAttribute('data-q');
      if (q) { S.ans[q] = e.target.value.slice(0, 2000); save(); }
    });
    go.onclick = function(){
      if (!/^https:\/\//.test(SHEET_URL)) { window.open(TG, '_blank', 'noopener'); return; }
      if (go.disabled) return;
      var data = { 'Форма': 'demo', 'Код': S.code, 'Сторінки демо': Object.keys(S.pages).join(', '),
                   'Пристрій': navigator.userAgent.slice(0, 200) };
      Q.forEach(function(q){ data[LABEL[q.id]] = S.ans[q.id] || ''; });
      go.disabled = true; go.textContent = 'Надсилаємо…';
      fetch(SHEET_URL, { method:'POST', mode:'no-cors', headers:{ 'Content-Type':'text/plain;charset=utf-8' }, body: JSON.stringify(data) })
        .then(function(){
          S.sent = (S.sent || 0) + 1; S.sentAt = Date.now(); save(); label();
          back.querySelector('.skdf-win').innerHTML = '<h3>🏆 Дякуємо!</h3><p>Відгук надіслано. '
            + (S.ans.beta === 'Так' ? 'Ми напишемо вам про доступ до бета-версії. ' : '')
            + 'Новини — у групі <a href="' + TG + '" target="_blank" rel="noopener">t.me/schoolkingdoms</a>.</p>'
            + '<div class="skdf-row"><button class="x" type="button">Закрити</button></div>';
        })
        .catch(function(){ go.disabled = false; go.textContent = 'Спробувати ще раз'; st.textContent = 'Не вдалося надіслати. Перевірте інтернет — відповіді збережені.'; });
    };
  }
})();
