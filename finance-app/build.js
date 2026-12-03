// Production build: compiles JSX once (no in-browser Babel => much faster start) and minifies.
//   npm install && npm run build   ->   dist/  (upload this folder to your hosting)
const fs = require("fs"), path = require("path");
const babel = require("@babel/core");
const { minify } = require("terser");

const order = ["react.js","icons.jsx","constants.js","cloud.js","ui-components.jsx","styles.js","auth-gate.jsx",
  "landing-page.jsx","finance-tracker.jsx","shift-tracker.jsx","portfolio-tracker.jsx","admin.jsx","app.jsx"];

(async () => {
  const src = path.join(__dirname, "src"), dist = path.join(__dirname, "dist");
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(path.join(dist, "css"), { recursive: true });

  const bundle = order.map(f => `// ==== ${f}\n` + fs.readFileSync(path.join(src, "js", f), "utf8")).join("\n");
  const compiled = babel.transformSync(bundle, { presets: [["@babel/preset-react", { runtime: "classic" }]], filename: "bundle.jsx" }).code;
  const min = await minify(compiled, { compress: { passes: 2 }, mangle: { toplevel: false }, format: { comments: false } });
  fs.writeFileSync(path.join(dist, "app.js"), min.code);

  // index.html: drop in-browser Babel and the individual script tags, load the single bundle instead
  let html = fs.readFileSync(path.join(src, "index.html"), "utf8");
  html = html.replace(/\s*<script src="https:\/\/unpkg\.com\/@babel\/standalone[^>]*><\/script>/, "");
  html = html.replace(/\s*<script src="js\/firebase-config\.js"><\/script>/, '\n  <script src="firebase-config.js"></script>');
  html = html.replace(/\s*<script type="text\/babel" src="js\/[^"]+"><\/script>/g, "");
  html = html.replace("</body>", '  <script src="app.js"></script>\n</body>');
  fs.writeFileSync(path.join(dist, "index.html"), html);

  fs.copyFileSync(path.join(src, "js", "firebase-config.js"), path.join(dist, "firebase-config.js")); // editable without rebuilding
  fs.copyFileSync(path.join(src, "css", "base.css"), path.join(dist, "css", "base.css"));
  for (const f of ["manifest.json", "logo.png", "logo-192.png"]) fs.copyFileSync(path.join(src, f), path.join(dist, f));
  console.log("dist/ ready:", (min.code.length / 1024).toFixed(0) + " KB app.js");
})();
