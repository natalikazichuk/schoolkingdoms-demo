/* ============================================================
   sk-readtext.js — тексти й вірші для тренажера «Читаю вголос»
   (klas-1/chytannia-vgolos.html) і їхній попередній перегляд в адмінці
   (admin-chytannia.html). Глобал: SKREAD.

   Запис тексту (колекція readTexts, або вбудований BUILTIN):
     { id, title, author, kind:'poem'|'text', grade, text, pics:[…] }
   text — звичайний текст:
     • вірш  — рядок вірша = рядок; строфи розділяє порожній рядок;
     • текст — абзаци розділяє порожній рядок; абзац ділимо на речення
       й складаємо сторінки до PAGE_WORDS слів.
   pics — картинка до кожного рядка (вірш) або речення (текст) підряд:
     шлях у репо (img/…) чи URL; порожньо — без картинки.

   SKREAD.parse(запис) → { id, title, author, kind, stanzas:[[рядок…]…], pics, questions, exam, grade }

   01.12: єдина база — колекція books (адмінка admin-books.html, «Читанка»):
     kind:'book' — книга для бібліотеки (сторінки з питаннями, як було);
     kind:'text' | 'poem' — текст / вірш для «Читаю вголос», Випробувань і вивчення:
       { title, author, grade, text, pics:[…], questions:[{q, options, correct}], exam:''|'s1'|'s2', active }
   SKREAD.fromBook(doc) → запис для parse (або null, якщо це книга).
   SKREAD.EXAM — вбудовані тексти Випробувань з читання (якщо в базі для класу й семестру немає своїх).
   SKREAD.NORM[клас][семестр] = [нижня, верхня] межа орієнтиру «слів за хвилину» (НУШ не нормує — лише підказка).
   ============================================================ */
