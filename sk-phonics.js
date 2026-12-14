/* ============================================================
   sk-phonics.js — спільні дані для англійського читання по звуках (phonics).
   Підключають (звичайним <script>, до коду сторінки):
     • doshkilya/chytaemo-po-zvukakh.html   — «Читаємо по звуках» (картки)
     • doshkilya/vyprobuvannya-zvuky.html   — «Випробування: звуки» (5 міні-ігор)
   Змінюєш слова / етапи — інкремент ?v=N в ОБОХ сторінках.

   window.SKPH = { SOUNDS, STAGES, WORDS, segment, cards, picSrc, sndUrl, wordUrl, isVowel }

   МАЛЮНКИ:  img/phonics/<word>.webp   (прозорий фон, contain)
             поки файлу нема — емодзі-чернетка (поле e).
   ОЗВУЧКА:  говорить голос телефона (синтез en-GB) — той самий, яким
             звучать слова. Якщо поруч покласти файл, він має перевагу:
             audio/phonics/words/phon_<word>.mp3       — слово
             audio/phonics/sounds/phon_s_<grapheme>.mp3 — окремий звук (s, a, sh, ch…)
             (поруч: letters/phon_n_<літера>.mp3 — назви літер,
              male/phon_s_<grapheme>_m.mp3 — звуки чоловічим голосом; поки не вживаються)

   Поле say — це те, що віддаємо синтезатору. Він не вміє вимовляти голу
   фонему: рядок, якого немає в його словнику, він читає ПО БУКВАХ —
   «sss» виходило «ес-ес-ес», «ih» — «ай-ейч», «th» — «ті-ейч».
   Тому кожен say має бути схожий на слово: приголосні з коротким [ə]
   («suh», «tuh»), голосні — вигуками («ahh», «ehh»). Голосні синтез
   усе одно вимовляє приблизно — тут допоможе лише живий запис у mp3.
   (Пробували генерувати звуки машинним синтезом у файли — звучало
   механічно поряд із живим голосом, тож повернулись до голосу телефона.)
   ============================================================ */
