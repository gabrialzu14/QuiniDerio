import localFont from "next/font/local";

/* Montserrat oficial de Google Fonts (v9, variable 100–900, normal y cursiva), incluida en app/fonts
   para que la build no dependa de descargarla. El navegador solo baja la cursiva si se usa.
   Es la letra de la marca: la intro y los titulares del tema neón (var(--font-montserrat)). */
export const montserrat=localFont({src:[
  {path:"./Montserrat-latin-var.woff2",weight:"100 900",style:"normal"},
  {path:"./Montserrat-latin-var-italic.woff2",weight:"100 900",style:"italic"},
],display:"swap",variable:"--font-montserrat"});
