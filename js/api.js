/* API_URL empty = trial mode: everything stays on this device. */
var API_URL = '';
var DEMO = !API_URL || /[?&]demo=1/.test(location.search);
var Api = (function () {
  function token(n) { var A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', o = '', b; while (o.length < n) { b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 248) o += A[b % 31]; } return o; }
  if (!DEMO) return function (op, p) {
    return fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ op: op, p: p || {} }) })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); }, function () { throw new Error('مفيش اتصال. راجع النت وجرّب تاني'); })
      .then(function (j) { if (!j.ok) throw new Error(j.error); return j.data; }, function (e) { throw e && e.message ? e : new Error('الموقع مش بيرد دلوقتي. جرّب بعد شوية'); });
  };
  var K = 'beitak-demo-1', S;
  try { S = JSON.parse(localStorage.getItem(K)); } catch (e) { }
  if (!S) S = seed();
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function persist() { try { localStorage.setItem(K, JSON.stringify(S)); } catch (e) { throw new Error('مساحة التجربة على جهازك خلصت. ابدأ التجربة من الأول من صفحة "جرّب الأدوار"'); } }
  var run = BeitCore.create({
    all: function (t) { return copy(S[t]); },
    put: function (t, o) { var i = S[t].findIndex(function (x) { return x.id === o.id; }); if (i < 0) S[t].push(copy(o)); else S[t][i] = copy(o); },
    putPhoto: function (id, r, d) { S.photos[id] = { reqId: r, data: d }; }, getPhoto: function (id) { return S.photos[id]; }
  }, { now: Date.now, token: token, digits: function () { return String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000); }, isAdmin: function (k) { return k.trim().toUpperCase() === 'DEMO'; }, limit: function () { } });
  function api(op, p) {
    return new Promise(function (ok, no) { setTimeout(function () { var before = copy(S); try { var r = run(op, copy(p || {})); persist(); ok(r); } catch (e) { S = before; no(e); } }, 120); });
  }
  api.reset = function () { localStorage.removeItem(K); };
  function seed() {
    var D = 864e5, n = Date.now(), T = [['T1', 'DEMOTECH', 'فني تجريبي ١', 'plumbing', 'التجمع والرحاب', 12], ['T2', 'DEMOTECHB', 'فني تجريبي ٢', 'electric', 'أكتوبر وزايد', 8], ['T3', 'DEMOTECHC', 'فني تجريبي ٣', 'ac', 'مدينة نصر والتجمع', 15]]
      .map(function (a) { return { id: a[0], key: a[1], name: a[2], publicName: a[2], phone: '01000000000', trade: a[3], areas: a[4], years: a[5], about: 'ملف تجريبي يوضح شكل صفحة الصنايعي.', state: 'active', created: n - 90 * D }; });
    T.push({ id: 'T4', key: 'DEMOTECHD', name: 'فني تجريبي ٤', publicName: 'فني تجريبي ٤', phone: '01000000000', trade: 'carpentry', areas: 'المعادي', years: 6, about: 'طلب انضمام مستني مراجعة.', state: 'pending', created: n - D });
    function q(id, a, w, st, wd, ex) { return { id: id, amount: a, what: w, excludes: ex || '', warrantyDays: wd || 0, state: st, at: n - D }; }
    function r(id, x) { return Object.assign({ id: id, homeKey: 'DEMOHOME2026', kind: 'repair', service: 'plumbing', name: 'عميل تجريبي', phone: '+971500000000', abroad: true, area: 'التجمع الخامس', compound: 'كومبوند تجريبي', compoundId: 'C1', common: false, unit: 'عمارة ١٢، شقة ٤', desc: '', when: '', urgent: false, status: 'new', quotes: [], photos: [], log: [{ at: n - 3 * D, who: 'customer', text: 'الطلب اتبعت' }], techId: '', visitAt: '', report: null, claim: null, warrantyUntil: null, created: n - 3 * D, updated: n - D }, x); }
    var ck = {}; Object.keys(BeitCore.CHECKS).forEach(function (k) { ck[k] = { state: 'ok', note: '' }; }); ck.damp = { state: 'watch', note: 'بقعة رطوبة صغيرة في سقف الحمام' }; ck.water = { state: 'fix', note: 'محبس المطبخ بينقط' };
    return {
      photos: {}, techs: T, compounds: [{ id: 'C1', key: 'DEMOCOMP', code: 'DEMO22', name: 'كومبوند تجريبي', area: 'التجمع الخامس', units: 240, contact: 'مدير تجريبي', phone: '01000000000', note: '', state: 'active', created: n - 60 * D }],
      requests: [
        r('BT100204', { desc: 'محبس المطبخ بينقط ومحتاج يتغير', status: 'quoted', quotes: [q('Q1', 650, 'تغيير محبس المطبخ شامل القطعة والمصنعية', 'sent', 60, 'أي كسر في السيراميك')] }),
        r('BT100187', { service: 'ac', desc: 'صوت عالي من وحدة التكييف', status: 'working', techId: 'T3', visitAt: new Date(n - 36e5).toISOString(), quotes: [q('Q2', 900, 'تنضيف وضبط الوحدة الداخلية', 'approved', 30), q('Q3', 450, 'تغيير بلي الموتور، البلي القديم متاكل', 'sent', 90)] }),
        r('BT100120', { kind: 'inspect', service: 'other', desc: 'الشقة مقفولة من ٦ شهور ومحتاج أطمن عليها', status: 'done', techId: 'T1', quotes: [q('Q4', 400, 'معاينة كاملة بتقرير وصور', 'approved')], report: { items: ck, note: 'الشقة بحالة كويسة. يفضل تغيير محبس المطبخ قريب.', at: n - 6 * D }, created: n - 9 * D, doneAt: n - 6 * D }),
        r('BT100098', { service: 'electric', desc: 'نص الشقة من غير كهرباء', status: 'done', techId: 'T2', quotes: [q('Q5', 750, 'تغيير مفتاح اللوحة وإصلاح الوصلة', 'approved', 90)], created: n - 30 * D, doneAt: n - 28 * D, warrantyUntil: n + 62 * D }),
        r('BT100210', { homeKey: 'DEMOCOMMON26', common: true, service: 'electric', name: 'مدير تجريبي', unit: 'مدخل عمارة ٣', desc: 'نور المدخل فاصل', created: n - D })
      ],
      reviews: [{ id: 'R1', reqId: 'BT100098', techId: 'T2', techName: 'فني تجريبي ٢', name: 'عميل تجريبي', area: 'التجمع الخامس', serviceType: 'كهرباء', service: 5, tech: 5, onTime: true, priceOk: true, clean: true, text: 'مثال لتقييم: السعر اللي وافقت عليه هو اللي دفعته.', reply: '', hidden: false, at: n - 27 * D },
        { id: 'R2', reqId: 'OLD1', techId: 'T1', techName: 'فني تجريبي ١', name: 'عميل تجريبي', area: 'الرحاب', serviceType: 'سباكة', service: 3, tech: 4, onTime: false, priceOk: true, clean: true, text: 'مثال لتقييم أقل: الشغل مظبوط بس الميعاد اتأخر ساعة.', reply: 'مثال لرد الإدارة: عندك حق في التأخير، واتكلمنا مع الفني.', hidden: false, at: n - 40 * D }]
    };
  }
  return api;
})();
