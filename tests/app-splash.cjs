const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');
const tsx = read('app/components/AppSplash.tsx'), fontModule = read('app/fonts/montserrat.ts'), css = read('app/components/app-splash.css'), page = read('app/page.tsx'), layout = read('app/layout.tsx');

// Neon intro: crest strokes from the vectorized crest, drawn from zero, red→violet→blue tubes, transparent fill.
const crest = JSON.parse(read('app/components/neon-crest.json'));
assert.ok(Array.isArray(crest) && crest.length >= 40, 'Crest strokes present');
for (const s of crest) {
  assert.equal(s.length, 6, 'Stroke = [start, duration, width, group, length, points]');
  assert.ok(s[0] >= 0 && s[0] + s[1] <= 4, 'Every line is drawn before the sign switches on');
  assert.ok(s[5].length >= 4 && s[5].length % 2 === 0, 'Polyline points');
}
// Church and tree redrawn as clean single tubes; nothing inside the tree crown (old leftover line at y≈470 gone).
assert.ok(!crest.some(s => s[3] === 3 && s[2] === 0.6), 'No drawing inside the tree crown');
const inCrown = s => { const f = s[5]; for (let i = 0; i < f.length; i += 2) if (f[i] > 900 && f[i] < 1230 && f[i+1] > 230 && f[i+1] < 470) return true; return false; };
assert.ok(!crest.some(s => s[3] === 3 && s[5].length < 200 && inCrown(s)), 'No leftover marks inside the crown');
assert.ok(crest.filter(s => s[3] === 2).length <= 20 && crest.filter(s => s[3] === 3).length <= 12, 'Clean tubes, not sketch fragments');
assert.match(tsx, /TUBE:\[number,string\]\[\]=\[\[\.04,"#ff2448"\],\[\.48,"#b833ff"\],\[\.86,"#2470ff"\]\]/, 'Red to blue neon glass');
assert.match(tsx, /CORE:\[number,string\]\[\]=/, 'Pastel body inside the glass');
// Real light: gaussian halos (shadow blur, Safari-safe) at three radii incl. light on the wall, tinted with the tube gradient.
assert.match(tsx, /\{q:\.5,r:3\.2,a:1\.1\},\{q:\.25,r:9,a:\.85\},\{q:\.125,r:26,a:\.6\}/);
assert.match(tsx, /x\.shadowBlur=L\.r\*tw\*b\.s\*k\*L\.q/);
assert.match(tsx, /globalCompositeOperation="source-in"/);
// The glass is drawn over the light (not added on top), so straight lines keep their colour instead of washing out to white.
assert.match(tsx, /ctx\.globalCompositeOperation="source-over";ctx\.globalAlpha=lit;ctx\.drawImage\(tube\.c,0,0\)/);
assert.match(tsx, /pass by pass so where tubes meet the bright cores stay on top/);
assert.doesNotMatch(tsx, /\.arc\(/, 'No white dots at the drawing tips');
assert.match(tsx, /fine glints at the drawing tips/);
assert.match(tsx, /p<1\?cl\(len\/\(tw\*3\)\):1/, 'Lines fade in from nothing, no start dots; finished lines at full light');

// Wordmark: QUINI bold + DERIO light, white light, Montserrat like the Derio Cup; it lights up with the sign's second blink.
// Self-hosted official Google Fonts Montserrat (variable 100-900, normal + italic): no fetch at build time.
assert.match(tsx, /import \{montserrat\} from "\.\.\/fonts\/montserrat"/);
assert.match(fontModule, /import localFont from "next\/font\/local"/);
assert.match(fontModule, /variable:"--font-montserrat"/);
assert.doesNotMatch(tsx + fontModule, /next\/font\/google/);
for (const [file, style] of [["Montserrat-latin-var.woff2","normal"],["Montserrat-latin-var-italic.woff2","italic"]]) {
  assert.ok(fontModule.includes(`./${file}",weight:"100 900",style:"${style}"`), file);
  assert.ok(fs.existsSync(path.join(__dirname, "..", "app", "fonts", file)), file);
}
assert.match(tsx, /<b>QUINI<span>DERIO<\/span><\/b>/);
assert.match(tsx, /WORD_ON=FL_START\+\(FL_END-FL_START\)\*3\/FLICKER\.length/, 'Word starts on the second blink');
assert.match(tsx, /const wordLight=\(t:number\)=>t<WORD_ON\?0:flicker\(t\)/);
assert.match(tsx, /style\.setProperty\("--lit",String\(wordLight\(t\)\)\)/);
assert.match(css, /\.qdNeonWord b\{[^}]*opacity:var\(--lit,0\)[^}]*text-shadow:0 0 \.04em #fff/);
assert.doesNotMatch(css, /qdNeonLetter/, 'No letter-by-letter animation any more');
assert.match(css, /\.qdNeonWord b\{[^}]*font-weight:800/);
assert.match(css, /\.qdNeonWord b span\{[^}]*font-weight:300/);
assert.match(css, /\.qdNeonWord\{[^}]*color:#fff/);
assert.doesNotMatch(tsx, /Toca para empezar/);

// Entry: automatic when the animation ends (a tap still skips ahead); the app keeps loading behind; fading copy keeps the painted neon.
assert.match(tsx, /const fin=DRAW_END\+\.6;/);
assert.match(tsx, /live\.querySelectorAll\("canvas"\)\.forEach/, 'Every canvas (neon and snow) is copied into the fading ghost');
assert.match(tsx, /if\(t<fin\)raf=requestAnimationFrame\(tick\);else finish\(\)/);
assert.match(tsx, /if\(reduce\)auto=window\.setTimeout\(finish,1200\)/);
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
console.log('Passed app splash: neon crest drawn from zero, fine glints, QUINIDERIO in white light on the second blink, automatic entry, fading copy.');