(function(){
  'use strict';

  var PAGE_WORDS = 30;   // текст: приблизно стільки слів на одну сторінку

  var BUILTIN = [{
    id: 'mova',
    title: 'Мова наша, мова',
    author: '',
    kind: 'poem',
    grade: 0,
    text: [
      'Мова наша, мова —', 'мова кольорова.', 'В ній гроза травнева', 'й тиша вечорова.', '',
      'Мова наша, мова...', 'Літ минувших повість,', 'вічна наша мудрість,', 'сива наша совість.', '',
      'Я без тебе, мово,', 'без зерна полова,', 'соняшник без сонця,', 'без птахів діброва.'
    ].join('\n'),
    pics: ['01','02','03','04','05','06','07','12','08','09','10','11']
      .map(function(n){ return 'img/chytannia/mova-' + n + '.webp'; })
  }, {
    id: 'harbuz',
    title: 'Гарбузова родина',
    author: 'Українська народна пісенька',
    kind: 'poem',
    grade: 0,
    text: [
      'Ходить гарбуз по городу,', 'Питається свого роду:', '— Ой, чи живі, чи здорові', 'Всі родичі гарбузові?', '',
      'Обізвалась жовта диня,', 'Гарбузова господиня:', '— Іще живі, ще здорові', 'Всі родичі гарбузові!', '',
      'Обізвались огірочки,', 'Гарбузові сини й дочки:', '— Іще живі, ще здорові', 'Всі родичі гарбузові!', '',
      'Обізвалася квасоля,', 'А за нею й бараболя:', '— Іще живі, ще здорові', 'Всі родичі гарбузові!', '',
      'Обізвались буряки,', 'Гарбузові свояки:', '— Іще живі, ще здорові', 'Всі родичі гарбузові!', '',
      'Обізвався старий біб:', '— Я іздержав увесь рід!', 'Іще живі, ще здорові', 'Всі родичі гарбузові!', '',
      'Ой ти, гарбуз, ти перістий,', 'Із чим тебе будем їсти?', '— Миску пшона, трошки сала,', 'От до мене вся приправа!'
    ].join('\n'),
    /* одна картинка на строфу (4 рядки): harbuz-<номер строфи>.webp */
    pics: ['01','02','03','04','05','06','07'].reduce(function(a, n){
      var src = 'img/chytannia/harbuz-' + n + '.webp';
      return a.concat([src, src, src, src]);
    }, [])
  }, {
    id: 'veresen',
    title: 'Вересень',
    author: 'Микола Сингаївський',
    kind: 'poem',
    grade: 0,
    text: [
      'Звозить Вересень в комори', 'кавуни і помідори,', 'спілих яблук, груш і слив', 'цілі гори натрусив.', '',
      'І вантажить гарбузи', 'на машини і вози...', 'Йде до гаю, де гриби', 'виростають щодоби.', '',
      'На чолі іскриться піт —', 'сто турбот і сто робіт.'
    ].join('\n'),
    /* одна картинка на строфу: комора з фруктами · гриби й машина · піт на чолі */
    pics: [
      'img/chytannia/veresen-01.webp', 'img/chytannia/veresen-01.webp', 'img/chytannia/veresen-01.webp', 'img/chytannia/veresen-01.webp',
      'img/chytannia/veresen-02.webp', 'img/chytannia/veresen-02.webp', 'img/chytannia/veresen-02.webp', 'img/chytannia/veresen-02.webp',
      'img/chytannia/veresen-03.webp', 'img/chytannia/veresen-03.webp'
    ]
  }];

  /* ── Випробування з читання: вбудовані тексти (свої, не з підручників) ──
     По 2 тексти на семестр; беремо випадковий. Адмін може додати свої (kind:'text', exam:'s1'|'s2'). */
  var Q = function(q, ok, a, b){ return { q: q, options: [ok, a, b], correct: 0 }; };
  var EXAM = [
    { id: 'ex1-s1-a', grade: 1, exam: 's1', kind: 'text', title: 'Киця Мурка', author: '',
      text: 'У Марти є киця Мурка. Мурка руда і пухнаста. Вранці Мурка п’є молоко. Потім киця грає з клубком. Увечері Мурка спить на дивані. Марта дуже любить свою кицю.',
      questions: [Q('Як звали кицю?', 'Мурка', 'Пушок', 'Зірка'), Q('Якого кольору Мурка?', 'руда', 'сіра', 'біла'),
        Q('Що п’є Мурка вранці?', 'молоко', 'воду', 'сік'), Q('Де спить Мурка увечері?', 'на дивані', 'на печі', 'у кошику')] },
    { id: 'ex1-s1-b', grade: 1, exam: 's1', kind: 'text', title: 'Сніговик', author: '',
      text: 'Настала зима. Випав білий сніг. Тарас і Ліна вийшли на подвір’я. Діти зліпили сніговика. Замість носа — морква. Замість очей — два вуглики. На голові у сніговика старе відро. Гарний вийшов сніговик!',
      questions: [Q('Яка пора року настала?', 'зима', 'осінь', 'весна'), Q('Хто зліпив сніговика?', 'Тарас і Ліна', 'мама і тато', 'бабуся'),
        Q('Що було замість носа?', 'морква', 'огірок', 'гілочка'), Q('Що було на голові у сніговика?', 'відро', 'шапка', 'шарф')] },
    { id: 'ex1-s2-a', grade: 1, exam: 's2', kind: 'text', title: 'Шпаківня', author: '',
      text: 'Прийшла весна. Тато з Остапом зробили шпаківню. Вони почепили її на старій груші біля хати. Через кілька днів прилетіли шпаки. Птахи носили в шпаківню сухі травинки й пір’їнки. Скоро там з’явилися пташенята. Остап щоранку слухав, як вони пищать. «Наш дім став і їхнім домом», — усміхнувся тато.',
      questions: [Q('Хто зробив шпаківню?', 'тато з Остапом', 'дідусь', 'сусід'), Q('Де почепили шпаківню?', 'на груші біля хати', 'на березі біля річки', 'на паркані'),
        Q('Що птахи носили в шпаківню?', 'травинки й пір’їнки', 'гілки й листя', 'зерно'), Q('Що Остап робив щоранку?', 'слухав пташенят', 'годував кота', 'малював шпаків'),
        Q('Про що цей текст?', 'як шпаки оселилися в шпаківні', 'як сад зацвів', 'як випав сніг')] },
    { id: 'ex1-s2-b', grade: 1, exam: 's2', kind: 'text', title: 'Їжачок і яблуко', author: '',
      text: 'Восени в саду падали яблука. Маленький їжачок знайшов червоне яблуко. Він хотів понести його додому, але яблуко було важке. Тоді їжачок покотив яблуко лапками. Дорогою він зустрів зайчика. Зайчик допоміг котити яблуко до нори. Удома їжачок поділився яблуком з другом. Удвох їм було смачніше й веселіше.',
      questions: [Q('Коли це сталося?', 'восени', 'взимку', 'влітку'), Q('Яке яблуко знайшов їжачок?', 'червоне', 'зелене', 'жовте'),
        Q('Хто допоміг їжачкові?', 'зайчик', 'білочка', 'лисичка'), Q('Що зробив їжачок удома?', 'поділився яблуком з другом', 'сховав яблуко', 'з’їв яблуко сам'),
        Q('Чого вчить цей текст?', 'дружби й допомоги', 'хитрощів', 'поспіху')] }
  ];
  /* орієнтир «слів за хвилину» вголос: [нижня, верхня] — підказка для батьків, не оцінка */
  var NORM = { 1: { s1: [12, 20], s2: [25, 35] }, 2: { s1: [35, 45], s2: [45, 55] }, 3: { s1: [55, 65], s2: [65, 75] }, 4: { s1: [75, 85], s2: [85, 95] } };

  function blocks(raw){
    return String(raw || '').replace(/\r/g, '').split(/\n[ \t]*\n/)
      .map(function(b){ return b.trim(); }).filter(Boolean);
  }
  function lines(b){
    return b.split('\n').map(function(s){ return s.trim(); }).filter(Boolean);
  }
  /* Речення разом із розділовими знаками й закривними лапками. */
  function sentences(b){
    var t = b.replace(/\s+/g, ' ').trim();
    var m = t.match(/[^.!?…]+(?:[.!?…]+["»”)]*|$)/g) || [t];
    return m.map(function(s){ return s.trim(); }).filter(Boolean);
  }
  function wordCount(s){ return s.split(/\s+/).filter(Boolean).length; }

  function parse(e){
    e = e || {};
    var kind = e.kind === 'text' ? 'text' : 'poem';
    var stanzas = [];
    blocks(e.text).forEach(function(b){
      if(kind === 'poem'){
        var l = lines(b);
        if(l.length) stanzas.push(l);
        return;
      }
      var page = [], n = 0;
      sentences(b).forEach(function(s){
        var w = wordCount(s);
        if(page.length && n + w > PAGE_WORDS){ stanzas.push(page); page = []; n = 0; }
        page.push(s); n += w;
      });
      if(page.length) stanzas.push(page);
    });
    return {
      id: e.id || '',
      title: String(e.title || '').trim() || 'Без назви',
      author: String(e.author || '').trim(),
      kind: kind,
      stanzas: stanzas,
      pics: (Array.isArray(e.pics) ? e.pics : []).map(function(p){ return String(p || '').trim(); }),
      questions: cleanQs(e.questions),
      exam: e.exam === 's1' || e.exam === 's2' ? e.exam : '',
      grade: Number(e.grade) || 0
    };
  }
  /* питання у форматі тестів: {q, options:[…], correct} — лише повні */
  function cleanQs(qs){
    return (Array.isArray(qs) ? qs : []).map(function(q){
      q = q || {};
      var opts = (Array.isArray(q.options) ? q.options : []).map(function(o){ return String(o == null ? '' : o).trim(); }).filter(Boolean);
      var c = parseInt(q.correct, 10); if(!(c >= 0 && c < opts.length)) c = 0;
      return { q: String(q.q || '').trim(), options: opts, correct: c };
    }).filter(function(q){ return q.q && q.options.length >= 2; });
  }
  /* документ колекції books → запис тексту / вірша (книги — null) */
  function fromBook(b){
    if(!b || (b.kind !== 'text' && b.kind !== 'poem')) return null;
    var p0 = (Array.isArray(b.pages) && b.pages[0]) || {};
    return { id: 'b:' + b.id, title: b.title, author: b.author || '', kind: b.kind, grade: Number(b.grade) || 0,
      text: b.text || p0.text || '', pics: Array.isArray(b.pics) ? b.pics : [], questions: b.questions || p0.questions || [],
      exam: b.exam || '', active: b.active !== false };
  }

  /* Шлях до картинки зі сторінки в підтеці: base = '../' для klas-1/. */
  function picUrl(p, base){
    p = String(p || '').trim();
    if(!p) return '';
    if(/^(https?:|data:|\/)/i.test(p)) return p;
    return (base || '') + p;
  }

  function lineCount(t){
    return (t.stanzas || []).reduce(function(n, st){ return n + st.length; }, 0);
  }
  function words(t){
    return (t.stanzas || []).reduce(function(n, st){
      return n + st.reduce(function(m, l){ return m + wordCount(l); }, 0);
    }, 0);
  }

  window.SKREAD = { BUILTIN: BUILTIN, EXAM: EXAM, NORM: NORM, parse: parse, fromBook: fromBook, cleanQs: cleanQs, picUrl: picUrl, lineCount: lineCount, words: words };
})();
