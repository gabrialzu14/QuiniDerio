const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const context = {exports: {}};
vm.runInNewContext(ts.transpileModule(read('app/lib/farewell-story.ts'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText, context);
const {FAREWELL_STORY: story, FAREWELL_PHOTO_MS: photoMs, nextPhoto, previousPhoto, closeVisible, progressWidths, gestureTarget} = context.exports;

// Content: five photos in the requested order, five seconds each, one song.
assert.equal(story.photos.length, 5);
assert.equal(JSON.stringify(story.photos), JSON.stringify(['/farewell/1.webp', '/farewell/2.webp', '/farewell/5.webp', '/farewell/4.webp', '/farewell/3.webp']), 'Photos keep the requested order (third photo moved to the end)');
story.photos.forEach(src => assert.ok(fs.existsSync(path.join(root, 'public', src)), `${src} exists`));
assert.equal(new Set(story.photos).size, 5, 'Every photo appears once');
assert.ok(fs.existsSync(path.join(root, 'public', story.song)), 'The song is part of the app');
assert.equal(photoMs, 5000, 'Every photo lasts five seconds');
assert.match(story.announcementId, /^farewell-story-2026-11-30-v\d+$/, 'A versioned id: a new version shows the notice again');
assert.match(read('app/components/FarewellStoryPopup.tsx'), /seenValue = \(userId: string\) => story\.announcementId \+ ":" \+ userId/, 'The per-session memory follows the version');
assert.ok(story.announcementId.length >= 1 && story.announcementId.length <= 100, 'Fits the acknowledgement constraint');

// Story rules: advance, loop, go back, close only on the last photo.
assert.equal(nextPhoto(0, 5), 1);
assert.equal(nextPhoto(3, 5), 4);
assert.equal(nextPhoto(4, 5), 4, 'After the last photo the story stays there (the close button remains)');
assert.equal(nextPhoto(4, 5, true), 0, 'Looping is only available when asked for');
assert.equal(previousPhoto(0), 0, 'Cannot go before the first photo');
assert.equal(previousPhoto(3), 2);
assert.equal(JSON.stringify([0, 1, 2, 3, 4].map(i => closeVisible(i, 5))), '[false,false,false,false,true]', 'The close button only exists on the last photo');
assert.equal(JSON.stringify(progressWidths(2, 2500, 5)), '[100,100,50,0,0]', 'One bar per photo: done, filling, empty');
assert.equal(JSON.stringify(progressWidths(0, 99999, 5)), '[100,0,0,0,0]', 'A bar never overflows');
assert.equal(gestureTarget(-120, 4, 120, true, 300, 393), 'next', 'Swipe left goes forward');
assert.equal(gestureTarget(120, 4, 120, true, 100, 393), 'previous', 'Swipe right goes back');
assert.equal(gestureTarget(0, 0, 100, false, 300, 393), 'next', 'Tap on the right goes forward');
assert.equal(gestureTarget(0, 0, 100, false, 60, 393), 'previous', 'Tap on the left goes back');
assert.equal(gestureTarget(0, 0, 600, false, 300, 393), 'stay', 'A long press only pauses');
assert.equal(gestureTarget(10, 90, 100, true, 300, 393), 'stay', 'A vertical drag does nothing');

// Component: message, button, sound on the tap, no way out before the last photo.
const ui = read('app/components/FarewellStory.tsx');
assert.match(ui, /Primero gana la derecha/);
assert.match(ui, /y ahora esto/);
assert.match(ui, /Cuéntame/);
assert.match(ui, /el\.muted = true[\s\S]*?el\.play\(\)/, 'The song is primed silently while the message is shown');
assert.match(ui, /const start = \(\) => \{[\s\S]*?el\.muted = false[\s\S]*?el\.play\(\)/, 'The tap on Cuéntame turns the sound on');
assert.match(ui, /wantSound/, 'A blocked sound is retried on the next touch');
assert.match(ui, /event\.key === "Escape"\) \{event\.preventDefault\(\); return\}/, 'Escape cannot skip the story');
assert.match(ui, /closeVisible\(index, count\)/, 'The close button follows the last-photo rule');
assert.match(ui, /className=\{"qdFwIcon qdFwClose"/);
assert.match(ui, /role="dialog" aria-modal="true"/);
assert.match(ui, /aria-label=\{muted \? "Activar el sonido" : "Silenciar"\}/);
assert.match(ui, /FAREWELL_PHOTO_MS/);
assert.match(ui, /const forward = useCallback\(\(\) => \{if \(live\.current\.index < count - 1\) go\(nextPhoto/, 'Going forward on the last photo does nothing: it never restarts');
assert.match(ui, /live\.current\.elapsed = Math\.min\(FAREWELL_PHOTO_MS, live\.current\.elapsed \+ dt\)/, 'The last bar fills and stays full');
assert.doesNotMatch(ui, /nextPhoto\([^)]*true\)/, 'The story never loops');
assert.doesNotMatch(ui, /autoPlay/, 'No autoplay attribute: sound starts from the tap');

// Popup: one acknowledgement per player, saved on every device, queued behind other dialogs.
const popup = read('app/components/FarewellStoryPopup.tsx');
assert.match(popup, /from\("quini_announcement_acknowledgements"\)[\s\S]*?\.eq\("announcement_id", story\.announcementId\)/);
assert.match(popup, /upsert\(\{user_id: id, announcement_id: story\.announcementId\}, \{onConflict: "user_id,announcement_id", ignoreDuplicates: true\}\)/);
assert.match(popup, /OTHER_DIALOG/);
assert.match(popup, /quiniderio-first-coach-popup-closed/, 'It waits for the other notices');
assert.match(popup, /quiniderio-farewell-popup-closed/);
assert.match(popup, /usePageScrollLock\(open\)/);
assert.match(read('app/page.tsx'), /<SuspendedResultPopup\/><FarewellStoryPopup\/>/, 'Mounted with the other notices');

// Styles: dark and light, above the other notices, reduced motion and transparency.
const css = read('app/components/farewell-story-popup.css');
assert.match(css, /\.qdFwOverlay\{[^}]*z-index:10040/, 'Above the other notices (10030)');
assert.match(css, /\.qdFwStory\{[^}]*z-index:10050/);
assert.match(css, /\[data-theme="light"\] \.qdFwModal/, 'Light theme');
assert.match(css, /clip-path:circle\(var\(--fw-r\) at var\(--fw-x\) var\(--fw-y\)\)/, 'Circular reveal from the button');
assert.match(css, /prefers-reduced-motion:reduce[\s\S]*?\.qdFwStory\{clip-path:none!important/, 'Reduced motion removes the circle');
assert.match(css, /prefers-reduced-motion:reduce[\s\S]*?\.qdFwSlide\.isOn img,\.qdFwSlide\.isFirst\{animation:none!important/, 'Reduced motion removes the zoom');
assert.match(css, /prefers-reduced-motion:reduce[\s\S]*?\.qdFwBars i,\.qdFwTop\{opacity:1!important/, 'Without animations the progress bars and buttons are still visible');
assert.match(read('app/components/FarewellStoryPopup.tsx'), /createPortal\(<FarewellStory/, 'Rendered in the body like the other notices');
const button = css.split('\n').filter(l => /^\.qdFwButton[{:]|^\[data-theme="light"\] \.qdFwButton/.test(l)).join('\n');
assert.doesNotMatch(button, /gradient/, 'The Cuéntame button is a solid colour, not a gradient');
assert.doesNotMatch(css, /qdFwRing|qdFwSheen/, 'No pulsing ring or sheen around the button');
assert.match(css, /\.qdFwButton:focus,\.qdFwButton:focus:not\(:focus-visible\)\{outline:none\}/, 'A pressed or focused button shows no selection ring');
assert.doesNotMatch(ui, /goButton\.current\?\.focus/, 'The button is not auto-focused, so it never looks selected');
assert.match(css, /prefers-reduced-transparency:reduce/);
assert.match(css, /\.qdFwSlide\.isFit\.isOn img\{animation:none\}/, 'The text photo is not zoomed');
console.log('Passed farewell story: content order, loop and close rules, gestures, sound on tap, acknowledgement queue, themes, reduced motion.');
