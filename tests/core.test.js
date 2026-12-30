const test = require('node:test'), A = require('node:assert'), C = require('../js/core.js');
function mk() {
  const T = { requests: [], techs: [], compounds: [], reviews: [] }, P = {}; let t = 1e12, n = 0; const cp = o => JSON.parse(JSON.stringify(o));
  const call = C.create({ all: k => cp(T[k]), put: (k, o) => { const i = T[k].findIndex(x => x.id === o.id); i < 0 ? T[k].push(cp(o)) : T[k][i] = cp(o); }, putPhoto: (id, reqId, data) => P[id] = { reqId, data }, getPhoto: id => P[id] },
    { now: () => t += 1000, token: l => ('K' + String(++n).padStart(l - 1, '0')), digits: () => String(100000 + ++n), isAdmin: k => k === 'adm', limit() {} });
  return { call, T, skip: d => t += d * 864e5 };
}
const IMG = 'data:image/jpeg;base64,AAAA', base = { kind: 'repair', service: 'plumbing', name: 'منى علي', phone: '+971501234567', area: 'التجمع', desc: 'تسريب', consent: true };
function tech(s) { s.call('joinTech', { name: 'فني واحد', phone: '01000000000', trade: 'plumbing', areas: 'التجمع', consent: true }); const t = s.T.techs.at(-1); s.call('adminTech', { adminKey: 'adm', id: t.id, state: 'active' }); return t; }
test('full job: price approval, extra cost, warranty, verified review', () => {
  const s = mk(), t = tech(s), { id, homeKey } = s.call('createRequest', { ...base, photos: [IMG] }), a = (act, x) => s.call('adminReq', { adminKey: 'adm', id, act, ...x }), w = (act, x) => s.call('techAct', { techKey: t.key, id, act, ...x });
  A.throws(() => a('assign', { techId: t.id, visitAt: 'x' }), /يوافق/); A.throws(() => s.call('review', { homeKey, id, service: 5, tech: 5 }), /يخلص/);
  a('quote', { amount: 500, what: 'تغيير خلاط', warrantyDays: 30 }); let h = s.call('home', { homeKey }).requests[0]; A.equal(h.status, 'quoted');
  s.call('decide', { homeKey, id, quoteId: h.quotes[0].id, ok: true }); a('assign', { techId: t.id, visitAt: 'x' }); w('start');
  w('extra', { amount: 100, what: 'محبس' }); A.equal(s.call('home', { homeKey }).requests[0].quotes.length, 1); w('photo', { data: IMG, stage: 'after' }); A.throws(() => w('finish'), /إضافي/);
  const q = s.T.requests[0].quotes[1].id; a('sendDraft', { quoteId: q }); A.throws(() => w('finish'), /إضافي/); s.call('decide', { homeKey, id, quoteId: q, ok: false }); w('finish');
  h = s.call('home', { homeKey }).requests[0]; A.equal(h.total, 500); A.ok(h.warrantyUntil);
  s.call('review', { homeKey, id, service: 4, tech: 5, text: 'تمام' }); A.throws(() => s.call('review', { homeKey, id, service: 4, tech: 5 }), /قبل كده/);
  const i = s.call('info'); A.equal(i.rating, 4); A.equal(i.techs[0].rating, 5); A.ok(!JSON.stringify(i).includes('0100000')); A.ok(!JSON.stringify(i).includes(t.key));
  s.call('claim', { homeKey, id, text: 'رجع يسرب' }); a('reopen'); w('start'); A.throws(() => w('finish'), /صورة/); w('photo', { data: IMG, stage: 'after' }); w('finish'); s.skip(40); A.throws(() => s.call('claim', { homeKey, id, text: 'x' }), /ضمان/);
});
test('privacy: keys, photos, phone only after scheduling', () => {
  const s = mk(), t = tech(s), t2 = tech(s), { id, homeKey } = s.call('createRequest', { ...base, photos: [IMG] }), ph = s.T.requests[0].photos[0].id;
  A.throws(() => s.call('adminAll', {})); A.throws(() => s.call('home', { homeKey: '' })); A.throws(() => s.call('home', {})); A.throws(() => s.call('techHome', {})); A.throws(() => s.call('compoundHome', {}));
  A.throws(() => s.call('photo', { photoId: ph })); A.throws(() => s.call('photo', { photoId: ph, techKey: t2.key })); A.equal(s.call('photo', { photoId: ph, homeKey }).data, IMG);
  A.throws(() => s.call('constructor', {})); A.throws(() => s.call('createRequest', { ...base, phone: '12' })); A.throws(() => s.call('createRequest', { ...base, service: 'toString' }));
  A.throws(() => s.call('createRequest', { ...base, photos: ['data:image/svg+xml;base64,AA'] }));
});
test('inspection needs report; compound sees only common areas', () => {
  const s = mk(), t = tech(s); s.call('joinCompound', { compound: 'النخيل', area: 'أكتوبر', name: 'سامي', phone: '01000000001', units: 100, consent: true }); const c = s.T.compounds[0]; s.call('adminCompound', { adminKey: 'adm', id: c.id, state: 'active' });
  const { id, homeKey } = s.call('createRequest', { ...base, kind: 'inspect', compoundCode: c.code }), a = (act, x) => s.call('adminReq', { adminKey: 'adm', id, act, ...x });
  a('quote', { amount: 0, what: 'معاينة' }); s.call('decide', { homeKey, id, quoteId: s.T.requests[0].quotes[0].id, ok: true }); a('assign', { techId: t.id, visitAt: 'x' }); a('start'); a('photo', { data: IMG, stage: 'after' }); A.throws(() => a('finish'), /تقرير/);
  a('report', { items: Object.fromEntries(Object.keys(C.CHECKS).map(k => [k, { state: 'ok' }])) }); a('finish');
  const r = s.call('compoundReport', { compoundKey: c.key, service: 'electric', unit: 'مدخل 3', desc: 'نور' }), v = s.call('compoundHome', { compoundKey: c.key }); A.equal(v.total, 2); A.equal(v.common.length, 1); A.equal(v.common[0].id, r.id); A.ok(!JSON.stringify(v).includes('971501234567'));
});
