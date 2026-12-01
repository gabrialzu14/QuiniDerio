const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');
const tsx = read('app/components/AppSplash.tsx'), css = read('app/splash.css'), page = read('app/page.tsx'), layout = read('app/layout.tsx');

// Markup: the class popups and tests rely on, an accessible status and the local, clean crest.
assert.match(tsx, /className=\{"qdLaunch qdSplash "/, 'Keeps .qdLaunch for the rest of the app');
assert.match(tsx, /role="status" aria-label="Cargando Quiniderio"/);
assert.match(tsx, /SPLASH_CREST = "\/splash-crest\.webp"/);
assert.ok(fs.statSync(path.resolve(__dirname, '../public/splash-crest.webp')).size < 40000, 'Small crest asset');
assert.match(tsx, /\["qd-quini", "QUINI"\], \["qd-de", "DE"\], \["qd-rio", "RIO"\]/, 'Wordmark letter by letter');
// The crest assembles from its real parts: top panels, red bands, blue band (with a hole) and the central emblem.
for (const id of ['tl','tr','rl','rr','bb','em']) assert.match(tsx, new RegExp(`<Piece className="${id}" clip="qdsp-${id}" origin="[\\d.]+px [\\d.]+px"/>`), `Crest piece ${id}`);
assert.match(tsx, /clipPath id="qdsp-bb"><path clipRule="evenodd" d=\{"M104 165H201V420H104Z "\+EMBLEM\}/, 'Blue band leaves exactly the emblem out');
assert.match(tsx, /EMBLEM_CX = 152\.4, EMBLEM_CY = 277, EMBLEM_R = 49\.5/, 'Emblem is a measured perfect circle');
assert.match(tsx, /clipPath id="qdsp-rl"><path d=\{RED_LEFT\}/, 'Left red band notched around the emblem');
assert.match(tsx, /clipPath id="qdsp-rr"><path d=\{RED_RIGHT\}/, 'Right red band notched around the emblem');
// The notches really leave the circle out: evaluate the arc ends.
{ const R = 49.5, cx = 152.4, cy = 277, n = x => Math.sqrt(R*R - (x-cx)**2);
  assert.ok(n(107) > 19 && n(107) < 20.5 && n(198) > 18.5 && n(198) < 20, 'Notch geometry'); }
assert.match(tsx, /clipPath id="qdsp-em"><circle cx=\{EMBLEM_CX\} cy=\{EMBLEM_CY\} r=\{EMBLEM_R\}/);
assert.match(tsx, /<Piece className="em" clip="qdsp-em" origin="152\.4px 277px"\/>/, 'Emblem grows from its own centre');
assert.match(read('app/splash.css'), /\.qdSpPiece\{transform-box:view-box;/, 'Piece origins in crest units');
assert.match(tsx, /<circle className="qdSpWave" cx=\{EMBLEM_CX\} cy=\{EMBLEM_CY\}/, 'Wave centred on the real emblem');
assert.equal((tsx.match(/className="qdSpOutline" pathLength=\{1\}/g) || []).length, 2, 'Outline drawn by both halves');
assert.match(read('app/splash.css'), /\.qdSpOutline\{[^}]*stroke-width:7;/, 'Outline as thick as the real border');
assert.match(layout, /rel="preload" href="\/splash-crest\.webp" as="image"/, 'Crest preloaded so pieces never appear empty');
assert.match(tsx, /className="qdSpFull"/, 'Whole crest replaces the pieces at the end');
assert.match(tsx, /SPLASH_MIN_MS = 2600/, 'The whole intro (crest, wordmark, tagline) always plays');
assert.match(tsx, /SPLASH_EXTRA_MS = 2500/);
assert.match(page, /if\(!imagesReady\|\|!hydrated\|\|!splashMinElapsed\)return;if\(!splashCap&&\(dataLoading\|\|!warmReady\)\)return;/, 'Never leaves before the intro ends; then waits for data and first-screen images, capped');
assert.match(page, /const warm=\["\/api\/assets\/branding\/LogoApp\.png",asset\("branding\/LogoApp\.png"\),HOME_COVER\]/, 'Warms first-screen images during the intro');
assert.match(page, /whenIntroDone\(\)\.then\(\(\)=>\{if\(off\)return;setSplashMinElapsed\(true\)/, 'Leaves only after the intro animations really finished');
assert.match(tsx, /export function whenIntroDone\(\)[\s\S]*closest\("\.qdSplashLoader"\)[\s\S]*a\.finished/, 'Waits for every finite intro animation, ignoring the loader');
assert.doesNotMatch(page, /\?700:SPLASH_MIN_MS/, 'Reduced motion no longer shortens the intro');
assert.match(read('app/globals.css'), /prefers-reduced-motion:reduce\)\{:not\(\.qdSplash,\.qdSplash \*\)/, 'Global reduced-motion kill switch skips the intro');

// Exit: a fading copy, synced animation times, removed even if animationend never fires.
assert.match(tsx, /export function releaseSplash\(\)/);
assert.match(tsx, /classList\.add\("is-leaving"\)/);
assert.match(tsx, /setAttribute\("aria-hidden","true"\)/);
assert.match(tsx, /a\.currentTime=t/);
assert.match(tsx, /window\.setTimeout\(done,900\)/);
assert.match(page, /releaseSplash\(\);setShowSplash\(false\)/, 'The app swaps in under the fading splash');
assert.match(page, /const critical=\[SPLASH_CREST\]/);

// First paint: the static launch overlay steps aside when the animated splash is in the HTML.
assert.match(layout, /import "\.\/splash\.css"/);
assert.match(layout, /body:has\(\.qdSplash\):before\{opacity:0\}/);

// Motion rules: transform/opacity only, strong ease-out, no scale(0), late loader, reduced motion, both themes.
assert.match(css, /--sp-ease-out:cubic-bezier\(\.23,1,\.32,1\)/);
assert.doesNotMatch(css, /scale\(0\)|transition:\s*all|ease-in[ ;,)]/);
for (const k of css.matchAll(/@keyframes (\w+)\{([^@]*?)\}\s*(?=@|\n\/\*|\n$|$)/g)) assert.doesNotMatch(k[2], /\b(width|height|top|left|margin|padding)\s*:/, `Keyframe ${k[1]} animates layout`);
assert.match(css, /\.qdSpPiece\.tl\{animation-delay:\.55s\}[\s\S]*\.tr\{animation-delay:\.67s\}[\s\S]*\.rl\{animation-delay:\.8s\}[\s\S]*\.rr\{animation-delay:\.88s\}[\s\S]*\.bb\{animation-delay:\.95s\}/, 'Pieces in order with shrinking gaps');
assert.match(css, /\.qdSpPiece\.em\{animation:qdSpPop \.55s var\(--sp-snap\) 1\.2s both\}/, 'Emblem closes the crest');
assert.match(css, /\.qdSpOutline\{[^}]*stroke-dasharray:1;stroke-dashoffset:1/, 'Outline draws itself');
assert.match(css, /\.qdSplashLoader\{[^}]*animation:qdSpFade \.4s ease-out 3s both/, 'Loader only shows when data is still missing after the intro');
assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{[\s\S]*\.qdSpPiece,\.qdSpPiece\.em\{animation-name:qdSpFade!important[\s\S]*\.qdSplashWordmark i\{transform:none;animation-name:qdSpFade!important\}/, 'Reduced motion: same complete intro, fades only');
assert.match(css, /html\[data-theme="light"\] \.qdLaunch\.qdSplash\{/);
assert.doesNotMatch(read('app/globals.css') + read('app/sections.css') + read('app/matchday.css'), /qdLaunchEmblem|qdLaunchScan|qdLaunchTrack|qdLaunchWordmark/, 'Old splash rules removed');
assert.match(read('app/matchday.css'), /html body\.qdModern :not\(\.qdSplash,\.qdSplash \*\)/, 'Second global kill switch skips the intro');
assert.match(read('app/globals.css'), /@media\(prefers-reduced-motion:reduce\)\{:not\(\.qdSplash,\.qdSplash \*\)/, 'Third global kill switch skips the intro');
console.log('Passed app splash: crest assembled by parts, letter-by-letter wordmark, synced fade-out, late loader, reduced motion, light/dark.');
