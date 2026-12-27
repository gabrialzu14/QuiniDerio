const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const compile=s=>ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const lib=p=>{const c={exports:{}};vm.runInNewContext(compile(read(p)),c);return c.exports};
const el=(type,props)=>({type,props});
const context={exports:{},require:n=>{
 if(n==='react')return{useId:()=>'id',useState:v=>[v,()=>{}]};
 if(n==='react/jsx-runtime')return{jsx:el,jsxs:el,Fragment:'fragment'};
 if(n.endsWith('.css'))return{};
 if(n.endsWith('/coach-change'))return lib('app/lib/coach-change.ts');
 if(n.endsWith('/season-results'))return{seasonOutcome:(campo,v)=>v==='BIEN'?'hit':v?'miss':'pending'};
 if(n.endsWith('/DynamicMotion'))return{AnimatedNumber:({value,suffix})=>value+suffix};
 return{__esModule:true,default:'img-avatar'};
}};
vm.runInNewContext(compile(read('app/components/SeasonPredictions.tsx')),context);
const {SeasonBoard,SeasonRivals}=context.exports;
// Expande los componentes hasta quedarse solo con etiquetas.
const tree=n=>Array.isArray(n)?n.flatMap(tree):!n||typeof n!=='object'?(n||n===0?[String(n)]:[]):typeof n.type==='function'?tree(n.type(n.props)):[{type:n.type,props:n.props,kids:tree(n.props.children)}];
const all=ns=>ns.flatMap(n=>typeof n==='string'?[]:[n,...all(n.kids)]);
const text=n=>typeof n==='string'?n:n.kids.map(text).join('');
const cls=(ns,c)=>all(ns).filter(n=>(n.props.className||'').split(' ').includes(c));
const equipos=[{name:'Derio A',max:18,coach:'X',photo:'a',zones:{1:'champion',3:'playoff'}},{name:'Derio Fem',max:16,coach:'Y',photo:'b',zones:{}}];
const season={positions:{'Derio A':'3','Derio Fem':'12'},highest:'Derio A',lowest:'Derio Fem',firstCoach:'MAL',assistantCoachExpulsions:'BIEN',assistantCoachCards:'BIEN',firstDelegate:'',delegateCards:'Z'};
{
 const b=tree(SeasonBoard({equipos,season,dinio:'NO'})),zonas=cls(b,'spTeamZone').map(text);
 assert.deepEqual(zonas,['Playoff','de 16'],'Cada equipo enseña su zona o de cuántos equipos es la liga');
 assert.equal(cls(b,'is-hit').length,1,'Solo se marca el acierto: ni los fallos ni «Más tarjetas» llevan señal');
 assert.match(text(cls(b,'is-hit')[0]),/BIEN, acierto/,'El acierto también se lee, no depende solo del color');
 assert.equal(cls(tree(SeasonBoard({equipos,season:null})),'is-hit').length,0,'Sin predicciones no hay aciertos ni error');
}
{
 const r=tree(SeasonRivals({equipos,rivales:[{user_id:'1',username:'Ane',season,dinio:'BIEN',profile_pic:''},{user_id:'2',username:'Jon',season:null,dinio:'',profile_pic:''}]}));
 assert.deepEqual(cls(r,'spRivalHits').map(n=>text(n)),['2 aciertos'],'El resumen cuenta los aciertos y no aparece a cero');
 assert.ok(cls(r,'spRivalBody').every(n=>n.props.inert===true),'Lo plegado no recibe el foco');
 assert.ok(all(r).filter(n=>n.type==='button').every(n=>n.props['aria-expanded']===false));
 assert.equal(cls(r,'spBoard').length,0,'Las predicciones ajenas se montan al abrirlas');
}
{
 // La tarjeta del partido tiene textos blancos: su fondo no puede pasar a claro en modo claro.
 const css=read('app/finish.css'),i=css.indexOf('html body.qdModern .matchCard.qdStadiumMatch{');
 assert.ok(i>0&&/--fx-surface:[^;]*#0f2f62/.test(css.slice(i,css.indexOf('}',i))),'La tarjeta del partido conserva su fondo oscuro en los dos modos');
}
console.log('season-predictions ok');
