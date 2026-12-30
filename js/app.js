(function () {
  'use strict';
  var C = BeitCore, main = document.getElementById('main'), draftPhotos = [], cur = 0, cache = {};
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem('bt-' + k) || ''; if (v === null) localStorage.removeItem('bt-' + k); else localStorage.setItem('bt-' + k, v); } catch (e) { return ''; } }
  function secret(k, v) { try { if (v === undefined) return sessionStorage.getItem('bt-' + k) || ''; if (v === null) sessionStorage.removeItem('bt-' + k); else sessionStorage.setItem('bt-' + k, v); } catch (e) { return ''; } }
  var L = 'ar-EG-u-nu-latn';
  function day(t) { return new Date(t).toLocaleDateString(L, { day: 'numeric', month: 'long', year: 'numeric' }); }
  function time(t) { var d = new Date(t); return isNaN(d) ? esc(t) : d.toLocaleString(L, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }); }
  function egp(n) { return Number(n).toLocaleString('en-US') + ' جنيه'; }
  function svcName(r) { return r.kind === 'repair' ? C.SERVICES[r.service] : r.kind === 'plan' ? 'صيانة دورية: ' + C.SERVICES[r.service] : C.KINDS.inspect; }
  function opts(map, sel) { return Object.keys(map).map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + map[k] + '</option>'; }).join(''); }
  function star(n) { return '<span class="stars" role="img" aria-label="' + n + ' من 5"><i style="inline-size:' + n * 20 + '%"></i></span>'; }
  function field(label, html, hint) { return '<label class="field"><span>' + label + '</span>' + html + (hint ? '<small>' + hint + '</small>' : '') + '</label>'; }
  function inp(n, a) { return '<input name="' + n + '" ' + (a || '') + '>'; }
  var CONSENT = '<label class="check"><input type="checkbox" name="consent" required> موافق إن بياناتي تتستخدم للرد على الطلب ده. <a href="#/privacy">إزاي بنستخدمها</a></label><input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">';
  var ERR = '<p class="err" role="alert"></p>';
  function head(t, p) { return '<header class="page-head"><h1>' + t + '</h1>' + (p ? '<p>' + p + '</p>' : '') + '</header>'; }

  /* Signature: a spirit level. The bubble reaches the middle when the job is right. */
  function level(status, claim) {
    var x = claim ? 22 : { 'new': -40, quoted: -30, approved: -20, scheduled: -12, working: -6, done: 0, cancelled: 42 }[status];
    return '<div class="level' + (status === 'done' && !claim ? ' ok' : '') + '" aria-hidden="true"><b style="--x:' + x + '"></b></div>';
  }

  var AID = {
    leak: ['تسريب مياه', ['اقفل محبس الشقة العمومي.', 'لو المياه قريبة من فيشة أو لوحة كهرباء، ماتلمسهاش وابعد عنها.', 'حط حاجة تحت التسريب، وصوّر المكان من قريب ومن بعيد.'], 'plumbing'],
    power: ['الكهرباء فاصلة', ['شوف الجيران: لو فاصلة عندهم، المشكلة من بره الشقة.', 'افصل الأجهزة، وارفع المفتاح اللي نزل مرة واحدة بس.', 'لو نزل تاني، أو فيه شرر أو ريحة حريق، سيبه مفصول واستنى الكهربائي.'], 'electric'],
    gas: ['ريحة غاز', ['ماتشغلش ولا تطفيش أي نور أو جهاز، وماتولعش نار.', 'افتح الشبابيك، واقفل محبس الغاز لو تقدر توصله بأمان.', 'اخرج من الشقة، وكلّم طوارئ الغاز 129 من بره. دي حالة طوارئ، ماتستناش رد من الموقع.'], ''],
    ac: ['التكييف مش بيبرد', ['اتأكد إنه على وضع التبريد ودرجة أقل من حرارة الأوضة.', 'اطفيه ونضّف الفلتر. فلتر مسدود سبب شائع.', 'لو فيه تلج على المواسير، سيبه مطفي لحد ما الفني يشوفه.'], 'ac'],
    drain: ['بلاعة مسدودة', ['وقّف استخدام المياه في المكان.', 'ماتخلطش مواد تسليك أو منظفات مع بعض، ممكن تطلع غاز خطر.', 'لو حطيت أي مادة، قول للفني قبل ما يبدأ.'], 'plumbing'],
    damp: ['رطوبة في الحيطة', ['ماتدهنش فوقها قبل ما السبب يتعرف.', 'صوّرها النهارده وبعد يومين، وعلّم حدودها بقلم رصاص.', 'لاحظ: بتزيد مع استخدام الحمام ولا مع المطر؟ ده بيفرق في التشخيص.'], 'plumbing']
  };
  var CARE = { ac: ['تنضيف فلتر التكييف', 1], heater: ['كشف على السخان', 12], valves: ['تجربة محابس المياه', 6], roof: ['فحص الرطوبة والشبابيك قبل الشتا', 12], closed: ['معاينة الشقة المقفولة', 3] };

  var pages = {
    '': function () {
      return '<section class="hero"><div><h1>بيتك يتصلح، والسعر مايزيدش من غير موافقتك.</h1><p>اطلب تصليح أو معاينة لشقتك في مصر، وتابع كل خطوة بالصور من أي بلد.</p><div class="row"><a class="btn" href="#/request">اطلب خدمة</a><a class="btn ghost" href="#/home">تابع طلبك</a></div></div>' +
        '<div class="ticket" aria-label="مثال لشكل متابعة الطلب"><small>مثال لشكل الطلب</small><h3>تغيير محبس المطبخ</h3><div class="level ok demo" aria-hidden="true"><b></b></div><dl><div><dt>السعر اللي وافقت عليه</dt><dd>650 جنيه</dd></div><div><dt>اللي اتدفع</dt><dd>650 جنيه</dd></div><div><dt>الضمان</dt><dd>60 يوم</dd></div></dl></div></section>' +
        '<section><h2>إنت مين؟</h2><div class="who"><a href="#/request"><h3>ساكن في الشقة</h3><p>عندك عطل ومحتاج حد يصلحه بسعر معروف قبل ما يبدأ.</p><span>اطلب تصليح</span></a><a href="#/abroad"><h3>مسافر وشقتك في مصر</h3><p>معاينة بالصور وتقرير، وتوافق على أي شغل من مكانك.</p><span>اطمن على شقتك</span></a><a href="#/compounds"><h3>إدارة كومبوند</h3><p>بلاغات المناطق المشتركة وأداء الصيانة في شاشة واحدة.</p><span>شوف النظام</span></a></div></section>' +
        '<section class="split"><div><h2>الطلب بيمشي إزاي</h2><ol class="steps"><li><b>ابعت المشكلة</b> بوصف وصور، من غير دفع.</li><li><b>يوصلك سعر مكتوب</b> فيه الشغل المشمول والمستثنى والضمان.</li><li><b>توافق أو ترفض.</b> الشغل مايبدأش من غيرك، وأي زيادة ليها موافقة لوحدها.</li><li><b>تشوف صور بعد الشغل</b>، وتقيّم الخدمة والصنايعي.</li></ol></div><div class="aid-box"><h2>عندك عطل دلوقتي؟</h2><p>اختار المشكلة وشوف تعمل إيه لحد ما الفني يوصل.</p>' + aidButtons() + '<a class="more" href="#/care">كل الإسعافات وتذكيرات الصيانة</a></div></section>' +
        '<section><h2>آراء العملاء</h2><div id="revs" class="grid"></div></section>' +
        '<section class="band"><div><h2>صنايعي شاطر؟</h2><p>كل شغلانة تخلصها بتبني سمعتك هنا بتقييمات من عملاء حقيقيين.</p></div><a class="btn light" href="#/join">سجّل بياناتك</a></section>';
    },
    request: function (a, q) {
      var kind = C.KINDS[q.get('kind')] ? q.get('kind') : 'repair', sv = q.get('service') || '';
      return head('اطلب خدمة', 'مفيش دفع ولا التزام. هيوصلك سعر الأول وإنت تقرر.') + '<form class="card form" data-form="request"><p id="comp" class="note" hidden></p>' +
        '<fieldset class="seg"><legend>محتاج إيه؟</legend>' + Object.keys(C.KINDS).map(function (k) { return '<label><input type="radio" name="kind" value="' + k + '"' + (k === kind ? ' checked' : '') + '><span>' + C.KINDS[k] + '</span></label>'; }).join('') + '</fieldset>' +
        '<div id="svc">' + field('الخدمة', '<select name="service" required><option value="">اختار</option>' + opts(C.SERVICES, sv) + '</select>') + '</div>' +
        field('اوصف المشكلة', '<textarea name="desc" rows="4" maxlength="1200" required placeholder="مثال: محبس المطبخ بينقط من يومين"></textarea>') +
        '<div class="field"><span>صور المشكلة (اختياري، لحد 3)</span><label class="btn ghost file">ضيف صورة<input type="file" accept="image/*" multiple data-photos></label><div class="thumbs" id="thumbs"></div></div>' +
        '<div class="two">' + field('المنطقة', inp('area', 'required maxlength="60" placeholder="مثال: التجمع الخامس"')) + field('الكومبوند (لو فيه)', inp('compound', 'maxlength="80"')) + '</div>' +
        field('العمارة والشقة (اختياري)', inp('unit', 'maxlength="120"'), 'الصنايعي بيشوفها بعد ما الميعاد يتحدد بس.') +
        '<div class="two">' + field('اسمك', inp('name', 'required maxlength="60" autocomplete="name"')) + field('موبايلك', inp('phone', 'required type="tel" inputmode="tel" dir="ltr" autocomplete="tel" placeholder="+971…"'), 'بكود البلد لو إنت بره مصر.') + '</div>' +
        field('الميعاد المناسب (اختياري)', inp('when', 'maxlength="80" placeholder="مثال: الجمعة بعد العصر"')) +
        '<label class="check"><input type="checkbox" name="abroad"' + (q.get('abroad') ? ' checked' : '') + '> أنا بره مصر دلوقتي</label><label class="check"><input type="checkbox" name="urgent"> الموضوع مستعجل</label>' + CONSENT + ERR + '<button class="btn">ابعت الطلب</button></form>';
    },
    home: function (a) {
      if (a[0]) { store('home', a[0].toUpperCase()); history.replaceState(null, '', '#/home'); }
      if (!store('home')) return head('بيتي', 'كل طلبات شقتك وأسعارها وضماناتها بكود واحد.') + '<form class="card form small" data-form="homekey">' + field('كود البيت', inp('key', 'required dir="ltr" autocomplete="off"'), 'ظهرلك بعد ما بعت أول طلب.') + ERR + '<button class="btn">افتح بيتي</button></form><p>لسه مابعتش طلب؟ <a href="#/request">ابعت أول طلب</a></p>';
      return head('بيتي', 'سجل شقتك: كل شغلانة بسعرها وصورها وضمانها.') + '<div class="keybar"><span>كود البيت <b dir="ltr">' + esc(store('home')) + '</b></span><button class="link" data-do="copyhome">انسخ الرابط</button><button class="link" data-do="leavehome">اخرج من البيت ده</button></div><p class="hint">أي حد معاه الكود يقدر يشوف الطلبات ويوافق على الأسعار. شاركه مع اللي تثق فيه بس.</p><div id="list" aria-live="polite"><p class="load">بنفتح سجل البيت…</p></div>';
    },
    abroad: function () {
      return head('شقتك في مصر، وإنت مطمن من بعيد', 'حد يعاينها بالنيابة عنك، ويبعتلك تقرير تقرر منه.') +
        '<section class="split"><div><h2>المعاينة بتغطي إيه</h2><ul class="checks">' + Object.keys(C.CHECKS).map(function (k) { return '<li>' + C.CHECKS[k] + '</li>'; }).join('') + '</ul><p>كل بند بياخد حالة واضحة: سليم، أو محتاج متابعة، أو محتاج تصليح، ومعاه صور.</p><a class="btn" href="#/request?kind=inspect&abroad=1">اطلب معاينة</a></div>' +
        '<div class="card"><h3>قبل ما تطلب</h3><p><b>الدخول للشقة:</b> لازم حد من طرفك يفتح ويفضل موجود. مابنستلمش مفاتيح.</p><p><b>الدفع:</b> الموقع مابياخدش فلوس. طريقة الدفع بتتفق عليها مكتوبة مع عرض السعر.</p><p><b>التصليح بعد المعاينة:</b> طلب منفصل بسعر منفصل. المعاينة مابتلزمكش بحاجة.</p></div></section>';
    },
    care: function () {
      return head('إسعاف أولي لبيتك', 'خطوات آمنة لحد ما الفني يوصل. لو فيه خطر على حد، اخرج واطلب الطوارئ.') + '<section class="card">' + aidButtons() + '</section><section><h2>تذكيرات صيانة على تقويم موبايلك</h2><p>اختار اللي يهمك، ونزّل ملف يضيف التذكيرات للتقويم. من غير تسجيل.</p><form class="card form" data-form="care"><p class="hint">المواعيد دي بداية عامة. لو كتالوج الجهاز بيقول غير كده، امشي عليه.</p>' +
        Object.keys(CARE).map(function (k) { return '<label class="check"><input type="checkbox" name="t" value="' + k + '"> ' + CARE[k][0] + ' <small>كل ' + (CARE[k][1] === 1 ? 'شهر' : CARE[k][1] === 12 ? 'سنة' : CARE[k][1] + ' شهور') + '</small></label>'; }).join('') + ERR + '<button class="btn">نزّل التذكيرات</button></form></section>';
    },
    people: function () { return head('الصنايعية والتقييمات', 'التقييم بيتفتح بس بعد ما الطلب يخلص، فكل رأي هنا وراه شغلانة اتعملت.') + '<div id="score"></div><section><h2>الصنايعية</h2><div id="techs" class="grid"><p class="load">بنحمّل…</p></div></section><section><h2>كلام العملاء</h2><div id="revs" class="grid"></div><p class="hint">التقييم الضعيف بيفضل ظاهر، ومن حق الإدارة ترد عليه. بنخفي بس اللي فيه إساءة أو بيانات شخصية. <span id="hid"></span></p></section>'; },
    compounds: function () {
      return head('صيانة الكومبوند من شاشة واحدة', 'من غير ما تغيّر نظام الإدارة اللي عندك.') + '<section class="split"><div><ul class="feat"><li><b>بلاغات المناطق المشتركة</b> بسعر يوافق عليه المدير قبل الشغل.</li><li><b>رابط خاص للسكان</b> يبعتوا منه طلبات شققهم.</li><li><b>أرقام واضحة:</b> المفتوح، ومتوسط وقت التنفيذ، ورضا السكان، وأكتر عطل بيتكرر.</li><li><b>خصوصية السكان:</b> الإدارة بتشوف أعداد طلبات الشقق بس، من غير أسماء أو أسعار.</li></ul><a href="#/compound">عندك كود؟ افتح لوحة الكومبوند</a></div><form class="card form" data-form="joincomp"><h2>سجّل كومبوند</h2>' +
        field('اسم الكومبوند', inp('compound', 'required maxlength="80"')) + '<div class="two">' + field('المنطقة', inp('area', 'required maxlength="60"')) + field('عدد الوحدات', inp('units', 'type="number" min="0" inputmode="numeric"')) + '</div><div class="two">' + field('اسمك', inp('name', 'required maxlength="60"')) + field('موبايلك', inp('phone', 'required type="tel" dir="ltr"')) + '</div>' + field('أكتر مشكلة بتواجهكم (اختياري)', '<textarea name="note" rows="2" maxlength="400"></textarea>') + CONSENT + ERR + '<button class="btn">ابعت البيانات</button></form></section>';
    },
    join: function () {
      return head('سجّل كصنايعي', 'بنراجع كل طلب ونكلمك قبل ما ملفك يظهر.') + '<section class="split"><form class="card form" data-form="jointech">' + field('اسمك بالكامل', inp('name', 'required maxlength="60"'), 'العملاء بيشوفوا الاسم الأول بس.') + '<div class="two">' + field('موبايلك', inp('phone', 'required type="tel" dir="ltr"')) + field('صنعتك', '<select name="trade" required><option value="">اختار</option>' + opts(C.SERVICES) + '</select>') + '</div><div class="two">' + field('بتشتغل فين', inp('areas', 'required maxlength="150"')) + field('سنين الخبرة', inp('years', 'type="number" min="0" max="60" inputmode="numeric"')) + '</div>' + field('كلمتين عن شغلك (اختياري)', '<textarea name="about" rows="3" maxlength="300"></textarea>') + CONSENT + ERR + '<button class="btn">ابعت بياناتي</button></form><div><h2>اللي بنمشي عليه</h2><ul class="feat"><li>السعر يتوافق عليه قبل ما تبدأ، فمفيش فصال بعد الشغل.</li><li>لقيت حاجة زيادة؟ ابعتها بسبب، والعميل يقرر.</li><li>صورة بعد الشغل بتحميك لو حصل خلاف.</li></ul><a href="#/tech">عندك كود؟ افتح شغلك</a></div></section>';
    },
    tech: function () { return login('tech', 'شغلي', 'كود الصنايعي') || head('شغلي') + bar('tech') + '<div id="list"><p class="load">بنحمّل الشغل…</p></div>'; },
    compound: function () { return login('compound', 'لوحة الكومبوند', 'كود الكومبوند') || head('لوحة الكومبوند') + bar('compound') + '<div id="list"><p class="load">بنحمّل اللوحة…</p></div>'; },
    admin: function () { return login('admin', 'إدارة بيتك تمام', 'كود الإدارة') || head('الإدارة') + bar('admin') + '<div id="list"><p class="load">بنحمّل…</p></div>'; },
    roles: function () {
      if (!DEMO) return head('الصفحة دي للنسخة التجريبية') + '<p><a href="#/">ارجع للرئيسية</a></p>';
      return head('جرّب الأدوار', 'كل البيانات هنا تجريبية ومحفوظة على جهازك بس. وافق على سعر كعميل، وشوفه وصل للصنايعي والإدارة.') + '<div class="who">' + [['home', 'العميل', 'وافق على سعر، وشوف تقرير المعاينة، وقيّم.'], ['tech', 'الصنايعي', 'ارفع صور، واطلب سعر إضافي، واقفل الشغل.'], ['compound', 'مدير الكومبوند', 'سجّل بلاغ وتابع الأرقام.'], ['admin', 'الإدارة', 'سعّر، ووزّع، وراجع التقييمات.']].map(function (x) { return '<button data-do="role" data-role="' + x[0] + '"><h3>' + x[1] + '</h3><p>' + x[2] + '</p><span>ادخل</span></button>'; }).join('') + '</div><p><button class="link" data-do="resetdemo">ابدأ التجربة من الأول</button></p>';
    },
    privacy: function () { return head('بياناتك بتتستخدم إزاي') + '<div class="card prose"><p><b>بناخد إيه:</b> اسمك وموبايلك ومنطقتك ووصف المشكلة وصورها.</p><p><b>ليه:</b> للرد على طلبك وتنفيذه ومتابعة ضمانه. مابنبيعهاش ومابنستخدمهاش في إعلانات.</p><p><b>مين بيشوفها:</b> إدارة الموقع. الصنايعي المكلف بيشوف اسمك الأول ومنطقتك ووصف المشكلة وصورها، وبيشوف رقمك وعنوان الشقة طول ما الشغل مفتوح.</p><p><b>محفوظة فين:</b> ' + (DEMO ? 'النسخة دي تجريبية، فكل حاجة محفوظة على جهازك ومابتوصلش لحد.' : 'في ملف خاص على خدمات Google، وكود بيتك محفوظ كمان على جهازك.') + '</p><p><b>التقييم:</b> بيظهر باسمك الأول ومنطقتك.</p><p><b>عايز تمسحها؟</b> ابعت رسالة من أي طلب في صفحة "بيتي".</p></div>'; }
  };
  function aidButtons() { return '<div class="aid">' + Object.keys(AID).map(function (k) { return '<button data-do="aid" data-k="' + k + '" aria-pressed="false">' + AID[k][0] + '</button>'; }).join('') + '</div><div class="aid-out" aria-live="polite"></div>'; }
  function login(role, title, label) { return secret(role) ? '' : head(title) + '<form class="card form small" data-form="login" data-role="' + role + '">' + field(label, inp('key', 'required type="password" dir="ltr" autocomplete="off"')) + ERR + '<button class="btn">دخول</button></form>' + (DEMO ? '<p>نسخة تجريبية. <a href="#/roles">ادخل من صفحة الأدوار</a></p>' : ''); }
  function bar(role) { return '<div class="keybar"><button class="link" data-do="refresh">حدّث</button><button class="link" data-do="logout" data-role="' + role + '">خروج</button></div>'; }

  function photos(r) {
    if (!r.photos.length) return '';
    var n = { before: 'قبل', after: 'بعد', earlier: 'زيارة سابقة' };
    return '<div class="thumbs">' + r.photos.map(function (p) { return '<button data-do="photo" data-id="' + p.id + '">' + n[p.stage] + '<small>افتح الصورة</small></button>'; }).join('') + '</div>';
  }
  function report(r) {
    if (!r.report) return ''; var S = { ok: 'سليم', watch: 'محتاج متابعة', fix: 'محتاج تصليح', na: 'ماتفحصش' };
    return '<details class="report"' + (r.status === 'done' ? '' : ' open') + '><summary>تقرير المعاينة</summary><ul>' + Object.keys(C.CHECKS).map(function (k) { var i = r.report.items[k]; return '<li><span>' + C.CHECKS[k] + (i.note ? '<small>' + esc(i.note) + '</small>' : '') + '</span><b class="s-' + i.state + '">' + S[i.state] + '</b></li>'; }).join('') + '</ul>' + (r.report.note ? '<p>' + esc(r.report.note) + '</p>' : '') + '</details>';
  }
  function quotes(r, decide) {
    var n = { sent: 'مستني الرد', approved: 'اتوافق عليه', rejected: 'اترفض', draft: 'مستني مراجعة الإدارة', dropped: 'الإدارة رفضته' };
    return r.quotes.map(function (q, i) {
      return '<div class="quote q-' + q.state + '"><div><b>' + egp(q.amount) + '</b><span>' + (i ? 'سعر إضافي، ' : '') + n[q.state] + '</span></div><p>' + esc(q.what) + '</p>' + (q.excludes ? '<p><small>مش مشمول: ' + esc(q.excludes) + '</small></p>' : '') + '<p><small>' + (q.warrantyDays ? 'ضمان ' + q.warrantyDays + ' يوم' : 'من غير ضمان') + '</small></p>' +
        (q.state === 'sent' && decide && ['done', 'cancelled'].indexOf(r.status) < 0 ? '<div class="row"><button class="btn" data-do="' + decide + '" data-ok="1" data-q="' + q.id + '">موافق على ' + egp(q.amount) + '</button><button class="btn ghost" data-do="' + decide + '" data-q="' + q.id + '">مش موافق</button></div>' : '') +
        (q.state === 'draft' && decide === 'adm' ? '<div class="row"><button class="btn" data-do="adm" data-act="sendDraft" data-q="' + q.id + '">ابعته للعميل</button><button class="btn ghost" data-do="adm" data-act="dropDraft" data-q="' + q.id + '">ارفضه</button></div>' : '') + '</div>';
    }).join('');
  }
  function timeline(r) { var W = { customer: 'العميل', admin: 'بيتك تمام', tech: 'الصنايعي', compound: 'إدارة الكومبوند' }; return '<details><summary>كل اللي حصل (' + r.log.length + ')</summary><ul class="log">' + r.log.slice().reverse().map(function (l) { return '<li><b>' + W[l.who] + ':</b> ' + esc(l.text) + '<small>' + time(l.at) + '</small></li>'; }).join('') + '</ul></details>'; }
  function top(r) { var cl = r.claim && r.claim.open; return '<div class="job-top"><div><h3>' + svcName(r) + '</h3><small dir="ltr">' + r.id + '</small></div><b class="st st-' + r.status + '">' + (cl ? 'بلاغ ضمان مفتوح' : C.STATUS[r.status]) + '</b></div>' + level(r.status, cl); }
  function rate(n, label) { return '<fieldset class="rate"><legend>' + label + '</legend><div>' + [5, 4, 3, 2, 1].map(function (i) { return '<input type="radio" required name="' + n + '" id="ID' + n + i + '" value="' + i + '"><label for="ID' + n + i + '"><span class="sr">' + i + ' من 5</span>★</label>'; }).join('') + '</div></fieldset>'; }
  function homeCard(r) {
    var w = r.status === 'done' && r.warrantyUntil > Date.now(), openClaim = r.claim && r.claim.open;
    return '<article class="card job" data-id="' + r.id + '">' + top(r) + '<p>' + esc(r.desc) + '</p>' + (r.visitAt && ['scheduled', 'working'].indexOf(r.status) >= 0 ? '<p class="note">الميعاد: ' + time(r.visitAt) + (r.techCard ? '، مع ' + esc(r.techCard.name) : '') + '</p>' : '') +
      quotes(r, 'decide') + (r.total ? '<p class="total">إجمالي اللي وافقت عليه <b>' + egp(r.total) + '</b></p>' : '') + report(r) + photos(r) + (w ? '<p class="note good">الضمان ساري لحد ' + day(r.warrantyUntil) + '</p>' : '') +
      (r.status === 'done' && !r.reviewed ? '<details class="act"><summary>قيّم الخدمة والصنايعي</summary><form class="form" data-form="review">' + (rate('service', 'الخدمة عمومًا') + rate('tech', 'الصنايعي')).replace(/ID/g, r.id) + '<label class="check"><input type="checkbox" name="onTime"> وصل في ميعاده</label><label class="check"><input type="checkbox" name="priceOk"> دفعت السعر اللي وافقت عليه</label><label class="check"><input type="checkbox" name="clean"> ساب المكان نضيف</label>' + field('رأيك (اختياري)', '<textarea name="text" rows="3" maxlength="500"></textarea>', 'بيظهر للناس باسمك الأول ومنطقتك.') + ERR + '<button class="btn">انشر التقييم</button></form></details>' : '') +
      (w && !openClaim ? '<details class="act"><summary>المشكلة رجعت؟ افتح بلاغ ضمان</summary><form class="form" data-form="claim">' + field('إيه اللي حصل', '<textarea name="text" rows="2" required maxlength="600"></textarea>') + ERR + '<button class="btn">افتح البلاغ</button></form></details>' : '') +
      '<details class="act"><summary>ابعت رسالة</summary><form class="form" data-form="message">' + field('رسالتك', '<textarea name="text" rows="2" required maxlength="600"></textarea>') + ERR + '<button class="btn">ابعت</button></form></details>' + timeline(r) +
      '<div class="row foot"><button class="link" data-do="print">اطبع السجل</button>' + (['working', 'done', 'cancelled'].indexOf(r.status) < 0 ? '<button class="link danger" data-do="cancel">الغي الطلب</button>' : '') + '</div></article>';
  }
  function reviewHtml(x, adm) {
    return '<article class="card rev" data-id="' + x.id + '">' + star(adm ? x.service : x.stars) + '<p>' + (x.text ? esc(x.text) : 'من غير تعليق') + '</p><ul class="tags">' + (x.priceOk ? '<li>السعر زي ما اتفقنا</li>' : '') + (x.onTime ? '<li>في الميعاد</li>' : '') + (x.clean ? '<li>المكان نضيف</li>' : '') + '</ul><small>' + esc(x.name) + '، ' + esc(x.area) + '. ' + esc(adm ? x.serviceType : x.service) + (x.techName ? ' مع ' + esc(x.techName) + ' (' + x.tech + ' من 5)' : '') + '. ' + day(x.at) + '</small>' + (x.reply ? '<p class="reply"><b>رد الإدارة:</b> ' + esc(x.reply) + '</p>' : '');
  }
  function photoForm(r) { return '<details class="act"><summary>ارفع صورة</summary><div class="row"><label class="btn ghost file">قبل الشغل<input type="file" accept="image/*" data-stage="before"></label><label class="btn ghost file">بعد الشغل<input type="file" accept="image/*" data-stage="after"></label></div></details>'; }
  function reportForm(r) { return r.kind !== 'inspect' || r.status !== 'working' ? '' : '<details class="act"><summary>' + (r.report ? 'عدّل' : 'املا') + ' تقرير المعاينة</summary><form class="form" data-form="report">' + Object.keys(C.CHECKS).map(function (k) { var i = r.report ? r.report.items[k] : {}; return '<div class="two">' + field(C.CHECKS[k], '<select name="s_' + k + '" required><option value="">اختار</option>' + opts({ ok: 'سليم', watch: 'محتاج متابعة', fix: 'محتاج تصليح', na: 'ماتفحصش' }, i.state) + '</select>') + field('ملاحظة', inp('n_' + k, 'maxlength="200" value="' + esc(i.note) + '"')) + '</div>'; }).join('') + field('الخلاصة', '<textarea name="note" rows="2">' + esc(r.report ? r.report.note : '') + '</textarea>') + ERR + '<button class="btn">احفظ التقرير</button></form></details>'; }
  function quoteForm(act, title) { return '<details class="act"><summary>' + title + '</summary><form class="form" data-form="quote" data-act="' + act + '"><div class="two">' + field('السعر بالجنيه', inp('amount', 'required type="number" min="0" inputmode="numeric"')) + field('الضمان بالأيام', inp('warrantyDays', 'type="number" min="0" value="0" inputmode="numeric"')) + '</div>' + field(act === 'extra' ? 'إيه الزيادة وليه' : 'الشغل المشمول', '<textarea name="what" rows="2" required maxlength="600"></textarea>') + field('مش مشمول (اختياري)', inp('excludes', 'maxlength="400"')) + ERR + '<button class="btn">ابعت السعر</button></form></details>'; }
  function flow(r, d) { return (r.status === 'scheduled' ? '<button class="btn" data-do="' + d + '" data-act="start">ابدأ الشغل</button>' : '') + (r.status === 'working' ? '<button class="btn" data-do="' + d + '" data-act="finish">الشغل خلص</button>' : ''); }
  function wa(r) { var p = r.phone.replace(/\D/g, ''); if (/^01\d{9}$/.test(p)) p = '2' + p; p = p.replace(/^00/, ''); return 'https://wa.me/' + p + '?text=' + encodeURIComponent('أهلًا ' + r.name + '، بخصوص طلبك ' + r.id + ' في بيتك تمام. تقدر تتابعه من هنا: ' + location.href.split('#')[0] + '#/home/' + r.homeKey); }

  var after = {
    '': loadInfo, people: loadInfo,
    request: function (a, q) {
      draftPhotos = []; kindChange(); var c = q.get('c'); if (!c) return;
      Api('compoundName', { code: c }).then(function (x) { var n = $('#comp'); if (!n || !x.name) return; n.hidden = false; n.textContent = 'الطلب تبع ' + x.name; n.dataset.code = c; var i = $('[name=compound]'); i.value = x.name; i.readOnly = true; }).catch(function () { });
    },
    home: function () { var k = store('home'); if (k) load('home', { homeKey: k }, function (d) { return d.requests.map(homeCard).join(''); }, function () { store('home', null); }); },
    tech: function () { if (secret('tech')) load('techHome', { techKey: secret('tech') }, function (d) { return '<p>أهلًا ' + esc(d.me.name) + '. تقييمك: ' + (d.me.rating ? d.me.rating + ' من 5' : 'لسه مفيش') + '، وخلصت ' + d.me.jobs + ' شغلانة.</p>' + (d.jobs.map(function (r) { return '<article class="card job" data-id="' + r.id + '">' + top(r) + '<p>' + esc(r.desc) + '</p><p class="note">' + esc([r.area, r.compound, r.unit].filter(Boolean).join('، ')) + (r.visitAt ? '<br>' + time(r.visitAt) : '') + (r.phone ? '<br>' + esc(r.name) + ': <a dir="ltr" href="tel:' + esc(r.phone) + '">' + esc(r.phone) + '</a>' : '') + '</p>' + (r.claim && r.claim.open ? '<p class="note bad">بلاغ ضمان: ' + esc(r.claim.text) + '</p>' : '') + quotes(r) + report(r) + photos(r) + (['scheduled', 'working'].indexOf(r.status) >= 0 ? '<div class="row">' + flow(r, 'tact') + '</div>' + photoForm(r) + reportForm(r) + quoteForm('extra', 'لقيت شغل زيادة؟ اطلب سعر إضافي') : '') + '</article>'; }).join('') || '<p class="empty">مفيش شغل متحدد ليك دلوقتي.</p>'); }, function () { secret('tech', null); }); },
    compound: function () {
      if (secret('compound')) load('compoundHome', { compoundKey: secret('compound') }, function (d) {
        var link = location.href.split('#')[0] + '#/request?c=' + d.code, m = Math.max.apply(0, [1].concat(Object.keys(d.services).map(function (k) { return d.services[k]; })));
        return '<h2>' + esc(d.name) + '</h2><dl class="kpi"><div><dt>مفتوح دلوقتي</dt><dd>' + d.open + '</dd></div><div><dt>خلص</dt><dd>' + d.done + '</dd></div><div><dt>متوسط وقت التنفيذ</dt><dd>' + (d.hours == null ? 'لسه' : d.hours < 48 ? Math.round(d.hours) + ' ساعة' : Math.round(d.hours / 24) + ' يوم') + '</dd></div><div><dt>رضا السكان</dt><dd>' + (d.rating ? d.rating + ' من 5' : 'لسه') + '</dd></div></dl><div class="card"><h3>رابط السكان</h3><p class="url" dir="ltr">' + esc(link) + '</p><button class="link" data-do="copy" data-t="' + esc(link) + '">انسخ الرابط</button></div><div class="card"><h3>الأعطال حسب النوع</h3>' + (Object.keys(d.services).map(function (k) { return '<div class="hbar"><span>' + C.SERVICES[k] + '</span><i style="inline-size:' + d.services[k] / m * 60 + '%"></i><b>' + d.services[k] + '</b></div>'; }).join('') || '<p>لسه مفيش بلاغات.</p>') + '</div>' +
          '<details class="card act"><summary>سجّل بلاغ منطقة مشتركة</summary><form class="form" data-form="common">' + field('نوع العطل', '<select name="service" required>' + opts(C.SERVICES) + '</select>') + field('المكان', inp('unit', 'required maxlength="120" placeholder="مثال: مدخل عمارة 3"')) + field('المشكلة', '<textarea name="desc" rows="2" required maxlength="1200"></textarea>') + '<label class="check"><input type="checkbox" name="urgent"> مستعجل</label>' + ERR + '<button class="btn">سجّل البلاغ</button></form></details><h2>بلاغات المناطق المشتركة</h2>' +
          (d.common.map(function (r) { return '<article class="card job" data-id="' + r.id + '">' + top(r) + '<p><b>' + esc(r.unit) + ':</b> ' + esc(r.desc) + '</p>' + quotes(r, 'cdecide') + photos(r) + timeline(r) + '</article>'; }).join('') || '<p class="empty">مفيش بلاغات مشتركة.</p>');
      }, function () { secret('compound', null); });
    },
    admin: function () { if (secret('admin')) load('adminAll', { adminKey: secret('admin') }, function (d) { cache.admin = d; return adminHtml(); }, function () { secret('admin', null); }); }
  };
  var adm = { tab: 'requests', f: 'open' };
  function adminHtml() {
    var d = cache.admin, T = { requests: 'الطلبات', techs: 'الصنايعية', compounds: 'الكومبوندات', reviews: 'التقييمات' }, out = '';
    var act = d.techs.filter(function (t) { return t.state === 'active'; }), sName = { active: 'مفعّل', pending: 'مستني مراجعة', stopped: 'متوقف' };
    function needs(r) { return r.status === 'new' || r.status === 'approved' || r.claim && r.claim.open && r.status === 'done' || r.quotes.some(function (q) { return q.state === 'draft'; }) || r.log.length && r.log[r.log.length - 1].msg; }
    if (adm.tab === 'requests') {
      var F = { need: 'محتاج رد', open: 'المفتوح', all: 'الكل' }, l = d.requests.filter(function (r) { return adm.f === 'all' || (adm.f === 'need' ? needs(r) : ['done', 'cancelled'].indexOf(r.status) < 0 || r.claim && r.claim.open); });
      out = '<div class="chips">' + Object.keys(F).map(function (k) { return '<button data-do="af" data-f="' + k + '" aria-pressed="' + (adm.f === k) + '">' + F[k] + (k === 'need' ? ' (' + d.requests.filter(needs).length + ')' : '') + '</button>'; }).join('') + '</div>' + (l.map(function (r) {
        var o = ['done', 'cancelled'].indexOf(r.status) < 0;
        return '<article class="card job" data-id="' + r.id + '">' + top(r) + '<p>' + (r.urgent ? '<b class="s-fix">مستعجل.</b> ' : '') + esc(r.desc) + '</p><p class="note"><b>' + esc(r.name) + '</b> <span dir="ltr">' + esc(r.phone) + '</span>' + (r.abroad ? '، بره مصر' : '') + '<br>' + esc([r.area, r.compound, r.unit].filter(Boolean).join('، ')) + (r.when ? '<br>الميعاد المناسب: ' + esc(r.when) : '') + (r.visitAt ? '<br>ميعاد الزيارة: ' + time(r.visitAt) : '') + '<br><a target="_blank" rel="noopener" href="' + esc(wa(r)) + '">كلّمه واتساب ومعاه رابط المتابعة</a></p>' + (r.claim && r.claim.open ? '<p class="note bad">بلاغ ضمان: ' + esc(r.claim.text) + '</p>' + (r.status === 'done' ? '<button class="btn" data-do="adm" data-act="reopen">افتح زيارة ضمان</button>' : '') : '') + quotes(r, 'adm').replace(/<div class="row"><button class="btn" data-do="adm" data-ok[\s\S]*?<\/div>/g, '') + report(r) + photos(r) + '<div class="row">' + flow(r, 'adm') + '</div>' +
          (o ? quoteForm('quote', 'ابعت عرض سعر') : '') + (['approved', 'scheduled'].indexOf(r.status) >= 0 ? '<details class="act"' + (r.status === 'approved' ? ' open' : '') + '><summary>حدد الصنايعي والميعاد</summary><form class="form" data-form="assign"><div class="two">' + field('الصنايعي', '<select name="techId" required><option value="">اختار</option>' + act.map(function (t) { return '<option value="' + t.id + '"' + (t.id === r.techId ? ' selected' : '') + '>' + esc(t.name) + '، ' + C.SERVICES[t.trade] + '</option>'; }).join('') + '</select>') + field('الميعاد', inp('visitAt', 'type="datetime-local" required')) + '</div>' + ERR + '<button class="btn">احفظ الميعاد</button></form></details>' : '') + (o ? photoForm(r) + reportForm(r) : '') +
          '<details class="act"><summary>رد على العميل</summary><form class="form" data-form="areply">' + field('الرد', '<textarea name="text" rows="2" required maxlength="600"></textarea>') + ERR + '<button class="btn">ابعت الرد</button></form></details><details class="act"><summary>ملاحظة داخلية' + (r.adminNote ? ' ●' : '') + '</summary><form class="form" data-form="anote">' + field('العميل مابيشوفهاش', '<textarea name="text" rows="2">' + esc(r.adminNote) + '</textarea>') + ERR + '<button class="btn">احفظ</button></form></details>' + (o ? '<details class="act"><summary>الغي الطلب</summary><form class="form" data-form="acancel">' + field('السبب (العميل بيشوفه)', inp('text', 'required maxlength="200"')) + ERR + '<button class="btn">الغي الطلب</button></form></details>' : '') + timeline(r) + '</article>';
      }).join('') || '<p class="empty">مفيش طلبات هنا.</p>');
    } else if (adm.tab === 'reviews') out = d.reviews.map(function (x) { return reviewHtml(x, 1) + (x.hidden ? '<p class="note bad">مخفي</p>' : '') + '<details class="act"><summary>رد عليه</summary><form class="form" data-form="rreply">' + field('الرد العلني', '<textarea name="text" rows="2" maxlength="400">' + esc(x.reply) + '</textarea>') + ERR + '<button class="btn">انشر الرد</button></form></details><button class="link" data-do="hide" data-h="' + (x.hidden ? '' : 1) + '">' + (x.hidden ? 'اظهره' : 'اخفيه (إساءة أو بيانات شخصية بس)') + '</button></article>'; }).join('') || '<p class="empty">لسه مفيش تقييمات.</p>';
    else out = d[adm.tab].map(function (t) { var isT = adm.tab === 'techs'; return '<article class="card" data-id="' + t.id + '"><div class="job-top"><h3>' + esc(t.name) + '</h3><b class="st">' + sName[t.state] + '</b></div><p>' + (isT ? C.SERVICES[t.trade] + '، ' + esc(t.areas) + '، خبرة ' + t.years + ' سنة' : esc(t.area) + '، ' + t.units + ' وحدة. المسؤول: ' + esc(t.contact)) + '<br><span dir="ltr">' + esc(t.phone) + '</span></p>' + (t.about || t.note ? '<p>' + esc(t.about || t.note) + '</p>' : '') + (t.state === 'active' ? '<p>كود الدخول: <b dir="ltr">' + esc(t.key) + '</b> <button class="link" data-do="copy" data-t="' + esc(t.key) + '">انسخ</button></p>' : '') + '<button class="btn ' + (t.state === 'active' ? 'ghost' : '') + '" data-do="state" data-s="' + (t.state === 'active' ? 'stopped' : 'active') + '">' + (t.state === 'active' ? 'وقّفه' : 'فعّله') + '</button></article>'; }).join('') || '<p class="empty">لسه مفيش تسجيلات.</p>';
    return '<div class="tabs">' + Object.keys(T).map(function (k) { return '<button data-do="at" data-t="' + k + '" aria-pressed="' + (adm.tab === k) + '">' + T[k] + '</button>'; }).join('') + '</div>' + out;
  }
  function load(op, p, html, bad) { var n = cur; Api(op, p).then(function (d) { if (n === cur && $('#list')) $('#list').innerHTML = html(d); }).catch(function (e) { if (n !== cur || !$('#list')) return; if (/كود/.test(e.message)) { bad(); render(); toast(e.message); } else $('#list').innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; }); }
  function loadInfo() {
    var n = cur; Api('info').then(function (d) {
      if (n !== cur) return; var ex = DEMO ? '<p class="hint">الأمثلة دي تجريبية، مش آراء حقيقية.</p>' : '';
      $('#revs').innerHTML = d.reviews.length ? ex + d.reviews.slice(0, $('#techs') ? 60 : 3).map(function (x) { return reviewHtml(x) + '</article>'; }).join('') : '<p class="empty">لسه مفيش تقييمات. أول رأي هيظهر هنا بعد أول طلب يخلص.</p>';
      if (!$('#techs')) return;
      $('#techs').innerHTML = d.techs.map(function (t) { return '<article class="card tech"><h3>' + esc(t.name) + '</h3><p>' + C.SERVICES[t.trade] + '، ' + esc(t.areas) + '</p>' + (t.rating ? star(t.rating) + ' <small>' + t.rating + ' من ' + t.reviews + ' تقييم</small>' : '<small>لسه مفيش تقييمات</small>') + '<p><small>خبرة ' + t.years + ' سنة، و' + t.jobs + ' شغلانة هنا</small></p>' + (t.about ? '<p>' + esc(t.about) + '</p>' : '') + '</article>'; }).join('') || '<p class="empty">بنراجع أول الصنايعية دلوقتي. <a href="#/join">سجّل لو إنت صنايعي</a></p>';
      $('#score').innerHTML = d.count ? '<p class="score"><b>' + d.rating + '</b> ' + star(d.rating) + ' من ' + d.count + ' تقييم</p>' : ''; $('#hid').textContent = 'المخفي حاليًا: ' + d.hidden + '.';
    }).catch(function (e) { if (n === cur) $$('#revs,#techs').forEach(function (x) { x.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; }); });
  }
  function kindChange() { var k = $('[name=kind]:checked'), s = $('#svc'); if (!k) return; s.hidden = k.value === 'inspect'; $('select', s).required = !s.hidden; }
  function parse() { var h = location.hash.replace(/^#\/?/, '').split('?'), a = h[0].split('/').map(decodeURIComponent); return { p: a[0], a: a.slice(1), q: new URLSearchParams(h[1] || '') }; }
  function render(keep) {
    var r = parse(), y = scrollY; if (!Object.prototype.hasOwnProperty.call(pages, r.p)) r.p = ''; cur++;
    main.innerHTML = pages[r.p](r.a, r.q); document.title = (r.p && $('h1') ? $('h1').textContent + ' | ' : '') + 'بيتك تمام';
    $$('[data-nav]').forEach(function (a) { if (a.dataset.nav === r.p) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('#more').hidden = true; if (after[r.p]) after[r.p](r.a, r.q); scrollTo(0, keep === true ? y : 0);
  }
  var tt; function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('on'); }, 3500); }
  function copy(t, m) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast(m || 'اتنسخ'); }, function () { prompt('انسخ من هنا', t); }); }
  function shrink(f) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(f), i = new Image(); i.onerror = function () { URL.revokeObjectURL(u); no(new Error('الصورة مش مقروءة. جرّب صورة JPG')); };
      i.onload = function () { var s = 1100, q = .75, d, c = document.createElement('canvas'); do { var k = Math.min(1, s / Math.max(i.width, i.height)); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); d = c.toDataURL('image/jpeg', q); s *= .85; q = Math.max(.5, q - .05); } while (d.length > 128000); URL.revokeObjectURL(u); ok(d); }; i.src = u;
    });
  }
  function who() { var p = parse().p; return p === 'admin' ? { adminKey: secret('admin') } : p === 'tech' ? { techKey: secret('tech') } : p === 'compound' ? { compoundKey: secret('compound') } : { homeKey: store('home') }; }
  function mix() { return Object.assign.apply(0, [{}].concat([].slice.call(arguments))); }
  function go(btn, pr, msg) { if (btn) btn.disabled = true; return pr.then(function (d) { render(true); if (msg) toast(msg); return d; }).catch(function (e) { if (btn) btn.disabled = false; toast(e.message); }); }

  var forms = {
    request: function (v) {
      var p = mix(v, { homeKey: store('home'), photos: draftPhotos, compoundCode: $('#comp').dataset.code || '' });
      return Api('createRequest', p).then(function (d) {
        store('home', d.homeKey); draftPhotos = []; var link = location.href.split('#')[0] + '#/home/' + d.homeKey;
        main.innerHTML = head(DEMO ? 'الطلب اتسجل على جهازك بس' : 'طلبك وصل', DEMO ? 'دي نسخة تجريبية، فمحدش هيرد عليه.' : 'هنراجعه ونبعتلك السعر. تابعه من صفحة "بيتي".') + '<div class="card done">' + level('new') + '<p>رقم الطلب <b dir="ltr">' + d.id + '</b></p><p>كود بيتك</p><p class="bigkey" dir="ltr">' + d.homeKey + '</p><p>احفظه. من غيره مش هتقدر تفتح طلبك من جهاز تاني.</p><div class="row"><button class="btn" data-do="copy" data-t="' + esc(link) + '">انسخ رابط المتابعة</button><a class="btn ghost" href="#/home">افتح بيتي</a></div></div>'; scrollTo(0, 0);
      });
    },
    homekey: function (v) { var k = v.key.toUpperCase().replace(/[^A-Z0-9]/g, ''); return Api('home', { homeKey: k }).then(function () { store('home', k); render(); }); },
    login: function (v, f) { var r = f.dataset.role, p = {}; p[r + 'Key'] = v.key; return Api({ tech: 'techHome', compound: 'compoundHome', admin: 'adminAll' }[r], p).then(function () { secret(r, v.key); render(); }); },
    jointech: function (v) { return Api('joinTech', v).then(function () { thanks('هنراجع بياناتك ونكلمك.'); }); },
    joincomp: function (v) { return Api('joinCompound', v).then(function () { thanks('هنكلمك نجهز لوحة الكومبوند.'); }); },
    review: function (v, f, id) { return Api('review', mix(v, who(), { id: id })).then(function () { render(true); toast('شكرًا، تقييمك اتنشر'); }); },
    claim: function (v, f, id) { return Api('claim', mix(v, who(), { id: id })).then(function () { render(true); toast('بلاغ الضمان اتفتح'); }); },
    message: function (v, f, id) { return Api('message', mix(v, who(), { id: id })).then(function () { render(true); toast('الرسالة اتبعتت'); }); },
    common: function (v) { return Api('compoundReport', mix(v, who())).then(function () { render(true); toast('البلاغ اتسجل'); }); },
    quote: function (v, f, id) { return Api(f.dataset.act === 'extra' ? 'techAct' : 'adminReq', mix(v, who(), { id: id, act: f.dataset.act })).then(function () { render(true); toast('السعر اتبعت'); }); },
    report: function (v, f, id) { var it = {}; Object.keys(C.CHECKS).forEach(function (k) { it[k] = { state: v['s_' + k], note: v['n_' + k] }; }); return Api(parse().p === 'tech' ? 'techAct' : 'adminReq', mix(who(), { id: id, act: 'report', items: it, note: v.note })).then(function () { render(true); toast('التقرير اتحفظ'); }); },
    rreply: function (v, f, id) { return Api('adminReview', mix(who(), { id: id, reply: v.text })).then(function () { render(true); toast('الرد اتنشر'); }); },
    care: function (v, f) {
      var l = $$('[name=t]:checked', f); if (!l.length) return Promise.reject(new Error('اختار تذكير واحد على الأقل'));
      var d = new Date(), z = function (n) { return String(n).padStart(2, '0'); }; d.setDate(d.getDate() + 1); var s = d.getFullYear() + z(d.getMonth() + 1) + z(Math.min(28, d.getDate()));
      var t = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Beitak Tamam//AR'].concat(l.map(function (x) { var c = CARE[x.value]; return ['BEGIN:VEVENT', 'UID:' + x.value + '-' + Date.now() + '@beitak-tamam', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART;VALUE=DATE:' + s, 'RRULE:FREQ=MONTHLY;INTERVAL=' + c[1], 'SUMMARY:' + c[0], 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + c[0], 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT'].join('\r\n'); }), 'END:VCALENDAR').join('\r\n') + '\r\n';
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/calendar' })); a.download = 'beitak-tamam.ics'; a.click(); toast('الملف نزل. افتحه عشان يضيف التذكيرات'); return Promise.resolve();
    }
  };
  [['assign', 'assign', 'الميعاد اتحفظ'], ['areply', 'reply', 'الرد اتبعت'], ['anote', 'note', 'اتحفظت'], ['acancel', 'cancel', 'الطلب اتلغى']].forEach(function (x) { forms[x[0]] = function (v, f, id) { if (v.visitAt) v.visitAt = new Date(v.visitAt).toISOString(); return Api('adminReq', mix(v, who(), { id: id, act: x[1] })).then(function () { render(true); toast(x[2]); }); }; });
  function thanks(m) { main.innerHTML = head(DEMO ? 'اتسجل على جهازك بس' : 'بياناتك وصلت', DEMO ? 'دي نسخة تجريبية، فالبيانات ماوصلتش لحد.' : m) + '<p><a href="#/">ارجع للرئيسية</a></p>'; scrollTo(0, 0); }
  document.addEventListener('submit', function (e) {
    var f = e.target, k = f.dataset.form; if (!forms[k]) return; e.preventDefault(); var v = {}, b = $('button.btn', f), er = $('.err', f), c = f.closest('[data-id]');
    new FormData(f).forEach(function (x, n) { v[n] = x; }); $$('input[type=checkbox]', f).forEach(function (x) { if (x.name !== 't') v[x.name] = x.checked; });
    er.textContent = ''; b.disabled = true; forms[k](v, f, c && c.dataset.id).catch(function (x) { er.textContent = x.message; }).then(function () { b.disabled = false; });
  });
  document.addEventListener('change', function (e) {
    var t = e.target; if (t.name === 'kind') kindChange();
    if (t.type !== 'file') return; var fs = [].slice.call(t.files); t.value = '';
    if ('photos' in t.dataset) { Promise.all(fs.slice(0, 3 - draftPhotos.length).map(shrink)).then(function (d) { draftPhotos = draftPhotos.concat(d); drawThumbs(); }).catch(function (x) { toast(x.message); }); }
    else if (t.dataset.stage && fs[0]) { var id = t.closest('[data-id]').dataset.id, op = parse().p === 'tech' ? 'techAct' : 'adminReq'; toast('بنرفع الصورة…'); go(null, shrink(fs[0]).then(function (d) { return Api(op, mix(who(), { id: id, act: 'photo', stage: t.dataset.stage, data: d })); }), 'الصورة اترفعت'); }
  });
  function drawThumbs() { $('#thumbs').innerHTML = draftPhotos.map(function (d, i) { return '<button type="button" data-do="unphoto" data-i="' + i + '" aria-label="شيل الصورة ' + (i + 1) + '"><img alt="" src="' + d + '"><small>شيلها</small></button>'; }).join(''); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-do]'); if (!b) { if (e.target.closest('#more a')) $('#more').hidden = true; return; }
    var d = b.dataset, c = b.closest('[data-id]'), id = c && c.dataset.id;
    ({
      more: function () { $('#more').hidden = !$('#more').hidden; }, refresh: function () { render(true); }, print: function () { window.print(); }, copy: function () { copy(d.t); },
      copyhome: function () { copy(location.href.split('#')[0] + '#/home/' + store('home'), 'رابط المتابعة اتنسخ'); }, leavehome: function () { if (confirm('محتاج الكود عشان تدخل تاني. حفظته؟')) { store('home', null); render(); } },
      logout: function () { secret(d.role, null); render(); }, unphoto: function () { draftPhotos.splice(+d.i, 1); drawThumbs(); },
      aid: function () { var x = AID[d.k], w = b.closest('section,.aid-box'); $$('.aid button', w).forEach(function (y) { y.setAttribute('aria-pressed', y === b); }); $('.aid-out', w).innerHTML = '<ol class="' + (d.k === 'gas' ? 'danger' : '') + '">' + x[1].map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>' + (x[2] ? '<a class="btn" href="#/request?service=' + x[2] + '">اطلب فني</a>' : '<a class="btn red" href="tel:129">اتصل بـ 129</a>'); },
      decide: function () { go(b, Api('decide', mix(who(), { id: id, quoteId: d.q, ok: !!d.ok })), d.ok ? 'موافقتك اتسجلت' : 'رفضك اتسجل'); }, cdecide: function () { go(b, Api('compoundDecide', mix(who(), { id: id, quoteId: d.q, ok: !!d.ok })), 'ردك اتسجل'); },
      cancel: function () { if (confirm('تلغي الطلب ' + id + '؟')) go(b, Api('cancel', mix(who(), { id: id })), 'الطلب اتلغى'); },
      tact: function () { go(b, Api('techAct', mix(who(), { id: id, act: d.act })), 'اتسجل'); }, adm: function () { go(b, Api('adminReq', mix(who(), { id: id, act: d.act, quoteId: d.q })), 'اتسجل'); },
      at: function () { adm.tab = d.t; $('#list').innerHTML = adminHtml(); }, af: function () { adm.f = d.f; $('#list').innerHTML = adminHtml(); },
      state: function () { go(b, Api(adm.tab === 'techs' ? 'adminTech' : 'adminCompound', mix(who(), { id: id, state: d.s })), 'اتحفظ'); }, hide: function () { go(b, Api('adminReview', mix(who(), { id: id, hidden: !!d.h })), 'اتحفظ'); },
      photo: function () { b.disabled = true; Api('photo', mix(who(), { photoId: d.id })).then(function (p) { $('#zoom img').src = p.data; $('#zoom').showModal(); }).catch(function (x) { toast(x.message); }).then(function () { b.disabled = false; }); }, closezoom: function () { $('#zoom').close(); },
      role: function () { if (d.role === 'home') store('home', 'DEMOHOME2026'); else secret(d.role, { tech: 'DEMOTECHC', compound: 'DEMOCOMP', admin: 'DEMO' }[d.role]); location.hash = '#/' + d.role; },
      resetdemo: function () { if (confirm('تمسح اللي جربته وتبدأ من الأول؟')) { Api.reset(); store('home', null); location.reload(); } }
    }[d.do] || function () { })();
  });
  window.addEventListener('hashchange', function () { render(); main.focus({ preventScroll: true }); });
  document.body.classList.toggle('demo', DEMO); render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { });
})();
