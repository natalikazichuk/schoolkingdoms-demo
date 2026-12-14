/* ============================================================
   sk-diag.js — діагностичні Випробування для молодшої школи (1–4 клас).
   Формат як у 5 класі (klas-5/povtorennia-diagnostyka.html), але для малечі:
   великі кнопки, смайлики, 🔊 озвучка, власна цифрова клавіатура.

     1) «Як я думаю?»  — самооцінка кожної теми: 😎 вмію / 🤔 трохи / 😟 ще ні.
     2) «Що я вмію?»   — перевірка: по 2 завдання на тему, без підказок і без
                          «правильно / неправильно» (щоб не засмучувати й не
                          підказувати); «Не знаю» — чесний пропуск.
     3) Звіт: дитині — коротка картка (бал, що повторити, що добре виходить),
        батькам — порівняння самооцінки з результатом по кожній темі, помилки,
        поради й посилання на тренажери. Звіт пишеться через
        klas-5/sk-k5-report.js у localStorage['sk_k5_reports'] → сам їде в
        heroes/{id}.progress → кабінет батьків («📨 Звіти перевірок») і
        тижневий звіт (sk-weekly.js, розділ «Перевірки»).
     4) «Робота над помилками» — ті самі теми, нові числа, тепер з підказкою
        «правильно / ось як» (у звіт не йде).

   Підключення (див. klas-1/vyprobuvannia-matematyka.html):
     <div id="diag"></div>
     <script src="../klas-5/sk-k5-report.js?v=1"></script>
     <script src="дані-тем.js"></script>          // window.SKDIAG_DATA = {...}
     <script src="../sk-diag.js?v=N"></script>
     SKDIAG.mount(document.getElementById('diag'), SKDIAG_DATA);

   SKDIAG_DATA = {
     id:'g1-math', grade:1, subject:'Математика', icon:'🧮',
     back:'tests.html',
     parts:[{ id:'s1', name:'1 семестр', title:'Випробування 1 семестру', note:'вересень–грудень', cover?:'../img/tr/….webp',
              topics:[{ id, name, ex, say?, tip, links:[[href,label]], gen:[fn, fn] }] }]
   }
   gen() повертає завдання, зібране хелперами SKDIAG.num / SKDIAG.cho:
     { q:'html', say?:'текст для озвучки', kind:'num'|'choice', ans, opts?, big? }
   Збереження: localStorage['sk_diag_<id>_<part>'] = {self, last, history[]}.
   ============================================================ */
