const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');
const css = read('app/neon-theme.css'), page = read('app/page.tsx'), layout = read('app/layout.tsx');

// Loaded after the other page styles, dark theme only (light theme keeps its own surfaces).
assert.match(page, /import "\.\/quiniela-visual\.css";\nimport "\.\/neon-theme\.css";/);
const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map(r => r.trim()).filter(r => r.includes('{'));
for (const r of rules) {
  const sel = r.slice(0, r.indexOf('{')).trim();
  if (/^(:root|body|@media|@keyframes|from|to)\b/.test(sel) || /^\s*$/.test(sel)) continue;
  assert.match(sel, /html:not\(\[data-theme="light"\]\)/, 'Neon only in the dark theme: ' + sel.slice(0, 80));
}
// Palette from the intro and the Montserrat display face (defined on body, where next/font puts its variable).
assert.match(css, /--neon-grad:linear-gradient\(100deg,#ff2448 0%,#b833ff 50%,#2470ff 100%\)/);
assert.match(css, /body\{--font-display:var\(--font-montserrat\)/);
assert.match(layout, /montserrat\.variable/);
// Navy, not black: the app keeps its blue page background and the neon surfaces are navy.
assert.doesNotMatch(css, /\.dashboard:after/);
assert.match(css, /--night-0:#061a3b/);
assert.doesNotMatch(css, /#020308|#060914/);
// Header wordmark as in the intro: QUINI heavy, DERIO light, white.
assert.match(css, /\.logo \.qd-quini\{font-weight:800!important\}/);
assert.match(css, /\.logo :is\(\.qd-de,\.qd-rio\)\{font-weight:300!important\}/);
// Inicio: hero in a red→blue tube, one lit main action, one colour per stat, lit active round and nav tab.
assert.match(css, /\.qdHeroSport\{[^}]*var\(--neon-grad\) border-box/);
// Main action «letrero vivo»: navy fill, dim tube edge and a light running around it; still under reduced motion.
assert.match(css, /\.qdHeroSportCta\{[^}]*background:linear-gradient\(180deg,#0b2550,#081d40\)/);
assert.match(css, /\.qdOverviewStat-pot\{--stat:255,36,72\}/);
assert.match(css, /\.qdOverviewStat-leader\{--stat:184,51,255\}/);
assert.match(css, /\.qdOverviewStat-rank\{--stat:36,112,255\}/);
assert.match(css, /\.qdRoundTabs button\.active\{[^}]*box-shadow/);
// Bottom dock (opción A): the indicator is a short neon tube under the active icon, no lit pill.
assert.match(css, /\.navIndicator\{background:transparent!important;border:0!important;box-shadow:none/);
assert.match(css, /\.navIndicator::after\{[^}]*width:26px!important;height:3px!important[^}]*background:var\(--neon-grad\)/);
// Quiniela (opción C, botones cuadrados): 1 red, X violet, 2 blue; the backed team (or the VS on a draw) lights up.
assert.match(css, /\.oneXtwo button\{[^}]*--pick:184,51,255;[^}]*border-radius:14px/);
assert.match(css, /\.oneXtwo button\.pick1\{--pick:255,36,72\}/);
assert.match(css, /\.oneXtwo button\.pick2\{--pick:36,112,255\}/);
// The chosen button is filled with its own colour (1 red, X violet, 2 blue), also while pressing and in the flash.
for(const theme of [css, fs.readFileSync(path.resolve(__dirname,'../app/neon-theme-light.css'),'utf8')]){
 assert.match(theme, /\.oneXtwo button\.active:is\(\.pick1,\.pickX,\.pick2\)\{[^}]*background:linear-gradient\([^;]*,rgb\(var\(--pick\)\)!important/);
 assert.match(theme, /\.oneXtwo button:not\(:disabled\):active\{[^}]*background:rgba\(var\(--pick\)/);
}
{const q=fs.readFileSync(path.resolve(__dirname,'../app/quiniela-visual.css'),'utf8');
 assert.match(q, /button\.pick1\{--qd-glow:rgba\(255,36,72,/);assert.match(q, /button\.pickX\{--qd-glow:rgba\(184,51,255,/);assert.match(q, /button\.pick2\{--qd-glow:rgba\(36,112,255,/);}
assert.doesNotMatch(css, /\.oneXtwo button[^{]*\{[^}]*border-radius:50%/);
// The chosen pick keeps white text (older rules paint the X dark with -webkit-text-fill-color).
assert.match(css, /\.oneXtwo button\.active:is\(\.pick1,\.pickX,\.pick2\) b\{color:#fff!important;-webkit-text-fill-color:#fff!important/);
// Confirm button is the same «letrero vivo», only when it can be pressed, and still under reduced motion.
assert.match(css, /\.savePrediction:disabled \.qdRunLight\{display:none\}/);
// Pronósticos (opción D): light-board score, two-column picks in Quiniela colours, hits lit, misses off.
assert.match(css, /\.matchRivalsCard \.matchRivalsFixture\{[^}]*background:#030c1f/);
assert.match(css, /\.matchRivalsCard \.matchRivalsPlayers \.pickResult\.hasPick\.pick1\{--pick:255,36,72\}/);
assert.match(css, /\.matchRivalsCard \.matchRivalsPlayers \.pickResult\.hasPick\.pick2\{--pick:36,112,255\}/);
assert.match(css, /li:has\(\.pickResult\.predictionCorrect\)\{border-color:rgba\(43,245,180/);
assert.match(css, /li:has\(\.pickResult\.resultKnown:not\(\.predictionCorrect\)\)\{opacity:\.42/);
assert.match(css, /\.qdRoundTrack>button\.active\{[^}]*box-shadow/);
// Each trend label sits under its own bar segment (same width) and is left out when nobody chose it.
const voteTrend = fs.readFileSync(path.join(__dirname, '..', 'app', 'components', 'VoteTrend.tsx'), 'utf8');
assert.match(voteTrend, /percent>0&&<i key=\{index\}/);
assert.match(voteTrend, /percent>0&&<span[^>]*className=\{"qdVoteLabel qdVoteLabel"\+index\} style=\{\{width:percent\+"%"\}\}/);
assert.match(fs.readFileSync(path.join(__dirname, '..', 'app', 'engagement.css'), 'utf8'), /\.qdVoteLegend\{display:flex;/);
// Clasificación (modelo A): zone tube on the left of each row, leader in the neon frame, your row violet.
assert.match(css, /\.rankingRowButton\.rankingRowButton\.rankingRowButton\.rankingRowButton:is\(\.rankingLower,\.rankingPotFirst\)\{--z:255,36,72\}/);
assert.match(css, /\.rankingRowButton\.rankingRowButton\.rankingRowButton\.rankingRowButton::after\{[^}]*background:rgb\(var\(--z\)\)/);
assert.match(css, /\.rankingRowButton\.rankingRowButton\.rankingRowButton\.rankingRowButton\.rankingLeader\{[^}]*var\(--neon-grad\) border-box/);
assert.match(css, /\.rankingRowButton\.rankingRowButton\.rankingRowButton\.rankingRowButton\.rankingSelf\{[^}]*rgba\(184,51,255,\.7\)/);
assert.match(css, /\.rankingTabs button\.active\{[^}]*var\(--neon-grad\) border-box/);
// Mi cuenta (option D): profile row without a card, cardless lists with thin lines and glowing icons.
assert.match(css, /\.porraAccount\.porraAccount \.accountProfileCard\{[^}]*grid-template-columns:52px minmax\(0,1fr\)[^}]*background:transparent!important/);
assert.match(css, /\.porraAccount\.porraAccount \.accountIdentity\{display:contents!important\}/);
assert.match(css, /\.porraAccount\.porraAccount \.accountList\{background:transparent!important;border:0!important/);
assert.match(css, /\.porraAccount\.porraAccount :is\(\.accountList>button>span,\.settingIcon\)\{[^}]*filter:drop-shadow\(0 0 5px rgba\(var\(--c\),\.8\)\)/);
assert.match(css, /\.porraAccount\.porraAccount \.accountList>button\.deleteAccount\{--c:255,36,72\}/);
assert.match(css, /\.porraAccount\.porraAccount \.switch\.on\{[^}]*rgba\(43,245,180/);
assert.match(css, /\.porraAccount\.porraAccount \.segmented button\.active\{[^}]*rgba\(36,112,255,\.55\)/);
// Player sheet and photo (option A): neon card, pick colours by 1/X/2, hits green, photo halo.
assert.match(css, /\.playerStatsModal\.playerStatsModal\{[^}]*var\(--neon-grad\) border-box/);
assert.match(css, /\.qdPlayerRoundModal\.qdPlayerRoundModal \.qdCompactPick\.pick1\{--p:255,36,72\}/);
assert.match(css, /\.qdPlayerRoundModal\.qdPlayerRoundModal \.qdPlayerCompactMatch\.correct\{[^}]*rgba\(43,245,180,\.55\)/);
assert.match(css, /\.qdPlayerRoundModal\.qdPlayerRoundModal \.qdPlayerStatAverage\{--c:184,51,255\}/);
assert.match(css, /\.qdAvatarZoom img\{[^}]*rgba\(255,36,72,\.7\)[^}]*rgba\(36,112,255,\.7\)/);
const sheet = fs.readFileSync(path.join(__dirname, '..', 'app', 'components', 'PlayerRoundSheet.tsx'), 'utf8');
assert.match(sheet, /"qdPlayerPick qdCompactPick pick"\+\(pick\|\|"None"\)/);
// Windows, photo crop, sign-in, season setup and season stickers share the neon card and the neon-tube main action.
assert.match(css, /:is\(\.detailSheet,\.avatarCropModal,\.roundPendingModal,\.assistantPredictionModal\)\{[^}]*var\(--neon-grad\) border-box/);
assert.match(css, /:is\(\.nameEditor>button,\.avatarCropActions \.primary,[^)]*\.authContinue[^)]*\)\{[^}]*box-shadow:var\(--glow-tube\)/);
assert.doesNotMatch(css.slice(css.indexOf('Ventanas (Mi cuenta')), /#16d96b/);
assert.match(css, /\.authForm\{[^}]*var\(--neon-grad\) border-box/);
assert.match(css, /\.authTabs button\.active\{[^}]*rgba\(36,112,255,\.55\)/);
assert.match(css, /\.predictionsPage \.teamSticker \.stickerPhoto\{[^}]*box-shadow:none/); // sin aro morado en los cromos
assert.match(css, /\.progressTrack i\{background:var\(--neon-grad\)/);
// Notices, loose buttons and loading states: glass toasts with a green edge, blue-glow buttons, tube actions.
assert.match(css, /:is\(\.qdSaveToast,\.submitSuccessToast,\.gameToast\)\{[^}]*rgba\(43,245,180,\.75\)/);
assert.match(css, /\.offlineBanner\{[^}]*rgba\(255,36,72,\.65\)/);
assert.match(css, /\.qdLoadingLine\{background:var\(--neon-grad\)/);
assert.match(css, /\.assistantPredictionField button\.active\{[^}]*rgba\(36,112,255,\.55\)/);
assert.match(css, /\.pushPrompt\{[^}]*var\(--neon-grad\) border-box/);
assert.match(css, /:is\(\.pushPrompt>button:not\(\.later\),\.pushPrompt \.pushOpenChrome\)\{[^}]*box-shadow:var\(--glow-tube\)/);
assert.match(css, /\.qdRoundJump \.qdAdvanceRound\[data-live="true"\]\{--g:255,36,72\}/);
// Round recap and event windows: neon card and neon-tube action.
assert.match(css, /:is\(\.qdRecapModal,\.qdCoachModal,\.qdFirstCoachModal,\.qdResultModal,\.qdFwModal,\.qdIbarluPopup,\.qdPlenoPopup\)\{[^}]*var\(--neon-grad\) border-box/);
assert.match(css, /:is\(\.qdCoachAction,\.qdFirstCoachAction,[^)]*\.qdPlenoBtn[^)]*\)\{[^}]*box-shadow:var\(--glow-tube\)/);
assert.match(css, /\.qdRecapProgress i\{background:var\(--neon-grad\)/);
// Admin panel: night tokens, tube primary action, blue-glow active states.
assert.match(css, /body\.qdModern\.qdModern \.adm\{--ad-bg:#061a3b;[^}]*--ad-accent:#2470ff/);
assert.match(css, /\.adm :is\(\.adminPrimary,\.admBtnPrimary,\.fedImportActions \.primary\)\{[^}]*box-shadow:var\(--glow-tube\)/);
assert.match(css, /\.adm :is\(\.admRounds button\.is-on,\.admTabs button\.is-on\)\{[^}]*rgba\(36,112,255,\.55\)/);
const adminPage = fs.readFileSync(path.join(__dirname, '..', 'app', 'admin', 'page.tsx'), 'utf8');
assert.match(adminPage, /import "\.\.\/neon-theme\.css";/);
// The main buttons keep a still neon tube: no moving light.
assert.doesNotMatch(css, /qdRunLightDash|@keyframes qdRunLight/);
const runLight = fs.readFileSync(path.join(__dirname, '..', 'app', 'components', 'RunLight.tsx'), 'utf8');
assert.match(fs.readFileSync(path.join(__dirname, '..', 'app', 'components', 'HomeSummary.tsx'), 'utf8'), /<RunLight id="qdRunLightHome"\/>/);
assert.match(fs.readFileSync(path.join(__dirname, '..', 'app', 'page.tsx'), 'utf8'), /<RunLight id="qdRunLightSave"\/>/);
// Picking 1 or 2 leaves no coloured shadow behind the crests.
assert.match(css, /:has\(\.oneXtwo \.active\.pick1\) \.versus>div:first-child \.crestBox img,/);
assert.match(css, /:has\(\.oneXtwo \.active\.pick2\) \.versus>div:last-child \.crestBox img\{filter/);
assert.doesNotMatch(css, /:has\(\.oneXtwo \.active:is\(/);
assert.match(css, /:has\(\.oneXtwo \.active\.pick1\)\{--qdPickGlow:255,36,72\}/);
assert.match(css, /:has\(\.oneXtwo \.active\.pickX\)\{--qdPickGlow:184,51,255\}/);
assert.match(css, /:has\(\.oneXtwo \.active\.pick2\)\{--qdPickGlow:36,112,255\}/);
assert.match(css, /:has\(\.oneXtwo \.active\.pickX\) \.versus>strong\{border-color:rgba\(var\(--qdPickGlow\),\.95\)/);
// Text stays white: no neon-coloured body text.
assert.doesNotMatch(css, /[^-]color:var\(--neon-(red|violet|blue)\)/);
assert.match(css, /\.predictionsPage \.rivalPredictionBlock\{background:transparent!important;box-shadow:none!important\}/);
assert.match(css, /\.rankingMissingTag\{font-family:var\(--font-display\)/);
console.log('Passed neon theme: dark-only, intro palette, Montserrat headings, Inicio, Quiniela, Pronósticos, Clasificación, Mi cuenta, the player sheet, windows, sign-in, season stickers, notices, event windows and the admin panel lit with restraint.');
