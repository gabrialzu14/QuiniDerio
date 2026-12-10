#!/usr/bin/env node
/*
 * Builds app/neon-theme-light.css from app/neon-theme.css.
 * The light theme keeps the same neon design (tubes, red → violet → blue, Montserrat) on white and pale-blue surfaces:
 *  - dark navy surfaces become pale surfaces, light text becomes navy text;
 *  - neon colours keep their hue; as text they are darkened until they read on white (WCAG AA, 4.5:1);
 *  - glows stay, softer; dark drop shadows become light navy shadows.
 * Hand-tuned rules for the light theme live in app/neon-theme-light-extra.css (loaded after this file).
 * Run: node scripts/neon-light.cjs   (tests/neon-theme-light.cjs checks the output is up to date)
 */
const fs = require("fs");
const path = require("path");

const DARK = 'html:not([data-theme="light"])';
const LIGHT = 'html[data-theme="light"]';
const PAGE = [242, 246, 253]; // light page background, used for contrast checks
/* Photo cards (Inicio's stadium hero and Quiniela's match cards) stay as night scenes in both themes. */
const KEEP_DARK = /qdHeroSport|qdStadiumMatch|stickerPhoto/;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > .5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToRgb([h, s, l]) {
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)].map(v => Math.round(v * 255));
}
const lum = rgb => { const c = rgb.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
function readable(hsl, min = 4.5) {
  let [h, s, l] = hsl;
  while (l > .05 && contrast(hslToRgb([h, s, l]), PAGE) < min) l -= .01;
  return [h, s, l];
}

/* role: text | surface | shadow | textShadow */
function mapColor(rgb, a, role) {
  const [h, s, l] = rgbToHsl(rgb);
  const white = s < .2 && l > .9;
  if (role === "text") {
    if (l > .6) return [hslToRgb(readable([h, Math.min(s, .7), clamp(.14 + (1 - l) * .9, .14, .42)])), a];
    if (l < .3) return [hslToRgb([h, Math.min(s, .5), .9]), a]; // rare: dark text on a neon fill
    return [hslToRgb(readable([h, s, l])), a];
  }
  if (role === "shadow" || role === "textShadow") {
    const k = role === "textShadow" ? .4 : .7;
    if (l < .25) return [[20, 45, 100], +(a * .3).toFixed(3)];
    if (white) return [rgb, +(a * .6).toFixed(3)];
    if (l > .65) return [hslToRgb([h, s, l - .2]), +(a * .8 * k / .7).toFixed(3)];
    return [rgb, +(a * k).toFixed(3)];
  }
  // surface: backgrounds, borders, outlines, strokes
  if (l < .35) return [hslToRgb([h, s * .7, .975 - l * .3]), a];
  if (white) return a < 1 ? [[11, 31, 69], +(a * .6).toFixed(3)] : [rgb, a];
  if (l > .6) return [hslToRgb([h, Math.min(s, .75), l - .33]), a < 1 ? +Math.min(.65, a * 1.5).toFixed(3) : a];
  return [rgb, a < 1 ? +(a * .9).toFixed(3) : a];
}

const fmt = (rgb, a, wasHex) => a >= 1 && wasHex ? "#" + rgb.map(v => v.toString(16).padStart(2, "0")).join("") : `rgba(${rgb.join(",")},${a})`;
const COLOR = /#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/g;
function mapValue(value, role) {
  return value.replace(COLOR, (m, hex, r, g, b, a) => {
    let rgb, alpha = 1;
    if (hex) {
      if (hex.length === 3) hex = hex.split("").map(c => c + c).join("");
      rgb = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
      if (hex.length === 8) alpha = +(parseInt(hex.slice(6), 16) / 255).toFixed(3);
    } else { rgb = [+r, +g, +b]; alpha = a === undefined ? 1 : +a; }
    const [out, oa] = mapColor(rgb, alpha, role);
    return fmt(out, oa, !!hex && hex.length === 6);
  });
}
function roleOf(prop) {
  if (prop === "text-shadow") return "textShadow";
  if (/shadow|filter/.test(prop)) return "shadow";
  if (/^(color|-webkit-text-fill-color|fill|caret-color|-webkit-text-stroke-color)$/.test(prop)) return "text";
  if (/^--/.test(prop) && /(text|muted|fg|ink|-soft$)/.test(prop) && !/glow/.test(prop)) return "text";
  if (/^--/.test(prop) && /(glow|shadow)/.test(prop)) return prop === "--text-glow" ? "textShadow" : "shadow";
  return "surface";
}
/* Neon colours used as text through a variable (e.g. color:var(--neon-green)) get a readable dark shade. */
const NEON = { red: [255, 36, 72], violet: [184, 51, 255], blue: [36, 112, 255], green: [43, 245, 180], amber: [255, 182, 39] };
const NEON_TEXT = Object.fromEntries(Object.entries(NEON).map(([k, rgb]) => [k, fmt(hslToRgb(readable(rgbToHsl(rgb), 5.2)), 1, true)]));
function mapDecls(body) {
  return body.split(";").map(d => {
    const i = d.indexOf(":");
    if (i < 0) return d;
    const prop = d.slice(0, i).trim(), role = roleOf(prop);
    let value = mapValue(d.slice(i + 1), role);
    if (role === "text") value = value.replace(/var\(--neon-(red|violet|blue|green|amber)\)/g, (m, k) => NEON_TEXT[k]);
    return d.slice(0, i + 1) + value;
  }).join(";");
}

function build(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rootVars = (css.match(/:root\s*\{([^{}]*)\}/) || [, ""])[1];
  let out = css.replace(/([^{}]*)\{([^{}]*)\}/g, (m, sel, body) => {
    const lead = sel.match(/^\s*/)[0];
    const s = sel.trim();
    if (s === ":root") return `${lead}${LIGHT}{${mapDecls(body)}}`;
    if (!s.includes(DARK)) return lead; // e.g. the shared font variable: already global
    return `${lead}${s.split(DARK).join(LIGHT)}{${KEEP_DARK.test(s) ? body : mapDecls(body)}}`;
  });
  // Night photo cards keep the dark palette for the variables they use, too.
  out += `\n${LIGHT} body.qdModern :is(.qdOverviewFeature.qdHeroSport,.qdHeroSportCta,.matchCard.qdStadiumMatch){${rootVars}}\n`;
  return "/* Generated by scripts/neon-light.cjs from app/neon-theme.css. Do not edit by hand. */\n" +
    out.replace(/\n\s*\n+/g, "\n").trim() + "\n";
}

module.exports = { build, contrast, PAGE, KEEP_DARK };
if (require.main === module) {
  const root = path.join(__dirname, "..");
  const src = fs.readFileSync(path.join(root, "app", "neon-theme.css"), "utf8");
  fs.writeFileSync(path.join(root, "app", "neon-theme-light.css"), build(src));
  console.log("Wrote app/neon-theme-light.css");
}