(function(){
'use strict';
if(window.SKDIAG) return;

/* ── утиліти (їх беруть і файли тем) ── */
function r(a, b){ return a + Math.floor(Math.random() * (b - a + 1)); }
function pick(a){ return a[Math.floor(Math.random() * a.length)]; }
function shuffle(a){ a = a.slice(); for(var i = a.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function plain(html){ var d = document.createElement('div'); d.innerHTML = String(html == null ? '' : html); return (d.textContent || '').replace(/\s+/g, ' ').trim(); }
function num(q, ans, extra){ return Object.assign({ q:q, kind:'num', ans:ans }, extra || {}); }
/* варіанти: правильний + хибні (без повторів); keep — не перемішувати (знаки >, <, =) */
function cho(q, ans, wrong, extra){
  var seen = {}, opts = [];
  [ans].concat(wrong).forEach(function(o){ o = String(o); if(!seen[o]){ seen[o] = 1; opts.push(o); } });
  return Object.assign({ q:q, kind:'choice', ans:String(ans), opts:extra && extra.keep ? opts : shuffle(opts) }, extra || {});
}
/* n однакових емодзі (для лічби), рядками по 5 — так їх легше рахувати */
function row(e, n){ var g = []; for(var i = 0; i < n; i += 5) g.push('<span class="dg-5">' + new Array(Math.min(5, n - i) + 1).join(e) + '</span>'); return '<span class="dg-row">' + g.join(' ') + '</span>'; }
/* ── малюнки (SVG) для файлів тем ── */
var COL = ['#4dabf7', '#ff6b6b', '#51cf66', '#ffa94d', '#cc5de8', '#ffd43b'];
function svg(w, h, body){ return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" xmlns="http://www.w3.org/2000/svg">' + body + '</svg>'; }
var INK = '#2c2b3a', TXT = ' font-family="Fredoka,Nunito,sans-serif" font-weight="700" fill="' + INK + '"';
/* фігура: трикутник, квадрат, прямокутник, круг, інакше п'ятикутник */
function shapeSvg(kind){
  var st = ' fill="' + pick(COL) + '" stroke="' + INK + '" stroke-width="3"';
  if(kind === 'трикутник') return svg(160, 130, '<polygon points="80,10 150,120 10,120"' + st + '/>');
  if(kind === 'квадрат') return svg(160, 130, '<rect x="25" y="5" width="115" height="115"' + st + '/>');
  if(kind === 'прямокутник') return svg(200, 120, '<rect x="5" y="20" width="190" height="85"' + st + '/>');
  if(kind === 'круг') return svg(160, 130, '<circle cx="80" cy="65" r="58"' + st + '/>');
  return svg(170, 140, '<polygon points="85,8 160,60 132,132 38,132 10,60"' + st + '/>');
}
/* лінія: відрізок, пряма, промінь, крива, інакше ламана */
function lineSvg(kind){
  var s = ' stroke="' + INK + '" stroke-width="4" fill="none" stroke-linecap="round"', dot = function(x, y){ return '<circle cx="' + x + '" cy="' + y + '" r="6" fill="#ff6b6b"/>'; };
  if(kind === 'відрізок') return svg(240, 60, '<line x1="30" y1="30" x2="210" y2="30"' + s + '/>' + dot(30, 30) + dot(210, 30));
  if(kind === 'пряма') return svg(240, 60, '<line x1="0" y1="40" x2="240" y2="20"' + s + '/>');
  if(kind === 'промінь') return svg(240, 60, '<line x1="30" y1="30" x2="238" y2="30"' + s + '/>' + dot(30, 30));
  if(kind === 'крива') return svg(240, 70, '<path d="M10 50 C 60 -10, 110 90, 160 30 S 220 20, 232 40"' + s + '/>');
  return svg(240, 80, '<polyline points="15,65 70,15 120,60 170,15 225,55"' + s + '/>' + dot(15, 65) + dot(70, 15) + dot(120, 60) + dot(170, 15) + dot(225, 55));
}
/* лінійка 0–10 см (1 см = 22 px) і відрізок від from до from + n */
function rulerSvg(n, from){
  from = from || 0;
  var u = 22, x0 = 14, b = '<rect x="4" y="44" width="' + (u * 10 + 20) + '" height="36" rx="5" fill="#ffe8a3" stroke="#c9a227" stroke-width="2"/>';
  for(var i = 0; i <= 10; i++){ var x = x0 + i * u; b += '<line x1="' + x + '" y1="44" x2="' + x + '" y2="58" stroke="#6b5a1e" stroke-width="2"/><text x="' + x + '" y="74" font-size="12" text-anchor="middle" fill="#6b5a1e" font-family="Nunito,sans-serif" font-weight="700">' + i + '</text>'; }
  var a = x0 + from * u, z = x0 + (from + n) * u;
  b += '<line x1="' + a + '" y1="26" x2="' + z + '" y2="26" stroke="#e03131" stroke-width="5" stroke-linecap="round"/><circle cx="' + a + '" cy="26" r="5" fill="#e03131"/><circle cx="' + z + '" cy="26" r="5" fill="#e03131"/>';
  return svg(u * 10 + 28, 84, b);
}
/* годинник: h — година (1–12), m — хвилини (0–55) */
function clockSvg(h, m){
  m = m || 0;
  var b = '<circle cx="70" cy="70" r="64" fill="#fff" stroke="' + INK + '" stroke-width="4"/>';
  for(var i = 1; i <= 12; i++){ var a = i * Math.PI / 6; b += '<text x="' + (70 + 50 * Math.sin(a)).toFixed(1) + '" y="' + (76 - 50 * Math.cos(a)).toFixed(1) + '" font-size="16" text-anchor="middle"' + TXT + '>' + i + '</text>'; }
  for(var k = 0; k < 60; k++){ if(k % 5){ var t = k * Math.PI / 30; b += '<circle cx="' + (70 + 61 * Math.sin(t)).toFixed(1) + '" cy="' + (70 - 61 * Math.cos(t)).toFixed(1) + '" r="1.2" fill="' + INK + '"/>'; } }
  var ha = ((h % 12) + m / 60) * Math.PI / 6, ma = m * Math.PI / 30;
  b += '<line x1="70" y1="70" x2="' + (70 + 30 * Math.sin(ha)).toFixed(1) + '" y2="' + (70 - 30 * Math.cos(ha)).toFixed(1) + '" stroke="' + INK + '" stroke-width="7" stroke-linecap="round"/>'
    + '<line x1="70" y1="70" x2="' + (70 + 46 * Math.sin(ma)).toFixed(1) + '" y2="' + (70 - 46 * Math.cos(ma)).toFixed(1) + '" stroke="#e03131" stroke-width="4" stroke-linecap="round"/>'
    + '<circle cx="70" cy="70" r="5" fill="' + INK + '"/>';
  return svg(140, 140, b);
}
/* кут: гострий, прямий, тупий (з позначкою прямого кута) */
function angleSvg(kind){
  var deg = kind === 'прямий' ? 90 : kind === 'гострий' ? r(30, 65) : r(115, 150), rot = r(-15, 15), a1 = rot * Math.PI / 180, a2 = (rot + deg) * Math.PI / 180;
  var cx = 70, cy = 110, L = 110, p1 = [cx + L * Math.cos(a1), cy - L * Math.sin(a1)], p2 = [cx + L * Math.cos(a2), cy - L * Math.sin(a2)];
  var s = ' stroke="' + INK + '" stroke-width="4" stroke-linecap="round"', mark = '';
  if(kind === 'прямий'){ var q = 16, u1 = [Math.cos(a1), -Math.sin(a1)], u2 = [Math.cos(a2), -Math.sin(a2)];
    mark = '<polyline points="' + (cx + q * u1[0]).toFixed(1) + ',' + (cy + q * u1[1]).toFixed(1) + ' ' + (cx + q * (u1[0] + u2[0])).toFixed(1) + ',' + (cy + q * (u1[1] + u2[1])).toFixed(1) + ' ' + (cx + q * u2[0]).toFixed(1) + ',' + (cy + q * u2[1]).toFixed(1) + '" fill="none" stroke="#e03131" stroke-width="2.5"/>'; }
  else mark = '<path d="M' + (cx + 22 * Math.cos(a1)).toFixed(1) + ' ' + (cy - 22 * Math.sin(a1)).toFixed(1) + ' A22 22 0 0 0 ' + (cx + 22 * Math.cos(a2)).toFixed(1) + ' ' + (cy - 22 * Math.sin(a2)).toFixed(1) + '" fill="none" stroke="#e03131" stroke-width="2.5"/>';
  return svg(200, 130, '<g transform="translate(20,0)"><line x1="' + cx + '" y1="' + cy + '" x2="' + p1[0].toFixed(1) + '" y2="' + p1[1].toFixed(1) + '"' + s + '/><line x1="' + cx + '" y1="' + cy + '" x2="' + p2[0].toFixed(1) + '" y2="' + p2[1].toFixed(1) + '"' + s + '/>' + mark + '</g>');
}
/* прямокутник, поділений на n рівних частин, k зафарбовано */
function partsSvg(n, k){
  var W = 240, H = 90, w = W / n, c = pick(COL), b = '';
  for(var i = 0; i < n; i++) b += '<rect x="' + (4 + i * w).toFixed(1) + '" y="4" width="' + w.toFixed(1) + '" height="' + H + '" fill="' + (i < k ? c : '#fff') + '" stroke="' + INK + '" stroke-width="3"/>';
  return svg(W + 8, H + 8, b);
}
/* стовпчаста діаграма: items = [[підпис, значення]], шкала через step */
function barsSvg(items, step){
  var mx = Math.max.apply(null, items.map(function(x){ return x[1]; })), top = Math.ceil(mx / step) * step, H = 150, bw = 46, gap = 26, x0 = 34, W = x0 + items.length * (bw + gap) + 4, b = '';
  for(var v = 0; v <= top; v += step){ var y = 10 + H - v / top * H; b += '<line x1="' + x0 + '" y1="' + y + '" x2="' + W + '" y2="' + y + '" stroke="#e5ddcc" stroke-width="1"/><text x="' + (x0 - 6) + '" y="' + (y + 4) + '" font-size="12" text-anchor="end"' + TXT + '>' + v + '</text>'; }
  items.forEach(function(it, i){ var h = it[1] / top * H, x = x0 + gap / 2 + i * (bw + gap); b += '<rect x="' + x + '" y="' + (10 + H - h) + '" width="' + bw + '" height="' + h + '" fill="' + COL[i % COL.length] + '" stroke="' + INK + '" stroke-width="2"/><text x="' + (x + bw / 2) + '" y="' + (H + 34) + '" font-size="22" text-anchor="middle">' + it[0] + '</text>'; });
  return svg(W, H + 44, b);
}

/* відмінювання: pl(5, ['яблуко','яблука','яблук']) → «5 яблук» */
function pl(n, f){ var a = n % 100, b = n % 10; return n + ' ' + ((a >= 11 && a <= 14) ? f[2] : b === 1 ? f[0] : (b >= 2 && b <= 4) ? f[1] : f[2]); }
function today(){ var d = new Date(); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear(); }

/* ── озвучка: системний голос uk-UA (sk-voice.js, якщо є, лагодить Android і підставляє сервер) ── */
function say(text){
  try{
    var ss = window.speechSynthesis; if(!ss || !text) return;
    ss.cancel();
    var t = String(text).replace(/=\s*\?/g, ' дорівнює скільки?').replace(/[◻□]/g, ' віконце ').replace(/−/g, ' мінус ').replace(/\s·\s/g, ' помножити на ').replace(/(\d)\s:\s(\d)/g, '$1 поділити на $2').replace(/\+/g, ' плюс ').replace(/=/g, ' дорівнює ')
      .replace(/(\d)\s*дм(?![а-яіїєґ])/g, '$1 дециметрів').replace(/(\d)\s*см(?![а-яіїєґ])/g, '$1 сантиметрів').replace(/(\d)\s*кг(?![а-яіїєґ])/g, '$1 кілограмів').replace(/(\d)\s*л(?![а-яіїєґ])/g, '$1 літрів').replace(/(\d)\s*грн(?![а-яіїєґ])/g, '$1 гривень');
    var u = new SpeechSynthesisUtterance(t);
    u.lang = 'uk-UA'; u.rate = .92;
    ss.speak(u);
  }catch(e){}
}

var RATE = { yes:{ e:'😎', t:'Вмію', l:'вміє' }, unsure:{ e:'🤔', t:'Трохи', l:'не впевнена(ий)' }, no:{ e:'😟', t:'Ще ні', l:'не вміє' } };

/* ── CSS (світла «пісочна» тема, як у тренажерах klas-2) ── */
var CSS = ''
+ '.dg{width:100%;max-width:640px;margin:0 auto;display:flex;flex-direction:column;font-family:"Nunito",system-ui,sans-serif;color:#2c2b3a;'
+   '--line:#ece3d2;--soft:#6b6a7d;--good:#37b26f;--good-bg:#e4f7ec;--bad:#e06666;--bad-bg:#fbe7e7;--mid:#e0a020;--mid-bg:#fff4dc;--blue:#4dabf7;--purple:#cc5de8}'
+ '.dg h1,.dg h2,.dg h3,.dg .disp{font-family:"Fredoka","Nunito",sans-serif;font-weight:700;margin:0}'
+ '.dg .scr{display:none;flex-direction:column;gap:12px}.dg .scr.on{display:flex;animation:dgpop .3s ease}'
+ '@keyframes dgpop{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}'
+ '@media (prefers-reduced-motion:reduce){.dg *{animation:none!important;transition:none!important}}'
+ '.dg .hide{display:none!important}'
+ '.dg .top{display:flex;align-items:center;gap:10px}.dg .top h2{font-size:20px;flex:1}'
+ '.dg .ib{width:44px;height:44px;border:2px solid var(--line);background:#fff;border-radius:14px;font-size:20px;cursor:pointer;display:grid;place-items:center;flex:none;color:#2c2b3a;box-shadow:0 1px 3px rgba(44,43,58,.14)}'
+ '.dg .bb{border:none;border-radius:18px;padding:14px 20px;width:100%;cursor:pointer;font-family:"Fredoka","Nunito",sans-serif;font-weight:700;font-size:20px;color:#fff;background:var(--blue);box-shadow:0 6px 0 #2f8fd6}'
+ '.dg .bb:active{transform:translateY(3px);box-shadow:0 3px 0 #2f8fd6}'
+ '.dg .bb.green{background:#51cf66;box-shadow:0 6px 0 #37a052}.dg .bb.orange{background:#ffa94d;box-shadow:0 6px 0 #e08a2c}'
+ '.dg .bb.ghost{background:#fff;color:#2c2b3a;border:2px solid var(--line);box-shadow:0 6px 0 rgba(44,43,58,.13)}'
+ '.dg .bb:disabled{opacity:.45;cursor:default}'
+ '.dg .card{background:#fff;border:2px solid var(--line);border-radius:20px;padding:14px 16px;box-shadow:0 5px 16px rgba(44,43,58,.08)}'
+ '.dg .muted{color:var(--soft);font-weight:700}'
+ '.dg .hero img{display:block;width:min(56vw,220px);height:auto;margin:0 auto -4px;border-radius:22px}'
+ '.dg .hero{text-align:center}.dg .hero h1{font-size:30px;color:#1e3a6b;line-height:1.15;margin-top:6px}'
+ '.dg .parts{display:grid;grid-template-columns:1fr 1fr;gap:8px}'
+ '.dg .parts button{border:3px solid var(--line);background:#fff;border-radius:18px;padding:12px 6px;cursor:pointer;font-family:"Fredoka","Nunito",sans-serif;font-weight:700;font-size:19px;color:#2c2b3a}'
+ '.dg .parts button small{display:block;font-family:"Nunito";font-size:13px;color:var(--soft);font-weight:800}'
+ '.dg .parts button.on{border-color:var(--blue);background:#eaf5ff}'
+ '.dg .steps{display:flex;flex-direction:column;gap:8px;text-align:left}'
+ '.dg .step{display:flex;gap:12px;align-items:flex-start;font-size:16px}'
+ '.dg .step b.n{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:#fff;font-family:"Fredoka";font-size:18px}'
+ '.dg .prev{background:var(--good-bg);border-color:#bfe8cf}'
+ '.dg .tp{display:flex;flex-direction:column;gap:8px}'
+ '.dg .tp .h{display:flex;gap:8px;align-items:flex-start}.dg .tp h3{font-size:18px;flex:1}'
+ '.dg .tp .ex{font-size:19px;font-weight:800;text-align:center;background:#fffaf0;border-radius:14px;padding:8px}'
+ '.dg .tp .ex .dg-row{display:block;font-size:26px;letter-spacing:1px}'
+ '.dg .snd{flex:none;width:38px;height:38px;border-radius:12px;border:2px solid #cfe3fb;background:#f4f9ff;font-size:18px;cursor:pointer}'
+ '.dg .rate{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}'
+ '.dg .rate button{border:3px solid var(--line);background:#fff;border-radius:16px;padding:8px 4px;cursor:pointer;font-family:"Nunito";font-weight:800;font-size:15px;color:#2c2b3a;display:flex;flex-direction:column;align-items:center;gap:2px}'
+ '.dg .rate button span{font-size:32px;line-height:1.1}'
+ '.dg .rate button.on[data-v="yes"]{background:var(--good-bg);border-color:var(--good)}'
+ '.dg .rate button.on[data-v="unsure"]{background:var(--mid-bg);border-color:var(--mid)}'
+ '.dg .rate button.on[data-v="no"]{background:var(--bad-bg);border-color:var(--bad)}'
+ '.dg .sticky{position:sticky;bottom:calc(84px + env(safe-area-inset-bottom));z-index:3}'
+ '.dg .allyes{align-self:center;padding:10px 22px;border-radius:999px;border:3px solid #9ad8b4;background:#e9f9ef;color:#1f7a47;font:700 18px "Fredoka","Nunito",sans-serif;cursor:pointer}'
+ '.dg .bar{height:14px;background:#fff;border:2px solid var(--line);border-radius:10px;overflow:hidden}'
+ '.dg .bar i{display:block;height:100%;background:linear-gradient(90deg,var(--blue),var(--purple));width:0;transition:width .3s}'
+ '.dg .qtag{font-weight:800;color:var(--soft);font-size:14px;display:flex;gap:8px;align-items:center;justify-content:space-between}'
+ '.dg .qtext{font-size:23px;font-weight:800;line-height:1.45;text-align:center}'
+ '.dg .qtext .dg-row{display:block;font-size:34px;letter-spacing:2px;line-height:1.35;margin:4px 0}'
+ '.dg .qtext .ex{display:block;font-family:"Fredoka","Nunito",sans-serif;font-size:34px;white-space:nowrap;margin:6px 0}'
+ '.dg .qtext .dg-txt{display:block;white-space:normal;font-size:.92em;font-weight:700;line-height:1.45;margin:8px 0;padding:10px 12px;background:#fffaf0;border-radius:14px;text-align:left}'
+ '.dg .qtext svg{display:block;margin:6px auto;max-width:100%;height:auto}'
+ '.dg .qtext table{margin:6px auto;border-collapse:collapse;font-size:20px}'
+ '.dg .qtext td,.dg .qtext th{border:2px solid var(--line);padding:4px 12px}'
+ '.dg .field{font-family:"Fredoka","Nunito",sans-serif;font-size:36px;text-align:center;min-height:62px;border:3px solid var(--line);border-radius:18px;background:#fff;display:grid;place-items:center;letter-spacing:2px}'
+ '.dg .field.empty{color:#c9c2b4}.dg .field.ok{border-color:var(--good);background:var(--good-bg)}.dg .field.bad{border-color:var(--bad);background:var(--bad-bg)}'
+ '.dg .pad{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}'
+ '.dg .pad button{border:2px solid var(--line);background:#fff;border-radius:14px;padding:10px 0;font-family:"Fredoka";font-size:26px;font-weight:600;cursor:pointer;color:#2c2b3a;box-shadow:0 3px 0 rgba(44,43,58,.12)}'
+ '.dg .pad button:active{transform:translateY(2px);box-shadow:none}'
+ '.dg .opts{display:grid;grid-template-columns:1fr 1fr;gap:8px}'
+ '.dg .opts button{border:3px solid var(--line);background:#fff;border-radius:16px;padding:14px 8px;cursor:pointer;font-family:"Fredoka","Nunito",sans-serif;font-weight:600;font-size:22px;color:#2c2b3a}'
+ '.dg .opts.big button{font-size:34px;padding:10px 6px}'
+ '.dg .opts button.pick{border-color:var(--blue);background:#eaf5ff}'
+ '.dg .opts button.ok{border-color:var(--good);background:var(--good-bg)}.dg .opts button.bad{border-color:var(--bad);background:var(--bad-bg)}'
+ '.dg .fb{border-radius:16px;padding:10px 14px;font-weight:800;font-size:17px}.dg .fb.ok{background:var(--good-bg);color:#1f7a49}.dg .fb.bad{background:var(--bad-bg);color:#a33}'
+ '.dg .row2{display:grid;grid-template-columns:1fr 1.4fr;gap:8px}'
+ '.dg .score{display:flex;gap:10px;flex-wrap:wrap}.dg .score .card{flex:1 1 140px;text-align:center}'
+ '.dg .score .big{font-family:"Fredoka";font-size:32px;font-weight:700}'
+ '.dg .sec h3{font-size:19px;margin:6px 0 2px}'
+ '.dg .rep{display:flex;flex-direction:column;gap:6px}.dg .rep .head{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}'
+ '.dg .pill{flex:none;font-size:13px;font-weight:800;border-radius:999px;padding:3px 10px;white-space:nowrap}'
+ '.dg .pill.g{background:var(--good-bg);color:#1f7a49}.dg .pill.m{background:var(--mid-bg);color:#8a5a00}.dg .pill.b{background:var(--bad-bg);color:#a33}.dg .pill.p{background:#efe7fb;color:#6a3fb0}'
+ '.dg .rep ul{margin:0;padding-left:20px}.dg .rep a{color:#2f6fc0;font-weight:800}'
+ '.dg .tbl{width:100%;border-collapse:collapse;font-size:14.5px}.dg .tbl th,.dg .tbl td{border-bottom:1px solid var(--line);padding:7px 4px;text-align:left;vertical-align:top}'
+ '.dg .tbl th{color:var(--soft);font-size:12.5px}'
+ '.dg details summary{cursor:pointer;font-weight:800}'
+ '.dg .err{font-size:15px;border-bottom:1px dashed var(--line);padding:6px 0}.dg .err .dg-row{font-size:20px}.dg .err svg{max-width:220px;height:auto;display:block}'
+ '.dg .btns{display:flex;flex-direction:column;gap:10px}'
+ '.dg .dg-row .dg-5{display:block;white-space:nowrap}'
+ '.dg #dgToTest.ready{animation:dgcall 1.4s ease-in-out infinite}'
+ '@keyframes dgcall{0%,100%{transform:scale(1);box-shadow:0 6px 16px rgba(77,171,247,.35)}50%{transform:scale(1.05);box-shadow:0 0 0 8px rgba(77,171,247,.22),0 10px 24px rgba(77,171,247,.55)}}'
+ '@media (prefers-reduced-motion:reduce){.dg #dgToTest.ready{animation:none}}'
+ '.dg .stars{font-size:44px;text-align:center;letter-spacing:4px}'
+ '@media print{.dg .noprint,#sk-footer,.botnav,nav{display:none!important}.dg .scr{display:none!important}.dg #dgReport{display:flex!important}.dg .card{box-shadow:none;break-inside:avoid}}';

function mount(root, DATA){
  if(!document.getElementById('sk-diag-css')){ var st = document.createElement('style'); st.id = 'sk-diag-css'; st.textContent = CSS; document.head.appendChild(st); }
  root.classList.add('dg');
  var parts = DATA.parts, P = null, TOPICS = [], DB = {}, SELF = {}, QS = [], qi = 0, MODE = 'test', typed = '', locked = false;
  var qsPart = (location.search.match(/[?&](?:part|sem)=([\w-]+)/) || [])[1];
  if(qsPart && /^\d$/.test(qsPart)) qsPart = 's' + qsPart;
  /* відкрито з плитки конкретного семестру (?sem=N) — лише ця частина, без перемикача:
     інакше прохід іншого семестру зараховувався б плитці, з якої зайшли */
  var LOCK = !!qsPart && parts.some(function(p){ return p.id === qsPart; });

  root.innerHTML = ''
  + '<section class="scr on" id="dgStart">'
  +   '<div class="top noprint"><button class="ib" type="button" data-act="back" aria-label="Назад">←</button><span></span></div>'
  +   '<div class="hero"><img id="dgCover" class="hide" alt=""><h1 id="dgH1"></h1><p class="muted" style="margin:6px 0 0" id="dgSub"></p></div>'
  +   '<div class="parts noprint" id="dgParts"></div>'
  +   '<div class="card steps">'
  +     '<div class="step"><b class="n" style="background:#ffa94d">1</b><div><b>Як я думаю?</b> Подивись на кожну тему й чесно скажи: 😎 вмію, 🤔 трохи чи 😟 ще ні. Це не оцінка!</div></div>'
  +     '<div class="step"><b class="n" style="background:#4dabf7">2</b><div><b>Що я вмію?</b> <span id="dgNq"></span> Не знаєш — тисни «Не знаю», не вгадуй.</div></div>'
  +     '<div class="step"><b class="n" style="background:#51cf66">3</b><div><b>Порівняймо!</b> Побачиш, що вже добре виходить, а що варто повторити. Повний звіт — батькам.</div></div>'
  +   '</div>'
  +   '<div class="card prev hide" id="dgPrev"></div>'
  +   '<div class="btns"><button class="bb green" type="button" data-act="begin">Почати 🚀</button>'
  +   '<button class="bb ghost hide" type="button" data-act="last" id="dgLastBtn">📋 Останній звіт</button></div>'
  + '</section>'
  + '<section class="scr" id="dgSelf">'
  +   '<div class="top"><button class="ib" type="button" data-act="start" aria-label="Назад">←</button><h2>Крок 1 · Як я думаю?</h2></div>'
  +   '<p class="muted" style="margin:0">Розв\'язувати не треба — лише подумай: чи впораєшся з таким завданням? 🔊 — послухати.</p>'
  +   '<button type="button" class="allyes" data-act="allyes">😎 Я все вмію!</button>'
  +   '<div id="dgSelfList" style="display:flex;flex-direction:column;gap:10px"></div>'
  +   '<div class="sticky"><button class="bb" type="button" data-act="totest" id="dgToTest" disabled></button></div>'
  + '</section>'
  + '<section class="scr" id="dgTest">'
  +   '<div class="top"><button class="ib" type="button" data-act="quit" aria-label="Зупинити">←</button><h2 id="dgTestH">Крок 2 · Що я вмію?</h2><b id="dgNum" class="muted"></b></div>'
  +   '<div class="bar"><i id="dgBar"></i></div>'
  +   '<div class="card" style="display:flex;flex-direction:column;gap:12px">'
  +     '<div class="qtag"><span id="dgTag"></span><button class="snd" type="button" data-act="sayq" aria-label="Послухати">🔊</button></div>'
  +     '<div class="qtext" id="dgQ"></div>'
  +     '<div id="dgNumBox" class="hide" style="display:flex;flex-direction:column;gap:8px"><div class="field empty" id="dgField">?</div>'
  +       '<div class="pad">' + [1,2,3,4,5,6,7,8,9,0].map(function(d){ return '<button type="button" data-d="' + d + '">' + d + '</button>'; }).join('') + '</div>'
  +       '<div class="pad" style="grid-template-columns:1fr"><button type="button" data-d="del" style="font-size:20px">⌫ Стерти</button></div></div>'
  +     '<div id="dgOpts" class="opts hide"></div>'
  +     '<div id="dgFb" class="fb hide"></div>'
  +   '</div>'
  +   '<div class="row2" id="dgBtns"><button class="bb ghost" type="button" data-act="skip">🤷 Не знаю</button><button class="bb" type="button" data-act="ok" id="dgOk">Далі →</button></div>'
  +   '<button class="bb green hide" type="button" data-act="next" id="dgNext">Далі →</button>'
  + '</section>'
  + '<section class="scr" id="dgReport">'
  +   '<div class="top noprint"><button class="ib" type="button" data-act="start" aria-label="На початок">←</button><h2>Крок 3 · Порівняймо!</h2></div>'
  +   '<div id="dgRep" style="display:flex;flex-direction:column;gap:12px"></div>'
  +   '<div class="btns noprint">'
  +     '<button class="bb orange hide" type="button" data-act="fix" id="dgFixBtn">🛠 Робота над помилками</button>'
  +     '<button class="bb" type="button" data-act="print">🖨 Надрукувати / зберегти PDF</button>'
  +     '<button class="bb ghost" type="button" data-act="retest">🔁 Пройти ще раз (нові завдання)</button>'
  +   '</div>'
  + '</section>'
  + '<section class="scr" id="dgFixEnd">'
  +   '<div class="card" style="text-align:center;display:flex;flex-direction:column;gap:8px"><div class="stars" id="dgFixStars"></div><h2 id="dgFixH"></h2><p class="muted" id="dgFixP" style="margin:0"></p></div>'
  +   '<div class="btns"><button class="bb orange" type="button" data-act="fix">🛠 Ще раз (нові числа)</button><button class="bb ghost" type="button" data-act="last">📋 До звіту</button></div>'
  + '</section>';

  function $(id){ return document.getElementById(id); }
  function show(id){ root.querySelectorAll('.scr').forEach(function(s){ s.classList.toggle('on', s.id === id); }); window.scrollTo(0, 0); if(id === 'dgStart') paintStart(); }
  function key(){ return 'sk_diag_' + DATA.id + '_' + P.id; }
  function load(){ try{ return JSON.parse(localStorage.getItem(key()) || '{}') || {}; }catch(e){ return {}; } }
  function store(){ try{ localStorage.setItem(key(), JSON.stringify(DB)); }catch(e){} }
  function topicOf(id){ for(var i = 0; i < TOPICS.length; i++) if(TOPICS[i].id === id) return TOPICS[i]; return { name:id }; }
  function choosePart(id){
    P = parts.filter(function(p){ return p.id === id; })[0] || parts[0];
    TOPICS = P.topics; DB = load();
    try{ localStorage.setItem('sk_diag_' + DATA.id + '_part', P.id); }catch(e){}
  }
  var savedPart; try{ savedPart = localStorage.getItem('sk_diag_' + DATA.id + '_part'); }catch(e){}
  choosePart(qsPart || savedPart || parts[0].id);

  function paintStart(){
    $('dgH1').textContent = (DATA.icon || '🏆') + ' ' + P.title;
    var cv = $('dgCover');   // обкладинка семестру (parts[].cover), якщо є
    if(P.cover){ cv.src = P.cover; cv.classList.remove('hide'); cv.onerror = function(){ cv.classList.add('hide'); }; } else cv.classList.add('hide');
    $('dgSub').textContent = DATA.subject + ' · ' + DATA.grade + ' клас' + (P.note ? ' · ' + P.note : '');
    $('dgNq').textContent = TOPICS.length * 2 + ' завдань — по 2 на кожну з ' + TOPICS.length + ' тем.';
    $('dgParts').innerHTML = (parts.length < 2 || LOCK) ? '' : parts.map(function(p){
      var d; try{ d = JSON.parse(localStorage.getItem('sk_diag_' + DATA.id + '_' + p.id) || '{}'); }catch(e){ d = {}; }
      return '<button type="button" data-part="' + p.id + '"' + (p === P ? ' class="on"' : '') + '>' + esc(p.name) + '<small>' + (d && d.last ? '✅ ' + d.last.score + ' з ' + d.last.total : esc(p.note || '')) + '</small></button>';
    }).join('');
    var box = $('dgPrev'), btn = $('dgLastBtn');
    if(DB.last){
      box.classList.remove('hide'); btn.classList.remove('hide');
      var h = (DB.history || []).map(function(x){ return x.score + '/' + x.total + ' (' + x.date + ')'; }).join(' · ');
      box.innerHTML = '✅ Ти вже проходив(ла) це Випробування: <b>' + DB.last.score + ' з ' + DB.last.total + '</b> (' + DB.last.date + ').' + (h ? '<br><span class="muted">Спроби: ' + h + '</span>' : '');
    } else { box.classList.add('hide'); btn.classList.add('hide'); }
  }

  /* ── крок 1: самооцінка ── */
  function paintSelf(){
    var list = $('dgSelfList');
    list.innerHTML = TOPICS.map(function(t, i){
      return '<div class="card tp" data-id="' + t.id + '"><div class="h"><h3>' + (i + 1) + '. ' + esc(t.name) + '</h3><button class="snd" type="button" data-say="' + i + '" aria-label="Послухати">🔊</button></div>'
        + '<div class="ex">' + t.ex + '</div>'
        + '<div class="rate">' + Object.keys(RATE).map(function(k){ return '<button type="button" data-v="' + k + '"' + (SELF[t.id] === k ? ' class="on"' : '') + '><span>' + RATE[k].e + '</span>' + RATE[k].t + '</button>'; }).join('') + '</div></div>';
    }).join('');
    list.querySelectorAll('.tp').forEach(function(card){
      card.querySelectorAll('.rate button').forEach(function(b){
        b.onclick = function(){
          SELF[card.dataset.id] = b.dataset.v;
          card.querySelectorAll('.rate button').forEach(function(x){ x.classList.toggle('on', x === b); });
          updSelf();
          var nx = card.nextElementSibling;
          if(nx && !SELF[nx.dataset.id]) setTimeout(function(){ nx.scrollIntoView({ behavior:'smooth', block:'center' }); }, 150);
        };
      });
    });
    list.querySelectorAll('[data-say]').forEach(function(b){ b.onclick = function(){ var t = TOPICS[+b.dataset.say]; say(t.name + '. Наприклад: ' + (t.say || plain(t.ex))); }; });
    updSelf();
  }
  function updSelf(){
    var n = Object.keys(SELF).length, b = $('dgToTest');
    b.disabled = n < TOPICS.length;
    b.classList.toggle('ready', n >= TOPICS.length);   // усе відмічено — кнопка «кличе» далі
    b.textContent = n < TOPICS.length ? 'Далі — перевіримо! (' + n + '/' + TOPICS.length + ')' : 'Далі — перевіримо! 🚀';
  }

  /* ── крок 2: перевірка ── */
  function build(topics){
    QS = [];
    topics.forEach(function(t){ t.gen.forEach(function(g){ var q = g(); q.topic = t.id; QS.push(q); }); });
    for(var tries = 0; tries < 60; tries++){       // дві задачі однієї теми — не підряд
      QS = shuffle(QS); var ok = true;
      for(var i = 1; i < QS.length; i++) if(QS[i].topic === QS[i - 1].topic){ ok = false; break; }
      if(ok) break;
    }
    qi = 0;
  }
  function paintQ(){
    var q = QS[qi]; locked = false; typed = '';
    $('dgNum').textContent = (qi + 1) + '/' + QS.length;
    $('dgBar').style.width = (qi / QS.length * 100) + '%';
    $('dgTag').textContent = topicOf(q.topic).name;
    $('dgQ').innerHTML = q.q;
    var fb = $('dgFb'); fb.className = 'fb hide'; fb.textContent = '';
    $('dgBtns').classList.remove('hide'); $('dgNext').classList.add('hide');
    var isNum = q.kind === 'num';
    $('dgNumBox').classList.toggle('hide', !isNum); $('dgOpts').classList.toggle('hide', isNum);
    $('dgOk').classList.toggle('hide', !isNum);
    $('dgBtns').style.gridTemplateColumns = isNum ? '' : '1fr';
    if(isNum) paintField();
    else {
      var o = $('dgOpts'); o.className = 'opts' + (q.big ? ' big' : '');
      o.innerHTML = q.opts.map(function(x, i){ return '<button type="button" data-i="' + i + '">' + x + '</button>'; }).join('');
      o.querySelectorAll('button').forEach(function(b){ b.onclick = function(){ answer(q.opts[+b.dataset.i], b); }; });
    }
  }
  function paintField(){ var f = $('dgField'); f.className = 'field' + (typed ? '' : ' empty'); f.textContent = typed || '?'; }
  root.querySelector('#dgNumBox').addEventListener('click', function(e){
    var b = e.target.closest('button[data-d]'); if(!b || locked) return;
    var d = b.dataset.d;
    if(d === 'del') typed = typed.slice(0, -1); else if(typed.length < 3) typed = (typed === '0' ? '' : typed) + d;
    paintField();
  });
  document.addEventListener('keydown', function(e){
    if(!$('dgTest').classList.contains('on') || !QS[qi] || QS[qi].kind !== 'num' || locked) { if(e.key === 'Enter' && !$('dgNext').classList.contains('hide') && $('dgTest').classList.contains('on')) next(); return; }
    if(/^\d$/.test(e.key) && typed.length < 3){ typed = (typed === '0' ? '' : typed) + e.key; paintField(); }
    else if(e.key === 'Backspace'){ typed = typed.slice(0, -1); paintField(); }
    else if(e.key === 'Enter' && typed) answer(typed);
  });

  function answer(val, btn){
    if(locked) return;
    var q = QS[qi], ok;
    if(val === null){ ok = false; q.skip = true; q.given = null; }
    else if(q.kind === 'num'){
      if(!typed && val === typed){ var fb0 = $('dgFb'); fb0.className = 'fb bad'; fb0.textContent = 'Набери число на клавіатурі 🙂'; return; }
      ok = +val === +q.ans; q.given = String(+val);
    } else { ok = val === q.ans; q.given = val; }
    locked = true; q.ok = ok;
    if(MODE === 'test'){
      // у перевірці не кажемо «правильно / ні» — лише позначаємо вибір і йдемо далі
      if(btn) btn.classList.add('pick');
      try{ if(window.skReportProgress) skReportProgress(qi + 1, QS.length); }catch(e){}
      setTimeout(next, btn ? 380 : 120);
      return;
    }
    // робота над помилками: показуємо правильну відповідь
    var fb = $('dgFb');
    if(q.kind === 'num'){ $('dgField').className = 'field ' + (ok ? 'ok' : 'bad'); }
    else root.querySelectorAll('#dgOpts button').forEach(function(b){ var o = q.opts[+b.dataset.i]; b.disabled = true; if(o === q.ans) b.classList.add('ok'); else if(b === btn) b.classList.add('bad'); });
    var right = q.kind === 'num' ? q.ans : q.ans;
    if(ok){ fb.className = 'fb ok'; fb.innerHTML = pick(['Правильно! ✅', 'Так! 🎉', 'Чудово! ⭐', 'Молодець! 🎯']); }
    else { fb.className = 'fb bad'; fb.innerHTML = (q.skip ? 'Нічого страшного! ' : 'Не зовсім. ') + 'Правильно: <b>' + right + '</b>' + (q.why ? '<br><span style="font-weight:700">' + q.why + '</span>' : ''); }
    $('dgBtns').classList.add('hide');
    var nx = $('dgNext'); nx.classList.remove('hide'); nx.textContent = qi + 1 < QS.length ? 'Далі →' : 'Готово! ⭐';
  }
  function next(){
    if(qi + 1 < QS.length){ qi++; paintQ(); return; }
    if(MODE === 'test') finish(); else finishFix();
  }

  function finish(){
    var res = {}, score = 0;
    TOPICS.forEach(function(t){ res[t.id] = { ok:0, n:0, skip:0 }; });
    QS.forEach(function(q){ var x = res[q.topic]; x.n++; if(q.ok){ x.ok++; score++; } if(q.skip) x.skip++; });
    var errs = QS.filter(function(q){ return !q.ok; }).map(function(q){ return { topic:q.topic, q:q.q, given:q.given, ans:String(q.ans) }; });
    DB.self = Object.assign({}, SELF);
    DB.last = { date:today(), score:score, total:QS.length, res:res, self:Object.assign({}, SELF), errs:errs };
    DB.history = (DB.history || []).concat([{ date:DB.last.date, score:score, total:QS.length }]).slice(-6);
    store();
    try{ if(window.skFinishRecord) skFinishRecord(); }catch(e){}
    try{ if(window.SKK5) SKK5.save(buildRep(DB.last)); }catch(e){}
    paintReport(DB.last);
    show('dgReport');
  }

  /* ── крок 3: звіт ── */
  function verdict(self, ok, n){
    var full = ok === n, zero = ok === 0;
    if(self === 'yes'){
      if(full) return { k:'ok', p:'g', t:'✅ Вміє — і справді вміє' };
      if(zero) return { k:'over', p:'b', t:'🚩 Думає, що вміє, але не впорався(лась)' };
      return { k:'over', p:'m', t:'⚠️ Думає, що вміє, — є помилка' };
    }
    if(full) return { k:'better', p:'p', t:'💪 Вміє краще, ніж думає' };
    if(zero) return { k:'weak', p:'b', t:'🔁 Треба повторити' };
    return { k:'weak', p:'m', t:'🔁 Треба закріпити' };
  }
  function linksHtml(t){ return (t.links || []).map(function(l){ return '<li><a href="' + l[0] + '">' + esc(l[1]) + '</a></li>'; }).join(''); }
  function repCard(g){
    var links = linksHtml(g.t);
    return '<div class="card rep"><div class="head"><b>' + esc(g.t.name) + '</b><span class="pill ' + g.v.p + '">' + g.x.ok + '/' + g.x.n + '</span></div>'
      + '<div class="muted" style="font-size:14px">Самооцінка: ' + RATE[g.s].e + ' ' + RATE[g.s].t + ' · ' + g.v.t + '</div>'
      + '<div><b>Що повторити:</b> ' + esc(g.t.tip) + '</div>'
      + (links ? '<div><b>Тренажери на сайті:</b><ul>' + links + '</ul></div>' : '')
      + '</div>';
  }
  function title(){ return P.title + ' · ' + DATA.subject + ' · ' + DATA.grade + ' клас'; }
  function buildRep(L){
    var self = L.self || {}, res = L.res, rp = [], strong = [], better = [], over = [], pct = L.score / L.total;
    var topics = TOPICS.map(function(t){
      var x = res[t.id] || { ok:0, n:2 }, s = self[t.id] || 'unsure', v = verdict(s, x.ok, x.n);
      var item = { name:t.name, tip:t.tip, links:t.links, ok:x.ok };
      if(v.k === 'over'){ over.push(t.name); rp.push(item); } else if(v.k === 'weak') rp.push(item);
      else if(v.k === 'better') better.push(t.name); else strong.push(t.name);
      return { name:t.name, self:s, ok:x.ok, n:x.n };
    });
    rp.sort(function(a, b){ return a.ok - b.ok; });
    var match = topics.filter(function(t){ return (t.self === 'yes' && t.ok === t.n) || (t.self === 'no' && t.ok === 0) || (t.self === 'unsure' && t.ok > 0 && t.ok < t.n); }).length;
    return { kind:'diag', title:title(), score:L.score, total:L.total, grade:null,
      subject:DATA.subject, klas:DATA.grade, part:P.id, selfMatch:match,
      verdict: pct >= .9 ? 'Чудово! Цей семестр ти знаєш на «відмінно»!' : pct >= .7 ? 'Добре! Лишилося підтягнути кілька тем.' : pct >= .5 ? 'Непогано! Кілька тем треба повторити.' : 'Повторімо разом — почни з тем нижче.',
      repeat:rp.map(function(x){ return { name:x.name, tip:x.tip, links:x.links }; }), strong:strong, better:better, over:over,
      topics:topics,
      wrong:(L.errs || []).map(function(e){ return { topic:topicOf(e.topic).name, q:e.q, given:e.given == null ? 'не знаю' : e.given, right:e.ans }; }) };
  }
  function paintReport(L){
    var self = L.self || {}, res = L.res, G = { over:[], weak:[], better:[], ok:[] }, match = 0;
    TOPICS.forEach(function(t){
      var x = res[t.id] || { ok:0, n:2 }, s = self[t.id] || 'unsure', v = verdict(s, x.ok, x.n);
      G[v.k].push({ t:t, v:v, x:x, s:s });
      if((s === 'yes' && x.ok === x.n) || (s === 'no' && x.ok === 0) || (s === 'unsure' && x.ok > 0 && x.ok < x.n)) match++;
    });
    G.weak.sort(function(a, b){ return a.x.ok - b.x.ok; }); G.over.sort(function(a, b){ return a.x.ok - b.x.ok; });
    var pct = Math.round(L.score / L.total * 100), hist = DB.history || [], prev = hist.length > 1 ? hist[hist.length - 2] : null;
    var nStars = pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 40 ? 1 : 0;
    var h = '<div class="score">'
      + '<div class="card"><div class="muted">Перевірка</div><div class="big">' + L.score + ' / ' + L.total + '</div><div class="muted">' + pct + '% · ' + L.date + '</div></div>'
      + '<div class="card"><div class="muted">Самооцінка збіглася</div><div class="big">' + match + ' / ' + TOPICS.length + '</div><div class="muted">тем</div></div>'
      + '<div class="card"><div class="muted">Повторити</div><div class="big">' + (G.over.length + G.weak.length) + '</div><div class="muted">тем</div></div></div>';
    if(prev) h += '<div class="card">📈 Попередня спроба: <b>' + prev.score + '/' + prev.total + '</b> (' + prev.date + ') → зараз <b>' + L.score + '/' + L.total + '</b>.</div>';
    h += '<div class="card muted" style="font-size:14.5px">Як читати: у кожній темі 2 завдання. <b>2/2</b> — тему знає, <b>1/2</b> — закріпити, <b>0/2</b> — повторити. '
      + 'Під час перевірки дитина не бачила, правильно чи ні, — тож самооцінка чесна. Найважливіше — теми з 🚩/⚠️: дитина впевнена, але помиляється, — сама вона їх повторювати не захоче. '
      + 'Самооцінку першокласника обговорюйте м\'яко: вміння оцінювати себе ще тільки формується.</div>';
    if(G.over.length) h += '<div class="sec"><h3>🚩 Думає, що вміє, — а є помилки</h3></div>' + G.over.map(repCard).join('');
    if(G.weak.length) h += '<div class="sec"><h3>🔁 Що повторити</h3></div>' + G.weak.map(repCard).join('');
    if(G.better.length) h += '<div class="sec"><h3>💪 Вміє краще, ніж думає</h3><p class="muted" style="margin:2px 0 0">Похваліть! Тут бракує впевненості, а не знань. (Якщо дитина обрала «ще ні», а відповіла правильно, — можливо, вгадала: дайте ще 2–3 схожі завдання.)</p></div>'
      + '<div class="card"><ul style="margin:0;padding-left:20px">' + G.better.map(function(g){ return '<li>' + esc(g.t.name) + ' — ' + g.x.ok + '/' + g.x.n + ' (самооцінка: ' + RATE[g.s].t.toLowerCase() + ')</li>'; }).join('') + '</ul></div>';
    if(G.ok.length) h += '<div class="sec"><h3>✅ Вміє</h3></div><div class="card"><ul style="margin:0;padding-left:20px">' + G.ok.map(function(g){ return '<li>' + esc(g.t.name) + '</li>'; }).join('') + '</ul></div>';
    h += '<div class="card"><h3 style="font-size:17px;margin-bottom:6px">Усі теми: самооцінка ↔ перевірка</h3><table class="tbl"><tr><th>Тема</th><th>Думка</th><th>Вийшло</th></tr>'
      + TOPICS.map(function(t){ var x = res[t.id] || { ok:0, n:2 }, s = self[t.id] || 'unsure', v = verdict(s, x.ok, x.n);
          return '<tr><td>' + esc(t.name) + '</td><td>' + RATE[s].e + '</td><td><span class="pill ' + v.p + '">' + x.ok + '/' + x.n + '</span></td></tr>'; }).join('')
      + '</table></div>';
    if(L.errs && L.errs.length){
      h += '<details class="card"><summary>🔍 Помилки (' + L.errs.length + ') — що саме відповіла дитина</summary>'
        + L.errs.map(function(e){ return '<div class="err"><span class="muted">' + esc(topicOf(e.topic).name) + '</span><br>' + e.q + '<br>Відповідь: <b>' + (e.given == null ? '<i>«не знаю»</i>' : e.given) + '</b> · правильно: <b>' + e.ans + '</b></div>'; }).join('')
        + '</details>';
    }
    h += '<div class="card muted" style="font-size:14px">Через 1–2 тижні повторення пройдіть Випробування ще раз — завдання щоразу нові, і звіт покаже, що змінилося.</div>';
    var card = window.SKK5 ? SKK5.childCard(buildRep(L)) : '';
    $('dgRep').innerHTML = '<div class="stars">' + '⭐⭐⭐'.slice(0, nStars * 2) + '<span style="opacity:.25">' + '⭐⭐⭐'.slice(0, (3 - nStars) * 2) + '</span></div>'
      + card + '<details class="card"><summary>📋 Повний звіт (для батьків)</summary><div style="display:flex;flex-direction:column;gap:12px;margin-top:10px">' + h + '</div></details>';
    $('dgFixBtn').classList.toggle('hide', !(G.over.length + G.weak.length));
  }

  /* ── робота над помилками: теми, де не 2/2, нові числа, з підказкою ── */
  var FIX = [];
  function startFix(){
    var L = DB.last; if(!L) return;
    FIX = TOPICS.filter(function(t){ var x = L.res[t.id]; return x && x.ok < x.n; });
    if(!FIX.length) return;
    MODE = 'fix'; build(FIX); $('dgTestH').textContent = '🛠 Робота над помилками'; show('dgTest'); paintQ();
  }
  function finishFix(){
    var ok = QS.filter(function(q){ return q.ok; }).length, n = QS.length, p = ok / n;
    $('dgFixStars').textContent = p >= .9 ? '⭐⭐⭐' : p >= .6 ? '⭐⭐' : '⭐';
    $('dgFixH').textContent = ok + ' з ' + n + (p >= .9 ? ' — супер!' : p >= .6 ? ' — вже краще!' : ' — потренуймося ще!');
    $('dgFixP').textContent = 'Теми: ' + FIX.map(function(t){ return t.name; }).join(', ') + '.';
    show('dgFixEnd');
  }

  /* ── кнопки ── */
  root.addEventListener('click', function(e){
    var pb = e.target.closest('[data-part]'); if(pb){ choosePart(pb.dataset.part); paintStart(); return; }
    var b = e.target.closest('[data-act]'); if(!b) return;
    var a = b.dataset.act;
    if(a === 'back'){ if(window.skGoBack) skGoBack(DATA.back || 'tests.html'); else history.back(); }
    else if(a === 'start') show('dgStart');
    else if(a === 'begin'){ SELF = {}; paintSelf(); show('dgSelf'); }
    else if(a === 'last'){ if(DB.last){ paintReport(DB.last); show('dgReport'); } }
    else if(a === 'allyes'){ TOPICS.forEach(function(t){ SELF[t.id] = 'yes'; }); paintSelf(); $('dgToTest').scrollIntoView({ behavior:'smooth', block:'center' }); }
    else if(a === 'totest'){ MODE = 'test'; $('dgTestH').textContent = 'Крок 2 · Що я вмію?'; build(TOPICS); show('dgTest'); paintQ(); }
    else if(a === 'sayq'){ var q = QS[qi]; if(q) say(q.say || plain(q.q)); }
    else if(a === 'skip') answer(null);
    else if(a === 'ok') answer(typed);
    else if(a === 'next') next();
    else if(a === 'quit'){ if(MODE === 'fix' || confirm('Зупинити Випробування? Відповіді не збережуться.')){ MODE === 'fix' ? show('dgReport') : show('dgStart'); } }
    else if(a === 'print'){ root.querySelectorAll('details').forEach(function(d){ d.open = true; }); window.print(); }
    else if(a === 'retest'){ SELF = Object.assign({}, DB.self || {}); if(Object.keys(SELF).length < TOPICS.length){ paintSelf(); show('dgSelf'); } else { MODE = 'test'; $('dgTestH').textContent = 'Крок 2 · Що я вмію?'; build(TOPICS); show('dgTest'); paintQ(); } }
    else if(a === 'fix') startFix();
  });

  paintStart();
}

window.SKDIAG = { mount:mount, r:r, pick:pick, shuffle:shuffle, esc:esc, num:num, cho:cho, row:row, say:say, pl:pl,
  draw:{ svg:svg, shape:shapeSvg, line:lineSvg, ruler:rulerSvg, clock:clockSvg, angle:angleSvg, parts:partsSvg, bars:barsSvg }, VERSION:2 };
})();
