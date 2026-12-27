// Wrapped navideño: puntuación simulada, desempates y reglas de diseño que ya se pidieron.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), ts = require("typescript");
const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const load = f => {
  const mod = {exports: {}}, local = n => n.startsWith(".") ? load(path.posix.join(path.posix.dirname(f), n) + ".ts") : require(n);
  new Function("module", "exports", "require", ts.transpileModule(read(f), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText)(mod, mod.exports, local);
  return mod.exports;
};
const {WRAPPED_TEAM_SIZE, rankScores} = load("app/lib/wrapped.ts");

// Los equipos de cada liga coinciden con los de las predicciones de la app.
const page = read("app/page.tsx"), story = read("app/components/WrappedStory.tsx"), scenes = read("app/components/WrappedScenes.tsx"), cover = read("app/components/WrappedCover.tsx"), css = read("app/components/wrapped-story.css");
const teams = JSON.parse(story.match(/const TEAMS = (\[[^\]]+\])/)[1]);
assert.deepEqual([...teams].sort(), Object.keys(WRAPPED_TEAM_SIZE).sort());
for (const [team, size] of Object.entries(WRAPPED_TEAM_SIZE)) assert.match(page, new RegExp(`name:"${team}",[^}]*?max:${size}\\b`), `${team}: ${size} equipos`);

// Empates: mismo puesto y el siguiente se salta.
assert.deepEqual(rankScores([{t: 3}, {t: 9}, {t: 9}, {t: 1}].map((s, i) => ({...s, player: {userId: String(i), name: "J" + i}})), s => s.t).map(s => s.rank), [1, 1, 3, 4]);

// Sin confeti, sin punto blanco de pulsación y sin blur animado de pantalla completa.
for (const src of [story, scenes, cover, css]) assert.doesNotMatch(src, /confet|qdWrTap|qdWrBurst/i);
assert.match(cover, /Navideño 🎄🎁/);
assert.match(scenes, /Comparativa[^<]*<?[^<]*y tarjetas/);

// Todas las animaciones usadas existen, y ninguna mueve propiedades que recolocan la página.
const frames = new Set([...css.matchAll(/@keyframes (\w+)/g)].map(m => m[1]));
for (const [, name] of css.matchAll(/animation:(qdWr\w+)/g)) assert.ok(frames.has(name), `falta @keyframes ${name}`);
for (const [, body] of css.matchAll(/@keyframes \w+\{((?:[^{}]*\{[^{}]*\})+)\}/g)) assert.doesNotMatch(body, /[;{](?:width|height|top|left|margin|padding)[:-]/);

// La respuesta dada no se queda encima del resultado con «reducir movimiento».
assert.match(css, /\.qdWrCards \.qdWrSaid\{opacity:0/);
// Mantener pulsado lo para todo; el botón de Inicio conserva su estilo.
assert.match(css, /\.isHeld \*\{animation-play-state:paused!important\}/);
assert.match(css, /\.qdWrHomeButton/);
// El lazo no pesa más que una foto pequeña.
assert.ok(fs.statSync(path.join(__dirname, "../app/components/wrapped/lazo.webp")).size < 90_000);
console.log("wrapped ok");
