const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const { build, contrast, PAGE } = require('../scripts/neon-light.cjs');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

const light = read('app/neon-theme-light.css');
// The generated file is up to date with the dark neon theme.
assert.strictEqual(light, build(read('app/neon-theme.css')), 'Run node scripts/neon-light.cjs to regenerate app/neon-theme-light.css');
assert.doesNotMatch(light, /html:not\(\[data-theme="light"\]\)/);
assert.match(light, /^html\[data-theme="light"\]\{/m);
// Night photo cards keep their dark colours and variables.
assert.match(light, /:is\(\.qdOverviewFeature\.qdHeroSport,\.qdHeroSportCta,\.matchCard\.qdStadiumMatch\)\{[^}]*--night-0:#061a3b/);
// Every text colour the generator writes reads on the light page (WCAG AA), except near-white text kept on night cards.
const hex = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
let checked = 0;
for (const rule of light.match(/[^{}]+\{[^{}]*\}/g)) {
  if (/qdHeroSport|qdStadiumMatch|stickerPhoto/.test(rule)) continue;
  for (const m of rule.matchAll(/(?:^|[;{\s])color:\s*#([0-9a-f]{6})/gi)) {
    const rgb = hex(m[1]);
    if (rgb.every(v => v > 225)) continue; // white on a neon fill
    checked++;
    assert.ok(contrast(rgb, PAGE) >= 4.5, `Low contrast #${m[1]} in ${rule.slice(0, 120)}`);
  }
}
assert.ok(checked > 50, 'expected many text colours to be checked');

const extra = read('app/neon-theme-light-extra.css');
assert.match(extra, /\.qdScopeSwitch\{--sw-on:#0c1745\}/);
assert.match(extra, /:is\(\.qdSaveToast,\.submitSuccessToast,\.gameToast\)/);
assert.match(extra, /\.seasonHead\{background:linear-gradient/);
for (const f of ['app/page.tsx', 'app/admin/page.tsx']) {
  const src = read(f);
  assert.ok(src.indexOf('neon-theme.css') < src.indexOf('neon-theme-light.css') && src.indexOf('neon-theme-light.css') < src.indexOf('neon-theme-light-extra.css'), f + ' loads dark, light, then extra');
}
// Round rail: glow room instead of a clipping box, edges faded with a mask.
const motion = read('app/dynamic-motion.css');
assert.match(motion, /\.qdRoundNavigator\{position:relative;min-width:0;max-width:100%;overflow:visible;display:flow-root\}/);
assert.match(motion, /mask-image:linear-gradient\(90deg,transparent 0,#000 10px/);
assert.match(motion, /\.qdRoundNavigator::after\{content:none!important\}/);
assert.match(extra, /nav.liquidNav.qdMotionNav.qdMotionNav .navIndicator\{background:transparent!important;background-image:none!important/);
assert.match(motion, /\.qdRoundJump\{overflow:visible;/);
// The pill keeps "is-entering" for as long as it is shown, so it must never clip its own glow.
assert.doesNotMatch(motion, /\.qdRoundJump[^{}]*\{[^}]*overflow:hidden/);
assert.match(motion, /\.qdRoundJump\.is-leaving\{clip-path:inset\(-24px -24px -6px -24px\)\}/);
console.log('Passed neon light theme: generated from the dark neon theme, readable text, night photo cards, hand-tuned extras and an unclipped round rail.');
