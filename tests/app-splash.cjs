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
assert.match(tsx, /qd-quini"><span>QUINI<\/span>[\s\S]*qd-de"><span>DE<\/span>[\s\S]*qd-rio"><span>RIO<\/span>/, 'Masked wordmark parts');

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
assert.match(css, /\.qdSplashWordmark>\.qd-quini>span\{animation-delay:\.2s\}[\s\S]*\.qd-de>span\{animation-delay:\.25s\}[\s\S]*\.qd-rio>span\{animation-delay:\.285s\}/, 'Shrinking stagger');
assert.match(css, /\.qdSplashLoader\{[^}]*animation:qdSpFade \.4s ease-out \.9s both/, 'Loader only shows on slow loads');
assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{[\s\S]*\.qdSplashShine\{display:none\}[\s\S]*is-leaving\{animation:qdSpOut \.25s/);
assert.match(css, /html\[data-theme="light"\] \.qdLaunch\.qdSplash\{/);
assert.doesNotMatch(read('app/globals.css') + read('app/sections.css') + read('app/matchday.css'), /qdLaunchEmblem|qdLaunchScan|qdLaunchTrack|qdLaunchWordmark/, 'Old splash rules removed');
console.log('Passed app splash: masked wordmark, clean crest, synced fade-out, late loader, reduced motion, light/dark.');
