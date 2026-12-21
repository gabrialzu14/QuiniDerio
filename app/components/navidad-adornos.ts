/* Adornos de Navidad que se reparten por los recuadros. Cada uno: dibujo SVG, ancho, alto y cómo se pone.
   "cuelga": cuelga de la nieve por dentro del borde de arriba (y=0 es donde se ata).
   "pie": se apoya en el suelo (la base del dibujo es y=alto). */
export type Adorno={id:string;svg:string;w:number;h:number;modo:"cuelga"|"pie"};

const brillo=(x:number,y:number,r:number)=>`<ellipse cx="${x-r*.36}" cy="${y-r*.38}" rx="${r*.3}" ry="${r*.17}" transform="rotate(-38 ${x-r*.36} ${y-r*.38})" fill="#fff" opacity=".8"/>`;
const bola=(x:number,y:number,r:number,color:string,deco:string)=>
 `<path d="M${x} 0V${y-r-2}" stroke="#c8b07a" stroke-width=".8"/><rect x="${x-2.3}" y="${y-r-2.7}" width="4.6" height="3.2" rx=".9" fill="#e5bf55"/><circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>${deco}<circle cx="${x}" cy="${y}" r="${r}" fill="url(#nv-g-bola)"/>${brillo(x,y,r)}`;

const BOLAS=bola(8,13,6.5,"#e0263d",`<path d="M1.6 13.6Q8 17 14.4 13.6M2.6 10Q8 12.6 13.4 10" stroke="#fff" stroke-width="1.3" fill="none" opacity=".9"/>`)
 +bola(30,9,6,"#f3b928",`<g fill="#fff8d6"><circle cx="27" cy="8" r=".9"/><circle cx="31" cy="11" r=".9"/><circle cx="33.5" cy="7.4" r=".8"/><circle cx="28.4" cy="12.6" r=".7"/></g>`)
 +bola(19,24,7.5,"#2f7fe0",`<path d="M11.8 24.5L14.2 22L16.6 24.5L19 22L21.4 24.5L23.8 22L26.2 24.5" stroke="#d8ecff" stroke-width="1.2" fill="none"/>`);

const campana=(x:number,g:number)=>`<g transform="rotate(${g} ${x} 7)"><path d="M${x-6} 21Q${x-6.5} 10 ${x} 8.5Q${x+6.5} 10 ${x+6} 21L${x+8} 24H${x-8}Z" fill="#f2b632"/><path d="M${x-3.5} 20Q${x-4} 12 ${x} 10.5" stroke="#fff3c4" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M${x+6} 21L${x+8} 24H${x-8}L${x-6} 21Z" fill="#d6951a"/><circle cx="${x}" cy="25.6" r="2" fill="#c27f12"/></g>`;
const CAMPANAS=`<path d="M17 0V6" stroke="#c8b07a" stroke-width=".8"/>`+campana(10,14)+campana(24,-14)
 +`<path d="M17 6C11 0.5 7 3 9.5 6.5C11 8.2 14.5 7.8 17 6C23 0.5 27 3 24.5 6.5C23 8.2 19.5 7.8 17 6Z" fill="#d8263b"/><path d="M17 6L13.5 13M17 6L20.5 13" stroke="#d8263b" stroke-width="2.2" stroke-linecap="round"/><circle cx="17" cy="6" r="2" fill="#b51b2e"/>`;

const CALCETIN=`<path d="M12 0V4.5" stroke="#c8b07a" stroke-width=".8"/><path d="M5 10.5H18V22Q18 26.5 22 27.8Q25.5 29.6 23.6 33Q21.6 36.4 16.2 34.2L8.6 30.4Q5 28.4 5 24Z" fill="#d8263b"/>
<path d="M5 15.5H18M5 20H18" stroke="#2f8a58" stroke-width="1.6"/><path d="M19.5 28.3Q24.8 28.8 23.6 33Q22.2 35.6 18.5 34.6Z" fill="#f4f8fc"/><rect x="3.5" y="4.5" width="16" height="6.5" rx="3" fill="#f4f8fc"/><circle cx="7" cy="7.6" r=".9" fill="#dbe8f6"/><circle cx="12" cy="8.4" r=".9" fill="#dbe8f6"/><circle cx="16" cy="7.4" r=".9" fill="#dbe8f6"/>`;

