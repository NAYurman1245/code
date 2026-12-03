const babel = require('@babel/core'); const fs = require('fs');
const order = ['react.js','icons.jsx','constants.js','cloud.js','ui-components.jsx','styles.js','auth-gate.jsx','landing-page.jsx','finance-tracker.jsx','shift-tracker.jsx','portfolio-tracker.jsx','admin.jsx','app.jsx'];
let bundle = '';
for (const f of order) {
  const src = fs.readFileSync('../src/js/' + f, 'utf8');
  try {
    babel.transformSync(src, { presets: [['@babel/preset-react', { runtime: 'classic' }]], filename: f });
    console.log('OK  ', f);
  } catch (e) { console.log('FAIL', f, e.message.split('\n')[0]); process.exitCode = 1; }
  bundle += '\n// ==== ' + f + '\n' + src;
}
const out = babel.transformSync(bundle, { presets: [['@babel/preset-react', { runtime: 'classic' }]], filename: 'bundle.test.jsx' }).code;
fs.writeFileSync('bundle.test.js', out);
console.log('bundle', out.length);
