'use strict';
// node test/run.js [name...]  runs test/<name>.test.js (all by default)
const fs = require('fs'); const path = require('path');
(async () => {
  const want = process.argv.slice(2);
  const files = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.js') && (!want.length || want.includes(f.replace('.test.js', '')))).sort();
  let bad = 0;
  for (const f of files) {
    const t0 = Date.now(); console.log('#', f);
    try { await require(path.join(__dirname, f))(); console.log(`PASS ${f} (${Date.now() - t0} ms)`); }
    catch (e) { bad++; console.log(`FAIL ${f}: ${e && e.stack || e}`); }
  }
  console.log(bad ? `${bad} failing` : 'all passed'); process.exit(bad ? 1 : 0);
})();
