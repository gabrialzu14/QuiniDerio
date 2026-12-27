const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const src=read('app/components/Navidad.tsx'),css=read('app/finish.css');
// Nieve de la barra: constante. Un objeto {__html} nuevo en cada render haría que React la reescribiera al cambiar de pestaña.
assert.match(src,/export const NieveBarra=memo\(function NieveBarra\(\)/);
assert.match(src,/dangerouslySetInnerHTML=\{dibujo\.destellos\}/);
assert.doesNotMatch(src,/dangerouslySetInnerHTML=\{\{/);
// Cada adorno sale como mucho una vez por pestaña.
assert.match(src,/if\(usados\.has\(n\)\)continue;/);
assert.match(src,/usados\.add\(p\.adorno\)/);
// Los dibujos de los adornos existen y pesan poco.
const dir=path.join(__dirname,'..','app/components/navidad-adornos'),usados=[...src.matchAll(/navidad-adornos\/([a-z]+\.webp)/g)].map(m=>m[1]);
assert.equal(new Set(usados).size,8);
for(const f of usados)assert.ok(fs.statSync(path.join(dir,f)).size<20000,f+' debe pesar menos de 20 KB');
// En ordenador hay barra de navegación fuera de Inicio (allí está el menú lateral).
assert.match(css,/@media\(min-width:901px\)\{\s*html body\.qdModern\.qdModern nav\.liquidNav\.qdMotionNav:not\(:has\(>button:first-of-type\.active\)\)\{display:grid!important\}/);
console.log('Passed Christmas layer: steady nav snow, no repeated ornaments, light images and desktop navigation.');
