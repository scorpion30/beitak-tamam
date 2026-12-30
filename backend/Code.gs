/* Beitak Tamam - business rules. Same file runs in the browser (demo) and in Apps Script (live). */
var BeitCore = (function () {
  var SERVICES = { plumbing: 'سباكة', electric: 'كهرباء', ac: 'تكييف', heater: 'سخانات', carpentry: 'نجارة', aluminum: 'ألوميتال وشبابيك', painting: 'دهانات', appliances: 'أجهزة منزلية', other: 'حاجة تانية' };
  var KINDS = { repair: 'تصليح', inspect: 'معاينة شقة مقفولة', plan: 'صيانة دورية' };
  var STATUS = { 'new': 'وصلنا طلبك', quoted: 'مستني موافقتك على السعر', approved: 'وافقت على السعر', scheduled: 'الميعاد اتحدد', working: 'الشغل بدأ', done: 'الشغل خلص', cancelled: 'اتلغى' };
  var CHECKS = { water: 'المياه والتسريب', power: 'الكهرباء واللوحة', damp: 'الرطوبة والحيطان', windows: 'الشبابيك والبلكونة', door: 'الباب والأقفال', pests: 'النضافة والحشرات', meters: 'العدادات' };

  function fail(m) { var e = new Error(m); e.user = true; throw e; }
  function txt(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, max || 200); }
  function need(v, max, label) { var t = txt(v, max); if (!t) fail('اكتب ' + label); return t; }
  function phone(v) {
    var t = txt(v, 30).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[^\d+]/g, '');
    if (!/^\+?\d{8,15}$/.test(t)) fail('رقم الموبايل مش مظبوط. اكتبه بكود البلد لو بره مصر');
    return t;
  }
  function pick(v, map, label) { if (!Object.prototype.hasOwnProperty.call(map, v)) fail('اختار ' + label); return v; }
  function stars(v, label) { var n = Number(v); if (!(n >= 1 && n <= 5) || n % 1) fail('اختار تقييم ' + label); return n; }
  function first(n) { return txt(n, 60).split(/\s+/)[0]; }
  function avg(a) { return a.length ? Math.round(a.reduce(function (x, y) { return x + y; }, 0) / a.length * 10) / 10 : null; }

  function create(db, env) {
    function now() { return env.now(); }
    function log(r, who, text) { r.log.push({ at: now(), who: who, text: text }); if (r.log.length > 80) r.log.shift(); }
    function save(r) { r.updated = now(); db.put('requests', r); return r; }
    function by(table, f, v) { return db.all(table).filter(function (x) { return x[f] === v; }); }
    function key(k) { return txt(k, 40).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
    function total(r) { return r.quotes.reduce(function (s, q) { return s + (q.state === 'approved' ? q.amount : 0); }, 0); }
    function pending(r) { return r.quotes.some(function (q) { return q.state === 'sent'; }); }

    function admin(p) { if (!env.isAdmin(String(p.adminKey || ''))) fail('كود الإدارة غلط'); }
    function tech(p) { var k = key(p.techKey), t = k && by('techs', 'key', k)[0]; if (!t || t.state !== 'active') fail('كود الصنايعي غلط أو متوقف'); return t; }
    function compound(p) { var k = key(p.compoundKey), c = k && by('compounds', 'key', k)[0]; if (!c || c.state !== 'active') fail('كود الكومبوند غلط أو متوقف'); return c; }
    function home(p) { var k = key(p.homeKey), l = k.length >= 8 ? by('requests', 'homeKey', k) : []; if (!l.length) fail('مالقيناش بيت بالكود ده. راجع الحروف والأرقام'); return l; }
    function one(list, id) { var r = list.filter(function (x) { return x.id === id; })[0]; if (!r) fail('الطلب مش موجود'); return r; }
    function anyReq(id) { return one(db.all('requests'), id); }

    function addPhoto(r, data, stage, who) {
      if (typeof data !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(data)) fail('الصورة مش مقروءة');
      if (data.length > 130000) fail('الصورة كبيرة، جرّب صورة أصغر');
      if (r.photos.length >= 16) fail('وصلت لأقصى عدد صور للطلب');
      var id = env.token(12); db.putPhoto(id, r.id, data);
      r.photos.push({ id: id, stage: stage, who: who, at: now() });
    }
    function techCard(t) {
      var rv = by('reviews', 'techId', t.id).filter(function (x) { return !x.hidden; });
      return { id: t.id, name: t.publicName, trade: t.trade, areas: t.areas, years: t.years, about: t.about, rating: avg(rv.map(function (x) { return x.tech; })), reviews: rv.length,
        jobs: by('requests', 'techId', t.id).filter(function (x) { return x.status === 'done'; }).length };
    }
    function reviewCard(x) { return { id: x.id, name: x.name, area: x.area, service: x.serviceType, stars: x.service, tech: x.tech, techName: x.techName, onTime: x.onTime, priceOk: x.priceOk, clean: x.clean, text: x.text, reply: x.reply || '', at: x.at }; }
    function forHome(r) {
      var t = r.techId && db.all('techs').filter(function (x) { return x.id === r.techId; })[0];
      var o = JSON.parse(JSON.stringify(r)); delete o.adminNote;
      o.quotes = o.quotes.filter(function (q) { return q.state !== 'draft'; });
      o.techCard = t ? techCard(t) : null; o.total = total(r);
      o.reviewed = by('reviews', 'reqId', r.id).length > 0; return o;
    }
    function forTech(r) {
      var live = ['scheduled', 'working'].indexOf(r.status) >= 0;
      return { id: r.id, kind: r.kind, service: r.service, status: r.status, area: r.area, compound: r.compound, unit: live ? r.unit : '', name: first(r.name), phone: live ? r.phone : '', desc: r.desc, visitAt: r.visitAt,
        quotes: r.quotes, photos: r.photos, report: r.report, total: total(r), warrantyUntil: r.warrantyUntil, claim: r.claim };
    }
    function newQuote(p, state) {
      var a = Number(p.amount); if (!(a >= 0 && a <= 5000000) || p.amount === '' || p.amount == null) fail('اكتب السعر بالأرقام');
      var w = Number(p.warrantyDays || 0); if (!(w >= 0 && w <= 3650)) fail('مدة الضمان مش مظبوطة');
      return { id: env.token(8), amount: Math.round(a), what: need(p.what, 600, 'الشغل المشمول'), excludes: txt(p.excludes, 400), warrantyDays: Math.round(w), state: state, at: now() };
    }
    function begin(r, who) {
      if (r.status !== 'scheduled') fail('حدد الميعاد والصنايعي الأول');
      if (!r.quotes.some(function (q) { return q.state === 'approved'; })) fail('ماينفعش الشغل يبدأ قبل موافقة العميل على السعر');
      r.status = 'working'; log(r, who, 'الشغل بدأ');
    }
    function finish(r, who) {
      if (r.status !== 'working') fail('الشغل لسه مابدأش');
      if (r.quotes.some(function (q) { return q.state === 'sent' || q.state === 'draft'; })) fail('فيه سعر إضافي لسه مااتردش عليه');
      if (r.kind === 'inspect' && !r.report) fail('املا تقرير المعاينة الأول');
      if (!r.photos.some(function (x) { return x.stage === 'after'; })) fail('ارفع صورة بعد الشغل الأول');
      var d = r.quotes.reduce(function (m, q) { return q.state === 'approved' ? Math.max(m, q.warrantyDays) : m; }, 0);
      r.status = 'done'; r.doneAt = now(); r.warrantyUntil = d ? now() + d * 864e5 : null; if (r.claim) r.claim.open = false;
      log(r, who, 'الشغل خلص');
    }

    var api = {
      info: function () {
        var rv = db.all('reviews').filter(function (x) { return !x.hidden; }).sort(function (a, b) { return b.at - a.at; });
        return { techs: by('techs', 'state', 'active').map(techCard), reviews: rv.slice(0, 60).map(reviewCard), count: rv.length, rating: avg(rv.map(function (x) { return x.service; })), hidden: db.all('reviews').length - rv.length };
      },
      compoundName: function (p) { var c = by('compounds', 'code', key(p.code))[0]; return { name: c && c.state === 'active' ? c.name : '' }; },
      createRequest: function (p) {
        if (txt(p.website)) fail('تعذر الإرسال');
        if (!p.consent) fail('وافق على استخدام بياناتك للرد على الطلب');
        env.limit('req');
        var hk = key(p.homeKey), old = hk ? by('requests', 'homeKey', hk) : [];
        var c = p.compoundCode ? by('compounds', 'code', key(p.compoundCode))[0] : null; if (c && c.state !== 'active') c = null;
        var id; do { id = 'BT' + env.digits(6); } while (by('requests', 'id', id).length);
        var r = { id: id, homeKey: old.length ? hk : env.token(12), kind: pick(p.kind, KINDS, 'نوع الطلب'), service: p.kind === 'inspect' ? 'other' : pick(p.service, SERVICES, 'الخدمة'), name: need(p.name, 60, 'اسمك'), phone: phone(p.phone), abroad: !!p.abroad,
          area: need(p.area, 60, 'المنطقة'), compound: c ? c.name : txt(p.compound, 80), compoundId: c ? c.id : '', common: false, unit: txt(p.unit, 120), desc: need(p.desc, 1200, 'وصف المشكلة'), when: txt(p.when, 80), urgent: !!p.urgent,
          status: 'new', quotes: [], photos: [], log: [], techId: '', visitAt: '', report: null, claim: null, warrantyUntil: null, created: now() };
        (Array.isArray(p.photos) ? p.photos : []).slice(0, 3).forEach(function (d) { addPhoto(r, d, 'before', 'customer'); });
        log(r, 'customer', 'الطلب اتبعت'); save(r); return { id: r.id, homeKey: r.homeKey };
      },
      home: function (p) { return { requests: home(p).sort(function (a, b) { return b.created - a.created; }).map(forHome) }; },
      decide: function (p) {
        var r = one(home(p), p.id), q = r.quotes.filter(function (x) { return x.id === p.quoteId; })[0];
        if (!q || q.state !== 'sent') fail('العرض ده اترد عليه قبل كده');
        if (r.status === 'cancelled' || r.status === 'done') fail('الطلب مقفول');
        q.state = p.ok ? 'approved' : 'rejected'; q.decidedAt = now();
        if (r.status === 'quoted' && !pending(r)) r.status = r.quotes.some(function (x) { return x.state === 'approved'; }) ? 'approved' : 'new';
        log(r, 'customer', (p.ok ? 'وافق على ' : 'رفض ') + q.amount + ' جنيه'); save(r); return forHome(r);
      },
      message: function (p) { var r = one(home(p), p.id); env.limit('msg'); log(r, 'customer', need(p.text, 600, 'الرسالة')); r.log[r.log.length - 1].msg = true; save(r); return forHome(r); },
      cancel: function (p) { var r = one(home(p), p.id); if (['working', 'done', 'cancelled'].indexOf(r.status) >= 0) fail('ماينفعش الإلغاء بعد ما الشغل بدأ. ابعت رسالة'); r.status = 'cancelled'; log(r, 'customer', 'لغى الطلب'); save(r); return forHome(r); },
      claim: function (p) {
        var r = one(home(p), p.id);
        if (r.status !== 'done' || !r.warrantyUntil || r.warrantyUntil < now()) fail('الطلب ده مالوش ضمان ساري');
        if (r.claim && r.claim.open) fail('بلاغ الضمان مفتوح بالفعل');
        r.claim = { text: need(p.text, 600, 'المشكلة'), at: now(), open: true }; log(r, 'customer', 'فتح بلاغ ضمان: ' + r.claim.text); save(r); return forHome(r);
      },
      review: function (p) {
        var r = one(home(p), p.id); if (r.status !== 'done') fail('التقييم بيفتح بعد ما الشغل يخلص');
        if (by('reviews', 'reqId', r.id).length) fail('قيّمت الطلب ده قبل كده');
        var t = db.all('techs').filter(function (x) { return x.id === r.techId; })[0];
        db.put('reviews', { id: env.token(8), reqId: r.id, techId: r.techId, techName: t ? t.publicName : '', name: first(r.name), area: r.area, serviceType: r.kind === 'repair' ? SERVICES[r.service] : KINDS[r.kind],
          service: stars(p.service, 'الخدمة'), tech: stars(p.tech, 'الصنايعي'), onTime: !!p.onTime, priceOk: !!p.priceOk, clean: !!p.clean, text: txt(p.text, 500), hidden: false, at: now() });
        log(r, 'customer', 'قيّم الخدمة'); save(r); return forHome(r);
      },
      joinTech: function (p) {
        if (txt(p.website)) fail('تعذر الإرسال'); if (!p.consent) fail('وافق على استخدام بياناتك'); env.limit('join');
        var n = need(p.name, 60, 'اسمك');
        db.put('techs', { id: env.token(8), key: env.token(12), name: n, publicName: first(n), phone: phone(p.phone), trade: pick(p.trade, SERVICES, 'الصنعة'), areas: need(p.areas, 150, 'المناطق'), years: Math.max(0, Math.min(60, Math.round(Number(p.years) || 0))), about: txt(p.about, 300), state: 'pending', created: now() });
        return { ok: true };
      },
      joinCompound: function (p) {
        if (txt(p.website)) fail('تعذر الإرسال'); if (!p.consent) fail('وافق على استخدام بياناتك'); env.limit('join');
        db.put('compounds', { id: env.token(8), key: env.token(12), code: env.token(6), name: need(p.compound, 80, 'اسم الكومبوند'), area: need(p.area, 60, 'المنطقة'), units: Math.max(0, Math.round(Number(p.units) || 0)), contact: need(p.name, 60, 'اسمك'), phone: phone(p.phone), note: txt(p.note, 400), state: 'pending', created: now() });
        return { ok: true };
      },
      photo: function (p) {
        var ph = db.getPhoto(txt(p.photoId, 20)); if (!ph) fail('الصورة مش موجودة');
        var r = anyReq(ph.reqId);
        if (p.adminKey) admin(p); else if (p.techKey) { if (tech(p).id !== r.techId) fail('مش مسموح'); }
        else if (p.compoundKey) { if (!r.common || compound(p).id !== r.compoundId) fail('مش مسموح'); } else if (key(p.homeKey) !== r.homeKey) fail('مش مسموح');
        return { data: ph.data };
      },

      techHome: function (p) { var t = tech(p); return { me: techCard(t), jobs: by('requests', 'techId', t.id).sort(function (a, b) { return b.updated - a.updated; }).map(forTech) }; },
      techAct: function (p) {
        var t = tech(p), r = one(by('requests', 'techId', t.id), p.id);
        if (['scheduled', 'working'].indexOf(r.status) < 0) fail('الطلب ده مش مفتوح للشغل');
        if (p.act === 'start') begin(r, 'tech'); else if (p.act === 'finish') finish(r, 'tech');
        else if (p.act === 'photo') { addPhoto(r, p.data, p.stage === 'after' ? 'after' : 'before', 'tech'); }
        else if (p.act === 'extra') { r.quotes.push(newQuote(p, 'draft')); log(r, 'tech', 'طلب سعر إضافي للمراجعة'); }
        else if (p.act === 'report') setReport(r, p, 'tech'); else fail('إجراء غير معروف');
        save(r); return forTech(r);
      },

      compoundHome: function (p) {
        var c = compound(p), all = by('requests', 'compoundId', c.id), done = all.filter(function (r) { return r.status === 'done'; });
        var ids = {}; all.forEach(function (r) { ids[r.id] = 1; });
        var rv = db.all('reviews').filter(function (x) { return ids[x.reqId]; }), svc = {};
        all.forEach(function (r) { svc[r.service] = (svc[r.service] || 0) + 1; });
        return { name: c.name, code: c.code, total: all.length, open: all.filter(function (r) { return ['done', 'cancelled'].indexOf(r.status) < 0; }).length, done: done.length,
          hours: avg(done.map(function (r) { return (r.doneAt - r.created) / 36e5; })), rating: avg(rv.map(function (x) { return x.service; })), services: svc,
          common: all.filter(function (r) { return r.common; }).sort(function (a, b) { return b.created - a.created; }).map(forHome) };
      },
      compoundReport: function (p) {
        var c = compound(p); env.limit('req'); var id; do { id = 'BT' + env.digits(6); } while (by('requests', 'id', id).length);
        var r = { id: id, homeKey: env.token(12), kind: 'repair', service: pick(p.service, SERVICES, 'الخدمة'), name: c.contact, phone: c.phone, abroad: false, area: c.area, compound: c.name, compoundId: c.id, common: true, unit: need(p.unit, 120, 'المكان'), desc: need(p.desc, 1200, 'المشكلة'), when: '', urgent: !!p.urgent,
          status: 'new', quotes: [], photos: [], log: [], techId: '', visitAt: '', report: null, claim: null, warrantyUntil: null, created: now() };
        log(r, 'compound', 'بلاغ منطقة مشتركة'); save(r); return { id: id };
      },
      compoundDecide: function (p) { var c = compound(p), r = one(by('requests', 'compoundId', c.id), p.id); if (!r.common) fail('مش مسموح'); return api.decide({ homeKey: r.homeKey, id: r.id, quoteId: p.quoteId, ok: p.ok }); },

      adminAll: function (p) { admin(p); return { requests: db.all('requests').sort(function (a, b) { return b.created - a.created; }), techs: db.all('techs'), compounds: db.all('compounds'), reviews: db.all('reviews').sort(function (a, b) { return b.at - a.at; }) }; },
      adminReq: function (p) {
        admin(p); var r = anyReq(p.id), a = p.act;
        if (a !== 'note' && a !== 'reply' && ['done', 'cancelled'].indexOf(r.status) >= 0 && !(a === 'reopen' && r.claim && r.claim.open)) fail('الطلب مقفول');
        if (a === 'quote') { r.quotes.push(newQuote(p, 'sent')); if (['new', 'approved'].indexOf(r.status) >= 0) r.status = 'quoted'; log(r, 'admin', 'اتبعت عرض سعر'); }
        else if (a === 'sendDraft' || a === 'dropDraft') { var q = r.quotes.filter(function (x) { return x.id === p.quoteId && x.state === 'draft'; })[0]; if (!q) fail('العرض مش موجود'); q.state = a === 'sendDraft' ? 'sent' : 'dropped'; log(r, 'admin', a === 'sendDraft' ? 'اتبعت سعر إضافي للموافقة' : 'السعر الإضافي اترفض من الإدارة'); }
        else if (a === 'assign') {
          if (['approved', 'scheduled'].indexOf(r.status) < 0) fail('لازم العميل يوافق على السعر الأول');
          var t = db.all('techs').filter(function (x) { return x.id === p.techId && x.state === 'active'; })[0]; if (!t) fail('اختار صنايعي مفعّل');
          r.techId = t.id; r.visitAt = need(p.visitAt, 40, 'الميعاد'); r.status = 'scheduled'; log(r, 'admin', 'الميعاد اتحدد مع ' + t.publicName);
        }
        else if (a === 'start') begin(r, 'admin'); else if (a === 'finish') finish(r, 'admin');
        else if (a === 'photo') addPhoto(r, p.data, p.stage === 'after' ? 'after' : 'before', 'admin');
        else if (a === 'report') setReport(r, p, 'admin');
        else if (a === 'reopen') { r.status = 'scheduled'; r.photos.forEach(function (x) { if (x.stage === 'after') x.stage = 'earlier'; }); log(r, 'admin', 'زيارة ضمان من غير تكلفة'); }
        else if (a === 'cancel') { r.status = 'cancelled'; log(r, 'admin', 'الطلب اتلغى: ' + need(p.text, 200, 'السبب')); }
        else if (a === 'reply') log(r, 'admin', need(p.text, 600, 'الرد')); else if (a === 'note') r.adminNote = txt(p.text, 600); else fail('إجراء غير معروف');
        return save(r);
      },
      adminTech: function (p) { admin(p); var t = db.all('techs').filter(function (x) { return x.id === p.id; })[0]; if (!t) fail('مش موجود'); t.state = pick(p.state, { active: 1, pending: 1, stopped: 1 }, 'الحالة'); db.put('techs', t); return t; },
      adminCompound: function (p) { admin(p); var c = db.all('compounds').filter(function (x) { return x.id === p.id; })[0]; if (!c) fail('مش موجود'); c.state = pick(p.state, { active: 1, pending: 1, stopped: 1 }, 'الحالة'); db.put('compounds', c); return c; },
      adminReview: function (p) { admin(p); var x = db.all('reviews').filter(function (y) { return y.id === p.id; })[0]; if (!x) fail('مش موجود'); if (p.reply != null) x.reply = txt(p.reply, 400); if (p.hidden != null) x.hidden = !!p.hidden; db.put('reviews', x); return x; }
    };
    function setReport(r, p, who) {
      if (r.kind !== 'inspect') fail('التقرير لطلبات المعاينة بس'); if (r.status !== 'working') fail('ابدأ المعاينة الأول');
      var items = {}; Object.keys(CHECKS).forEach(function (k) { var i = (p.items || {})[k] || {}; items[k] = { state: pick(i.state, { ok: 1, watch: 1, fix: 1, na: 1 }, 'حالة ' + CHECKS[k]), note: txt(i.note, 200) }; });
      r.report = { items: items, note: txt(p.note, 600), at: now() }; log(r, who, 'تقرير المعاينة جاهز');
    }
    return function (op, p) { if (!Object.prototype.hasOwnProperty.call(api, op)) fail('طلب غير معروف'); return api[op](p || {}); };
  }
  return { create: create, SERVICES: SERVICES, KINDS: KINDS, STATUS: STATUS, CHECKS: CHECKS };
})();

