const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');
const tsx = read('app/components/RoundRail.tsx'), css = read('app/globals.css');
const block = css.slice(css.indexOf('/* "Ir a la jornada actual"'), css.indexOf('.pushPrompt .pushOpenChrome{'));
assert.ok(block.length > 500, 'The chip has a single, documented style block');

// One pill: text + a circle with a vector arrow (no "Ir" text), same margin on every side of the circle.
assert.doesNotMatch(tsx, /className="qdLaunchArrow"[^>]*>Ir</, 'The arrow is not the text "Ir"');
assert.match(tsx, /className="qdLaunchArrow" aria-hidden="true"><svg viewBox="0 0 24 24"[\s\S]*?<path d="M5 12h13M12\.5 6l6 6-6 6"\/>/, 'The arrow is a vector icon');
assert.match(tsx, /aria-label=\{`Ir a jornada actual, jornada \$\{currentRound\}/, 'The button keeps its accessible name');
assert.match(block, /height:36px!important/, 'Pill height');
assert.match(block, /border-radius:999px!important/, 'Fully rounded pill');
assert.match(block, /padding:0 4px 0 14px!important/, 'The circle sits 4 px from the right edge');
assert.match(block, /\.qdLaunchArrow\{[\s\S]*?width:28px!important[\s\S]*?height:28px!important[\s\S]*?border-radius:50%!important/, 'A 28 px circle: (36 - 2 border - 28) / 2 = 3 px above, below and (with the 4 px padding minus the border) to the right');
assert.match(block, /-webkit-text-stroke:0!important/, 'No heavy outlined glyph');
assert.match(block, /\[data-live="true"\]\{--chip:#ff2d48\}/, 'Red while the round is in play');
assert.match(block, /html\[data-theme="light"\] \.qdRoundJump \.qdAdvanceRound\{/, 'Light theme');
assert.doesNotMatch(css, /Compact, discreet "go to current round"/, 'The old competing block is gone');
console.log('Passed round jump chip: single pill, centred circular arrow, vector icon, live colour, light theme.');