const ESTRELLA=`<path d="M11 0V12.5" stroke="#c8b07a" stroke-width=".8"/><path d="M11 12.6L13.8 19.4L21 20L15.5 24.7L17.2 31.8L11 28L4.8 31.8L6.5 24.7L1 20L8.2 19.4Z" fill="#f6c437" stroke="#e0a21a" stroke-width=".8" stroke-linejoin="round"/><path d="M11 15.5L12.4 19.6L11 27Z" fill="#fff2b0" opacity=".8"/>`;

const ARBOL=`<rect x="15.5" y="41" width="5" height="7" rx="1" fill="#7a4a2a"/>
<path d="M18 20L36 41Q27 44.5 18 41.6Q9 44.5 0 41Z" fill="#1a703f"/><path d="M18 11L32 29Q25 32 18 29.6Q11 32 4 29Z" fill="#23894f"/><path d="M18 4L28 18Q23 20.6 18 18.6Q13 20.6 8 18Z" fill="#2ea063"/>
<path d="M0 41Q9 44.5 18 41.6Q27 44.5 36 41Q27 46 18 43.4Q9 46 0 41ZM4 29Q11 32 18 29.6Q25 32 32 29Q25 33.6 18 31.4Q11 33.6 4 29ZM8 18Q13 20.6 18 18.6Q23 20.6 28 18Q23 22 18 20.4Q13 22 8 18Z" fill="#f4f9ff"/>
<path d="M12 23Q18 27 25 22M7 35Q18 40 30 34" stroke="#f3c64a" stroke-width=".9" fill="none" stroke-dasharray="1.6 1.4"/>
<g><circle cx="14" cy="24.4" r="1.7" fill="#e0263d"/><circle cx="22.5" cy="24.6" r="1.6" fill="#3fa9ff"/><circle cx="10.5" cy="36.6" r="1.8" fill="#f3b928"/><circle cx="18.5" cy="38.6" r="1.8" fill="#e0263d"/><circle cx="26.5" cy="36.2" r="1.7" fill="#c77dff"/></g>
<path d="M18 -1.5L19.3 1.6L22.6 1.9L20.1 4L20.9 7.3L18 5.6L15.1 7.3L15.9 4L13.4 1.9L16.7 1.6Z" fill="#ffd23f" stroke="#f0a91c" stroke-width=".5"/>`;

const ojosNariz=(x:number,y:number)=>`<g fill="#1d2a38"><circle cx="${x-3}" cy="${y}" r="1.05"/><circle cx="${x+3}" cy="${y}" r="1.05"/></g><path d="M${x} ${y+1.8}L${x+6} ${y+3}L${x} ${y+3.8}Z" fill="#ff8a2b"/><path d="M${x-3.6} ${y+4.4}Q${x} ${y+7.8} ${x+3.6} ${y+4.4}" stroke="#1d2a38" stroke-width="1" fill="none" stroke-linecap="round"/><circle cx="${x-4.6}" cy="${y+3}" r="1.3" fill="#ff9db0" opacity=".75"/><circle cx="${x+4.6}" cy="${y+3}" r="1.3" fill="#ff9db0" opacity=".75"/>`;
const MUNECO_GORRO=`<path d="M7 29L1.5 22.5M3.6 24.6L.6 25.4M27 29L32.5 22.5M30.4 24.6L33.4 25.4" stroke="#7a4d2c" stroke-width="1.5" stroke-linecap="round"/>
<circle cx="17" cy="35" r="11" fill="#f7fbff" stroke="#b9d3ee"/><circle cx="17" cy="17" r="8" fill="#f7fbff" stroke="#b9d3ee"/>
<path d="M9.3 14.4Q9 5.4 17 5.4Q25 5.4 24.7 14.4Z" fill="#2f7fd6"/><path d="M12 7.5L12 13M15 6L15 13M18 6L18 13M21 6.8L21 13" stroke="#5aa0ec" stroke-width=".8"/><rect x="8.5" y="12.4" width="17" height="3.4" rx="1.7" fill="#d6e8fb"/><circle cx="17" cy="4.4" r="2.7" fill="#fff"/>
${ojosNariz(17,16.6)}<path d="M9.5 24.4Q17 28 24.5 24.4L24 27.4Q17 30.6 10 27.4Z" fill="#d8263b"/><path d="M20 27L22.2 34.6L19.2 35L17.6 28Z" fill="#b51b2e"/>
<g fill="#1d2a38"><circle cx="17" cy="31.6" r="1.2"/><circle cx="17" cy="36" r="1.2"/><circle cx="17" cy="40.4" r="1.2"/></g>`;
const MUNECO_COPA=`<path d="M7 31L2 23.5M3.8 25.8L.8 25M27 31L32 23.5M30.2 25.8L33.2 25" stroke="#7a4d2c" stroke-width="1.5" stroke-linecap="round"/>
<circle cx="17" cy="37" r="11" fill="#f7fbff" stroke="#b9d3ee"/><circle cx="17" cy="20.5" r="7.6" fill="#f7fbff" stroke="#b9d3ee"/>
<rect x="11.2" y="2.5" width="11.6" height="11" rx="1.2" fill="#26303c"/><rect x="11.2" y="9.6" width="11.6" height="2.3" fill="#2ea063"/><rect x="7.8" y="12.6" width="18.4" height="2.4" rx="1.2" fill="#1b222c"/><circle cx="21" cy="10.8" r="1.4" fill="#e0263d"/>
${ojosNariz(17,19.6)}<path d="M10 27.4Q17 30.6 24 27.4L23.6 30Q17 33 10.4 30Z" fill="#2ea063"/><path d="M13 29.6L11 37L14 37.4L15.6 30.4Z" fill="#23894f"/>
<g fill="#e0263d"><circle cx="17" cy="34" r="1.2"/><circle cx="17" cy="38.4" r="1.2"/><circle cx="17" cy="42.8" r="1.2"/></g>`;