/* Beitak Tamam - Google Sheet storage + web app. Built into Code.gs together with js/core.js (node build.js). */
var TABLES = {
  requests: ['id', 'created', 'status', 'kind', 'service', 'name', 'phone', 'area', 'compound', 'unit', 'desc'],
  techs: ['id', 'created', 'state', 'name', 'phone', 'trade', 'areas'],
  compounds: ['id', 'created', 'state', 'name', 'area', 'units', 'contact', 'phone'],
  reviews: ['id', 'at', 'hidden', 'name', 'service', 'tech', 'text']
};
/* Run once. Creates the sheet and the admin code (kept in the private "Settings" tab). */
function setup() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('SHEET_ID')) return 'already set up';
  var ss = SpreadsheetApp.create('Beitak Tamam Database'), firstTab = ss.getSheets()[0];
  Object.keys(TABLES).forEach(function (t) { var h = TABLES[t].concat(['json']), s = ss.insertSheet(t); s.getRange(1, 1, s.getMaxRows(), h.length).setNumberFormat('@'); s.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold'); s.setFrozenRows(1); });
  var ph = ss.insertSheet('photos'); ph.getRange(1, 1, ph.getMaxRows(), 5).setNumberFormat('@'); ph.getRange(1, 1, 1, 5).setValues([['id', 'reqId', 'p1', 'p2', 'p3']]);
  var k = token_(20); firstTab.setName('Settings'); firstTab.getRange('A1:B1').setNumberFormat('@').setValues([['Admin code', k]]);
  props.setProperties({ SHEET_ID: ss.getId(), ADMIN_KEY: k });
  return ss.getUrl();
}
function token_(n) {
  var A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', out = '';
  while (out.length < n) Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid()).forEach(function (b) { b = b & 255; if (b < 248 && out.length < n) out += A[b % 31]; });
  return out;
}
function safe_(v) { v = v == null ? '' : String(v); return /^[=+\-@']/.test(v) ? "'" + v : v; }
function db_(ss) {
  var cache = {};
  function load(t) {
    if (cache[t]) return cache[t];
    var s = ss.getSheetByName(t), n = s.getLastRow() - 1, col = TABLES[t].length + 1;
    var rows = n > 0 ? s.getRange(2, col, n, 1).getValues().map(function (r) { return r[0] ? JSON.parse(r[0]) : null; }) : [];
    return cache[t] = { s: s, rows: rows };
  }
  return {
    all: function (t) { return load(t).rows.filter(Boolean); },
    put: function (t, o) {
      var c = load(t), i = -1, js = JSON.stringify(o); if (js.length > 49000) { var e = new Error('الطلب بقى كبير، افتح طلب جديد'); e.user = true; throw e; }
      c.rows.forEach(function (r, x) { if (r && r.id === o.id) i = x; }); if (i < 0) { c.rows.push(o); i = c.rows.length - 1; } else c.rows[i] = o;
      if (i + 2 > c.s.getMaxRows()) c.s.insertRowsAfter(c.s.getMaxRows(), 200);
      var vals = TABLES[t].map(function (k) { return safe_((k === 'created' || k === 'at') ? new Date(o[k]).toISOString() : o[k]); }).concat([js]);
      c.s.getRange(i + 2, 1, 1, vals.length).setNumberFormat('@').setValues([vals]);
    },
    putPhoto: function (id, reqId, d) { ss.getSheetByName('photos').appendRow([id, reqId, d.slice(0, 45000), d.slice(45000, 90000), d.slice(90000)]); },
    getPhoto: function (id) {
      if (!id) return null; var s = ss.getSheetByName('photos'), f = s.getRange('A:A').createTextFinder(id).matchEntireCell(true).matchCase(true).findNext(); if (!f || f.getRow() < 2) return null;
      var v = s.getRange(f.getRow(), 1, 1, 5).getValues()[0]; return { reqId: v[1], data: v[2] + v[3] + v[4] };
    }
  };
}
function env_(props) {
  return {
    now: function () { return Date.now(); }, token: token_,
    digits: function (n) { return String(100000 + parseInt(Utilities.getUuid().slice(0, 7), 16) % 900000).slice(0, n); },
    isAdmin: function (k) { var a = props.getProperty('ADMIN_KEY'); return !!a && k.trim().toUpperCase() === a; },
    limit: function (what) {
      var c = CacheService.getScriptCache(), k = what + Math.floor(Date.now() / 36e5), n = Number(c.get(k) || 0), max = { req: 60, msg: 200, join: 40 }[what];
      if (n >= max) { var e = new Error('فيه ضغط على الموقع دلوقتي، جرّب بعد ساعة'); e.user = true; throw e; } c.put(k, String(n + 1), 3700);
    }
  };
}
function doGet() { return out_({ ok: true, data: 'Beitak Tamam API' }); }
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var b = JSON.parse(e.postData.contents), props = PropertiesService.getScriptProperties();
    lock.waitLock(20000);
    var data = BeitCore.create(db_(SpreadsheetApp.openById(props.getProperty('SHEET_ID'))), env_(props))(String(b.op), b.p);
    SpreadsheetApp.flush(); return out_({ ok: true, data: data });
  } catch (x) { if (!x.user) console.error(x); return out_({ ok: false, error: x.user ? x.message : 'حصلت مشكلة عندنا. جرّب تاني بعد شوية' }); }
  finally { lock.releaseLock(); }
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
