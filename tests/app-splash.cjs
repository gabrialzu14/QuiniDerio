const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');
const tsx = read('app/components/AppSplash.tsx'), css = read('app/components/app-splash.css'), page = read('app/page.tsx'), layout = read('app/layout.tsx');

// Neon intro: crest strokes from the vectorized crest, drawn from zero, red→violet→blue tubes, transparent fill.
const crest = JSON.parse(read('app/components/neon-crest.json'));
assert.ok(Array.isArray(crest) && crest.length > 60, 'Crest strokes present');
for (const s of crest) {
  assert.equal(s.length, 6, 'Stroke = [start, duration, width, group, length, points]');
  assert.ok(s[0] >= 0 && s[0] + s[1] <= 4, 'Every line is drawn before the sign switches on');
  assert.ok(s[5].length >= 4 && s[5].length % 2 === 0, 'Polyline points');
}
assert.ok(!crest.some(s => s[3] === 3 && s[2] === 0.6), 'No drawing inside the tree crown');
assert.match(tsx, /addColorStop\(\.04,"#ff2b4e"\)[\s\S]*addColorStop\(\.48,"#c03cff"\)[\s\S]*addColorStop\(\.86,"#2b7bff"\)/, 'Red to blue neon');
assert.doesNotMatch(tsx, /\.arc\(/, 'No white dots at the drawing tips');
assert.match(tsx, /fine glints at the drawing tips/);
assert.match(tsx, /ga=cl\(len\/\(tube\*14\)\)/, 'Lines fade in from nothing, no start dots');

// Wordmark: QUINI bold + DERIO light, white, Montserrat like the Derio Cup, letter by letter.
// Self-hosted official Google Fonts Montserrat (variable 100-900, normal + italic): no fetch at build time.
assert.match(tsx, /import localFont from "next\/font\/local"/);
assert.doesNotMatch(tsx, /next\/font\/google/);
for (const [file, style] of [["Montserrat-latin-var.woff2","normal"],["Montserrat-latin-var-italic.woff2","italic"]]) {
  assert.ok(tsx.includes(`${file}",weight:"100 900",style:"${style}"`), file);
  assert.ok(fs.existsSync(path.join(__dirname, "..", "app", "fonts", file)), file);
}
assert.match(tsx, /"QUINI"\.split\(""\)[\s\S]*<span>\{"DERIO"\.split\(""\)/);
assert.match(css, /\.qdNeonWord b\{[^}]*font-weight:800/);
assert.match(css, /\.qdNeonWord b span\{[^}]*font-weight:300/);
assert.match(css, /\.qdNeonWord\{[^}]*color:#fff/);
assert.match(tsx, /Toca para empezar/);

// Entry: tap at any moment; the app keeps loading behind; fading copy keeps the painted neon.
assert.match(tsx, /className=\{"qdNeonIntro qdSplash"/, 'Global reduced-motion switches still skip the intro');
assert.match(tsx, /export function whenIntroDone\(\)[\s\S]*waiters\.push\(resolve\)/);
assert.match(tsx, /export function releaseSplash\(\)[\s\S]*drawImage\(from,0,0\)[\s\S]*window\.setTimeout\(done,900\)/);
assert.match(page, /whenIntroDone\(\)\.then\(\(\)=>\{if\(off\)return;setSplashMinElapsed\(true\)/);
assert.match(page, /if\(!imagesReady\|\|!hydrated\|\|!splashMinElapsed\)return;if\(!splashCap&&\(dataLoading\|\|!warmReady\)\)return;/);
assert.match(page, /releaseSplash\(\);setShowSplash\(false\)/);
assert.match(css, /prefers-reduced-motion:reduce/);

// First paint: the static launch overlay is the same night colour the intro starts from.
assert.match(layout, /radial-gradient\(circle at 50% 38%,#0d1226,#020308 80%\)/);
assert.match(layout, /body:has\(\.qdSplash\):before\{opacity:0\}/);
assert.ok(!fs.existsSync(path.resolve(__dirname, '../app/splash.css')), 'Old splash styles removed');
console.log('Passed app splash: neon crest drawn from zero, fine glints, QUINIDERIO wordmark, tap to enter, fading copy.');