const REGALOS=`<rect x="2" y="12" width="22" height="18" rx="2" fill="#d8263b"/><rect x="11" y="12" width="4" height="18" fill="#ffd23f"/><rect x="1" y="9" width="24" height="5" rx="1.5" fill="#ea3a4e"/><rect x="11" y="9" width="4" height="5" fill="#ffe28a"/>
<path d="M13 9C9 3 4 5 7 8C8.5 9.5 11 9.5 13 9C17 3 22 5 19 8C17.5 9.5 15 9.5 13 9Z" fill="#ffd23f"/>
<rect x="24" y="18" width="15" height="12" rx="1.6" fill="#2f8a58"/><rect x="23" y="16" width="17" height="4" rx="1.2" fill="#3ba56b"/><rect x="30" y="16" width="3" height="14" fill="#fff"/>
<path d="M31.5 16C29 12.5 25.8 13.6 27 15.4C27.8 16.4 29.8 16.4 31.5 16C34 12.5 37.2 13.6 36 15.4C35.2 16.4 33.2 16.4 31.5 16Z" fill="#fff"/>
<path d="M1.5 9.4Q5 7.4 9 9.2Q4 10.6 1.5 9.4ZM23.5 16.4Q26 15 28.5 16.4Q26 17.4 23.5 16.4Z" fill="#f7fbff"/>`;

const baston=(t:string)=>`<g transform="${t}"><path d="M6 38V12C6 3 18 3 18 12V15" fill="none" stroke="#c3d7e8" stroke-width="6" stroke-linecap="round"/><path d="M6 38V12C6 3 18 3 18 12V15" fill="none" stroke="#fff" stroke-width="4.8" stroke-linecap="round"/><path d="M6 36V12C6 3 18 3 18 12V15" fill="none" stroke="#e02537" stroke-width="4.8" stroke-dasharray="3.6 4"/></g>`;
const BASTONES=baston("rotate(-10 6 38)")+baston("translate(36 0) scale(-1 1) rotate(-10 6 38)")
 +`<path d="M18 27C12 21 7 24 9 27C7 30.5 12 32.5 18 27C24 21 29 24 27 27C29 30.5 24 32.5 18 27Z" fill="#2f8a58"/><circle cx="16.4" cy="27" r="1.9" fill="#e0263d"/><circle cx="19.6" cy="27.6" r="1.9" fill="#e0263d"/><circle cx="18" cy="25.2" r="1.7" fill="#e0263d"/>`;

