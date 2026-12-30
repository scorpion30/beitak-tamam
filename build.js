// Joins the shared rules and the Google adapter into backend/Code.gs
const fs = require('fs'), p = f => __dirname + '/' + f;
fs.writeFileSync(p('backend/Code.gs'), fs.readFileSync(p('js/core.js'), 'utf8').replace(/if \(typeof module[^\n]*\n?/, '') + '\n' + fs.readFileSync(p('backend/adapter.gs'), 'utf8'));