(function(){
  'use strict';

  /* say — що віддаємо синтезатору, ua — підказка українською,
     w/e — слово-приклад, що починається з цього звуку. */
  const SOUNDS={
    s:{say:'suh',  ua:'[с]',        w:'sun',     e:'☀️'},
    a:{say:'ahh',   ua:'[е] широке', w:'apple',   e:'🍎'},
    t:{say:'tuh',  ua:'[т]',        w:'tiger',   e:'🐯'},
    p:{say:'puh',  ua:'[п]',        w:'pig',     e:'🐷'},
    i:{say:'ihh',   ua:'[і] коротке',w:'insect',  e:'🐞'},
    n:{say:'nuh',  ua:'[н]',        w:'nest',    e:'🪺'},
    c:{say:'kuh',  ua:'[к]',        w:'cat',     e:'🐱'},
    k:{say:'kuh',  ua:'[к]',        w:'kite',    e:'🪁'},
    e:{say:'ehh',   ua:'[е]',        w:'egg',     e:'🥚'},
    h:{say:'huh',  ua:'[х] легке',  w:'hat',     e:'🎩'},
    r:{say:'ruh',  ua:'[р] мʼяке',  w:'rabbit',  e:'🐰'},
    m:{say:'muh',  ua:'[м]',        w:'moon',    e:'🌙'},
    d:{say:'duh',  ua:'[д]',        w:'dog',     e:'🐶'},
    g:{say:'guh',  ua:'[ґ]',        w:'goat',    e:'🐐'},
    o:{say:'ohh',    ua:'[о]',        w:'octopus', e:'🐙'},
    u:{say:'uhh',   ua:'[а]',        w:'umbrella',e:'☂️'},
    l:{say:'luh',  ua:'[л]',        w:'lion',    e:'🦁'},
    f:{say:'fuh',  ua:'[ф]',        w:'fish',    e:'🐟'},
    b:{say:'buh',  ua:'[б]',        w:'bus',     e:'🚌'},
    w:{say:'wuh',  ua:'[в] губами', w:'win',     e:'🏆'},   // web/yo-yo/jam не мали запису — синтез на телефоні мовчав
    x:{say:'ex',   ua:'[кс]',       w:'box',     e:'📦'},
    y:{say:'yuh',  ua:'[й]',        w:'yes',     e:'👍'},
    j:{say:'juh',  ua:'[дж]',       w:'jump',    e:'🤸'},
    sh:{say:'shuh', ua:'[ш]',        w:'ship',    e:'🚢'},
    ch:{say:'chuh',ua:'[ч]',        w:'chip',    e:'🍟'},
    th:{say:'thuh',  ua:'язик між зубами', w:'thumb', e:'👍'},
    ck:{say:'kuh', ua:'[к]',        w:'duck',    e:'🦆'}
  };

  /* ТИМЧАСОВО, поки немає згенерованих audio/phon_s_<g>.mp3: звук-картки
     озвучуються назвою літери, як у Learn ABC («A», «B», диграфи — по буквах
     «S H»). Фонетичні say вище лишаються — повернути їх: поставити false.
     Файли phon_s_*.mp3, щойно з'являться, і так мають перевагу над синтезом. */
  const SAY_LETTER_NAMES=true;
  if(SAY_LETTER_NAMES){
    Object.keys(SOUNDS).forEach(function(g){ SOUNDS[g].say=g.toUpperCase().split('').join(' '); });
  }

  /* 11.11: з етапів прибрано слова без однозначної картинки для дошкільнят (sat, sit, pit, pat, tip, fog, fun, big,
     mat, pet, yes, hit, fit, top, pup, plan, best, shut, chat, chin, much, rich, thin, this, that, moth, neck, back,
     bedroom, bathtub). Записи в WORDS лишаються — повернути слово = додати його в words етапу.
     Порядок навчання: спершу 3 групи звуків для дошкільнят (кожна з готовими
     словами), далі решта CVC, злиття приголосних, диграфи, довгі слова. */
  const STAGES=[
    {id:1, title:'Перші звуки',          tag:'s a t p i n',
     sounds:['s','a','t','p','i','n'], words:['pin','tap','pan','nap']},
    {id:2, title:'Нові звуки',           tag:'c k e h r m d',
     sounds:['c','k','e','h','r','m','d'], words:['cat','cap','can','bed','red','hen','mad','dad']},
    {id:3, title:'Ще звуки',             tag:'g o u l f b',
     sounds:['g','o','u','l','f','b'], words:['dog','log','bug','sun','run','bag']},
    {id:4, title:'Слова з трьох звуків', tag:'hat · pen · pig · box · cup',
     sounds:['w','x','y'], words:['bat','hat','rat','map','pen','ten','net','leg','egg',
       'pig','dig','win','lip','bin','six','fox','box','hot','pot','mop','bus','cup','hut','nut']},
    {id:5, title:'Зливаємо звуки',       tag:'frog · drum · lamp',
     sounds:['j'], words:['frog','flag','clap','crab','stop','swim','drum','milk','hand','sand','lamp','jump','jug','desk','tent']},
    {id:6, title:'Дві букви — один звук', tag:'sh · ch · th · ck',
     sounds:['sh','ch','th','ck'], words:['ship','shop','fish','dish','chip','chop','chick','bath','duck','sock','rock']},
    {id:7, title:'Довгі слова',          tag:'rab-bit · kit-ten',
     sounds:[], words:['rabbit','carrot','picnic','sunset','football','chicken','kitten','dentist','hippo','robot','jacket','sandwich']}
  ];

  /* tr — переклад, e — емодзі-чернетка ('' = немає однозначного малюнка:
     таке слово не потрапляє в ігри з картинками, доки не буде img/phonics/<w>.webp). */
  const WORDS={
    sat:{tr:'сів',e:''}, sit:{tr:'сидіти',e:'🪑'}, pin:{tr:'шпилька',e:'📌'}, pit:{tr:'яма',e:'🕳️'},
    pat:{tr:'погладити',e:'🤚'}, tap:{tr:'кран',e:'🚰'}, tip:{tr:'кінчик',e:''}, pan:{tr:'сковорідка',e:'🍳'},
    nap:{tr:'дрімати',e:'😴'},
    cat:{tr:'кіт',e:'🐱'}, cap:{tr:'кепка',e:'🧢'}, can:{tr:'бляшанка',e:'🥫'}, bed:{tr:'ліжко',e:'🛏️'},
    red:{tr:'червоний',e:'🔴'}, hen:{tr:'курка',e:'🐔'}, mad:{tr:'сердитий',e:'😠'}, dad:{tr:'тато',e:'👨'},
    dog:{tr:'собака',e:'🐶'}, log:{tr:'колода',e:'🪵'}, fog:{tr:'туман',e:'🌫️'}, bug:{tr:'жучок',e:'🐛'},
    sun:{tr:'сонце',e:'☀️'}, run:{tr:'бігти',e:'🏃'}, fun:{tr:'весело',e:'🎉'}, big:{tr:'великий',e:'🐘'},
    bag:{tr:'сумка',e:'👜'},
    bat:{tr:'кажан',e:'🦇'}, mat:{tr:'килимок',e:''}, hat:{tr:'капелюх',e:'🎩'}, rat:{tr:'щур',e:'🐀'},
    map:{tr:'мапа',e:'🗺️'}, pen:{tr:'ручка',e:'🖊️'}, ten:{tr:'десять',e:'🔟'}, pet:{tr:'улюбленець',e:'🐾'},
    net:{tr:'сітка',e:'🥅'}, leg:{tr:'нога',e:'🦵'}, yes:{tr:'так',e:'✅'}, hit:{tr:'вдарити',e:'👊'},
    fit:{tr:'сильний',e:'💪'}, pig:{tr:'свинка',e:'🐷'}, dig:{tr:'копати',e:'⛏️'}, win:{tr:'перемогти',e:'🏆'},
    lip:{tr:'губа',e:'👄'}, fox:{tr:'лисиця',e:'🦊'}, box:{tr:'коробка',e:'📦'}, hot:{tr:'гарячий',e:'🔥'},
    pot:{tr:'каструля',e:'🍲'}, top:{tr:'верх',e:'🔝'}, mop:{tr:'швабра',e:'🧹'}, bus:{tr:'автобус',e:'🚌'},
    cup:{tr:'чашка',e:'☕'}, pup:{tr:'цуценя',e:''}, hut:{tr:'хатинка',e:'🛖'}, nut:{tr:'горіх',e:'🥜'},
    frog:{tr:'жаба',e:'🐸'}, flag:{tr:'прапор',e:'🚩'}, clap:{tr:'плескати',e:'👏'}, plan:{tr:'план',e:'📝'},
    crab:{tr:'краб',e:'🦀'}, stop:{tr:'стоп',e:'🛑'}, swim:{tr:'плавати',e:'🏊'}, drum:{tr:'барабан',e:'🥁'},
    milk:{tr:'молоко',e:'🥛'}, hand:{tr:'рука',e:'✋'}, sand:{tr:'пісок',e:'🏖️'}, lamp:{tr:'лампа',e:'💡'},
    jump:{tr:'стрибати',e:'🤸'}, tent:{tr:'намет',e:'⛺'}, best:{tr:'найкращий',e:'🥇'},
    ship:{tr:'корабель',e:'🚢'}, shop:{tr:'крамниця',e:'🏪'}, fish:{tr:'риба',e:'🐟'}, dish:{tr:'тарілка',e:'🍽️'},
    shut:{tr:'зачинити',e:'🚪'}, chat:{tr:'балакати',e:'💬'}, chip:{tr:'картопля фрі',e:'🍟'}, chin:{tr:'підборіддя',e:''},
    chop:{tr:'рубати',e:'🪓'}, much:{tr:'багато',e:''}, rich:{tr:'багатий',e:'💰'}, thin:{tr:'тонкий',e:''},
    this:{tr:'цей',e:'👉'}, that:{tr:'той',e:''}, bath:{tr:'ванна',e:'🛁'}, moth:{tr:'метелик-міль',e:''},
    duck:{tr:'качка',e:'🦆'}, sock:{tr:'шкарпетка',e:'🧦'}, neck:{tr:'шия',e:''}, back:{tr:'спина',e:''},
    rock:{tr:'камінь',e:'🪨'},
    /* 12.11: зі словника English (адмінка «Словник») */
    egg:{tr:'яйце',e:'🥚'}, bin:{tr:'смітник',e:'🗑️'}, six:{tr:'шість',e:'6️⃣'}, jug:{tr:'глечик',e:'🫗'},
    desk:{tr:'парта',e:'🪑'}, chick:{tr:'курча',e:'🐥'},
    hippo:{tr:'бегемот',e:'🦛',syl:['hip','po']}, robot:{tr:'робот',e:'🤖',syl:['ro','bot']},
    jacket:{tr:'куртка',e:'🧥',syl:['jack','et']}, sandwich:{tr:'бутерброд',e:'🥪',syl:['sand','wich']},
    rabbit:{tr:'кролик',e:'🐰',syl:['rab','bit']}, carrot:{tr:'морква',e:'🥕',syl:['car','rot']},
    picnic:{tr:'пікнік',e:'🧺',syl:['pic','nic']}, sunset:{tr:'захід сонця',e:'🌇',syl:['sun','set']},
    bedroom:{tr:'спальня',e:'',syl:['bed','room']}, bathtub:{tr:'ванна',e:'',syl:['bath','tub']},
    football:{tr:'футбол',e:'⚽',syl:['foot','ball']}, chicken:{tr:'курча',e:'🐤',syl:['chick','en']},
    kitten:{tr:'кошеня',e:'🐈',syl:['kit','ten']}, dentist:{tr:'стоматолог',e:'🦷',syl:['den','tist']}
  };

  /* Транскрипція під плиткою — англійська (IPA), коротко. */
  const TS={s:'s',a:'æ',t:'t',p:'p',i:'ɪ',n:'n',c:'k',k:'k',e:'e',h:'h',r:'r',m:'m',d:'d',g:'g',o:'ɒ',u:'ʌ',l:'l',
    f:'f',b:'b',w:'w',x:'ks',y:'j',j:'dʒ',sh:'ʃ',ch:'tʃ',th:'θ',ck:'k'};
  /* довгі слова — транскрипція кожного складу */
  const SYL_TS={rabbit:['ræb','bɪt'], carrot:['kær','rət'], picnic:['pɪk','nɪk'], sunset:['sʌn','set'],
    football:['fʊt','bɔːl'], chicken:['tʃɪk','ɪn'], kitten:['kɪt','tən'], dentist:['den','tɪst'],
    hippo:['hɪp','pəʊ'], robot:['rəʊ','bɒt'], jacket:['dʒæk','ɪt'], sandwich:['sænd','wɪtʃ']};
  /* [d] [r] [ʌ] [m] — по одній на плитку; подвоєна літера (egg) читається один раз — під другою порожньо */
  const WORD_TS={bath:['b','ɑː','θ']};   // слова, де буква звучить не так, як зазвичай
  function transcribe(word){
    const segs=segment(word);
    if(WORD_TS[word]) return WORD_TS[word].map(function(x){ return '['+x+']'; });
    if(segs[0] && segs[0].syl) return segs.map(function(s,i){ return (SYL_TS[word]||[])[i] ? '['+SYL_TS[word][i]+']' : ''; });
    return segs.map(function(s,i){ return (i && segs[i-1].g===s.g) ? '' : (TS[s.g] ? '['+TS[s.g]+']' : ''); });
  }
  function soundTs(g){ return TS[g] ? '['+TS[g]+']' : ''; }

  const DIGRAPHS=['sh','ch','th','ck'];
  const VOW='aeiou';
  function isVowel(g){ return !!g && VOW.indexOf(g.charAt(0))>=0; }

  /* Розбити слово на звуки-графеми: 'duck' → d u ck, 'ship' → sh i p.
     Довгі слова (syl) розбиваються на склади. */
  function segment(word){
    const info=WORDS[word];
    if(info && info.syl) return info.syl.map(function(s){ return {g:s, syl:true}; });
    const out=[]; const w=String(word).toLowerCase();
    for(let i=0;i<w.length;){
      const two=w.slice(i,i+2);
      if(DIGRAPHS.indexOf(two)>=0){ out.push({g:two}); i+=2; continue; }
      out.push({g:w.charAt(i)}); i++;
    }
    return out;
  }

  /* Плаский список карток для тренажера: звук-картки етапу, потім його слова. */
  function cards(){
    const list=[];
    STAGES.forEach(function(st){
      st.sounds.forEach(function(g){ list.push({type:'s', id:'s-'+g, g:g, stage:st.id}); });
      st.words.forEach(function(w){ list.push({type:'w', id:'w-'+w, w:w, stage:st.id}); });
    });
    return list;
  }

  /* файли: base — префікс кореня ('../' з doshkilya/) */
  /* Справжні картинки зі словника English (img/en/EN-<слово>.webp) — для слів, що там є;
     решта — img/phonics/<слово>.webp (поки нема — емодзі). Новий малюнок у словнику → додати слово сюди. */
  const EN_PIC=('cat cap red dog sun run hat map pen ten pig fox box hot pot frog milk lamp jump shop fish duck '+
    'rabbit carrot chicken apple tiger kite egg goat lion chick bin six jug desk hippo robot jacket sandwich').split(' ');
  /* слово → інша картинка словника (bag — рюкзак, hand/leg/sock — у словнику множина) */
  const EN_ALIAS={bag:'schoolbag', hand:'hands', leg:'legs', sock:'socks'};
  function picSrc(base,word){
    if(EN_ALIAS[word]) return base+'img/en/EN-'+EN_ALIAS[word]+'.webp';
    return EN_PIC.indexOf(word)>=0 ? base+'img/en/EN-'+word+'.webp' : base+'img/phonics/'+word+'.webp';
  }
  function wordUrl(base,word){ return base+'audio/phonics/words/phon_'+word+'.mp3'; }
  function sndUrl(base,g){ return base+'audio/phonics/sounds/phon_s_'+g+'.mp3'; }
  /* назва літери живим голосом — ті самі файли, що в «Вчимо ABC» (гра «Яка літера?») */
  function letterUrl(base,ch){ return base+'audio/phonics/letters/phon_n_'+String(ch).toLowerCase()+'.mp3'; }

  window.SKPH={SOUNDS:SOUNDS, STAGES:STAGES, WORDS:WORDS, segment:segment, cards:cards,
               picSrc:picSrc, sndUrl:sndUrl, letterUrl:letterUrl, transcribe:transcribe, soundTs:soundTs, SAY_LETTER_NAMES:SAY_LETTER_NAMES, wordUrl:wordUrl, isVowel:isVowel};
})();