const GALLETA=`<path d="M10 14Q4.5 14.6 2.4 18.4Q1.2 21.6 4.4 21.8L9.2 20.4L8.4 30Q6.4 34 9.2 35Q12.4 35.8 13.4 32L15 27.4L16.6 32Q17.6 35.8 20.8 35Q23.6 34 21.6 30L20.8 20.4L25.6 21.8Q28.8 21.6 27.6 18.4Q25.5 14.6 20 14Z" fill="#b86b34"/>
<circle cx="15" cy="8" r="6.6" fill="#b86b34"/><g fill="#3a2214"><circle cx="12.7" cy="7" r="1"/><circle cx="17.3" cy="7" r="1"/></g><path d="M12.2 10Q15 12.6 17.8 10" stroke="#fff" stroke-width="1" fill="none" stroke-linecap="round"/>
<path d="M3.6 17.4Q4.5 19.6 5.6 17.6Q6.6 19.6 7.4 17.8M22.6 17.8Q23.4 19.6 24.4 17.6Q25.4 19.6 26.4 17.4M8.4 31Q9.5 33 10.6 31.2Q11.6 33 12.4 31.4M17.6 31.4Q18.4 33 19.4 31.2Q20.5 33 21.6 31" stroke="#fff" stroke-width=".9" fill="none" stroke-linecap="round"/>
<circle cx="15" cy="17.5" r="1.4" fill="#e0263d"/><circle cx="15" cy="21.6" r="1.4" fill="#2ea063"/><circle cx="15" cy="25.6" r="1.4" fill="#f3b928"/><path d="M12 14.2L15 15.6L18 14.2" stroke="#e0263d" stroke-width="1.5" fill="none"/>`;

const PINGUINO=`<ellipse cx="10.5" cy="34.8" rx="3.4" ry="1.5" fill="#ff9a2b"/><ellipse cx="17.5" cy="34.8" rx="3.4" ry="1.5" fill="#ff9a2b"/>
<path d="M5 24Q2 26 2.6 29Q5 28 6 26ZM23 24Q26 26 25.4 29Q23 28 22 26Z" fill="#1f2c3d"/><ellipse cx="14" cy="22" rx="10" ry="13" fill="#1f2c3d"/><ellipse cx="14" cy="24.5" rx="6.6" ry="10" fill="#f7fbff"/>
<g fill="#fff"><circle cx="11.4" cy="15" r="2"/><circle cx="16.6" cy="15" r="2"/></g><g fill="#1d2a38"><circle cx="11.8" cy="15.2" r="1"/><circle cx="16.2" cy="15.2" r="1"/></g><path d="M12.4 18L15.6 18L14 20.6Z" fill="#ff9a2b"/>
<circle cx="9.6" cy="19" r="1.2" fill="#ff9db0" opacity=".7"/><circle cx="18.4" cy="19" r="1.2" fill="#ff9db0" opacity=".7"/>
<path d="M5.4 22Q14 25.6 22.6 22L22.2 24.6Q14 28 5.8 24.6Z" fill="#d8263b"/><path d="M18 24.4L20 30.6L17.6 31L16.4 25Z" fill="#b51b2e"/>
<path d="M5.2 12.4Q5 3.4 14 3.4Q23 3.4 22.8 12.4Z" fill="#2ea063"/><rect x="4.4" y="10.6" width="19.2" height="3.4" rx="1.7" fill="#f4f8fc"/><circle cx="14" cy="2.6" r="2.6" fill="#f4f8fc"/>`;

export const ADORNOS:Adorno[]=[
 {id:"bolas",svg:BOLAS,w:38,h:32,modo:"cuelga"},
 {id:"arbol",svg:ARBOL,w:36,h:48,modo:"pie"},
 {id:"campanas",svg:CAMPANAS,w:34,h:28,modo:"cuelga"},
 {id:"muneco",svg:MUNECO_GORRO,w:34,h:46,modo:"pie"},
 {id:"regalos",svg:REGALOS,w:40,h:30,modo:"pie"},
 {id:"calcetin",svg:CALCETIN,w:26,h:36,modo:"cuelga"},
 {id:"pinguino",svg:PINGUINO,w:28,h:36,modo:"pie"},
 {id:"bastones",svg:BASTONES,w:36,h:40,modo:"pie"},
 {id:"estrella",svg:ESTRELLA,w:22,h:33,modo:"cuelga"},
 {id:"muneco-copa",svg:MUNECO_COPA,w:34,h:48,modo:"pie"},
 {id:"galleta",svg:GALLETA,w:30,h:36,modo:"pie"},
];
