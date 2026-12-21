/** Tema de Navidad: del 21 de diciembre de 2026 al 10 de enero de 2027 incluido (hora de Madrid). */
export const NAVIDAD_INICIO=Date.parse("2026-12-21T00:00:00+01:00");
export const NAVIDAD_FIN=Date.parse("2027-01-11T00:00:00+01:00");
export function esNavidad(ahora=Date.now()){return ahora>=NAVIDAD_INICIO&&ahora<NAVIDAD_FIN}
/** Felicitación push del día de Navidad, una sola vez por jugador. */
export const FELICITACION={
 desde:Date.parse("2026-12-25T13:00:00+01:00"),
 hasta:Date.parse("2026-12-25T14:30:00+01:00"),
 clave:"navidad-2026",
 title:"¡Zorionak eta Eguberri on! 🎄",
 body:"QuiniDerio te desea una feliz Navidad. ¡Que el 2027 venga cargado de plenos!",
 icon:"/navidad-arbol.png",
};
/** Vuelo de Papá Noel en la intro (segundos): la app no entra hasta que ha salido de la pantalla. */
export const VUELO_INICIO=1.95,VUELO_DURACION=6.4;
