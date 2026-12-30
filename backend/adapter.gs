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
