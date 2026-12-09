const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');
const tsx = read('app/components/RoundRail.tsx'), css = read('app/globals.css');
const block = css.slice(css.indexOf('/* "Ir a la J10"'), css.indexOf('.pushPrompt .pushOpenChrome{'));
assert.ok(block.length > 500, 'The chip has a single, documented style block');

// One solid action button: "Ir a la J10 →" (no circle, no "Ir" glyph), red while the round is in play.
assert.match(tsx, /`Ir a la J\$\{currentRound\}`/, 'The label says where the button goes');
assert.match(tsx, /className="qdLaunchArrow" aria-hidden="true"><svg viewBox="0 0 24 24"[\s\S]*?<path d="M5 12h13M12\.5 6l6 6-6 6"\/>/, 'The arrow is a vector icon');
assert.match(tsx, /aria-label=\{`Ir a jornada actual, jornada \$\{currentRound\}/, 'The button keeps its accessible name');
assert.match(block, /height:44px!important/, 'Comfortable touch height');
assert.match(block, /border-radius:999px!important/, 'Fully rounded pill');
assert.match(block, /background:var\(--chip\)!important/, 'Solid colour, no gradient');
assert.doesNotMatch(block, /gradient/, 'No gradient anywhere on the button');
assert.match(block, /padding:0 18px 0 20px!important/);
assert.match(block, /\.qdLaunchArrow\{[\s\S]*?border-radius:0!important[\s\S]*?background:none!important/, 'The arrow is loose, not inside a circle');
assert.match(block, /-webkit-text-stroke:0!important/, 'No heavy outlined glyph');
assert.match(block, /\[data-live="true"\]\{--chip:#ff2d48\}/, 'Red while the round is in play');
assert.match(block, /\.qdAdvanceRoundDot\{[\s\S]*?background:#fff!important/, 'White dot on the red button');
assert.match(block, /html\[data-theme="light"\] \.qdRoundJump \.qdAdvanceRound\{/, 'Light theme');
assert.doesNotMatch(css, /Compact, discreet "go to current round"/, 'The old competing block is gone');
console.log('Passed round jump button: solid pill with "Ir a la J10", loose arrow, white live dot, light theme.');
