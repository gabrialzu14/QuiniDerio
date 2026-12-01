import "./globals.css";
import "./matchday.css";
import "./sections.css";
import "./light-theme.css";
import "./a11y.css";
import "./tokens.css";
import "./splash.css";
import {Inter} from "next/font/google";
const inter=Inter({subsets:["latin"],variable:"--font-inter",display:"swap"});
const appIcon="https://bwonxnayayopbohxuphs.supabase.co/storage/v1/object/public/Images/branding/LogoApp.png";
export const metadata={
 title:"QuiniDerio",
 description:"La quiniela de los equipos del CD Derio",
 manifest:"/manifest.webmanifest",
 icons:{icon:[{url:appIcon,type:"image/png"}],shortcut:appIcon,apple:[{url:appIcon,type:"image/png"}]}
};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="es" suppressHydrationWarning><head><style dangerouslySetInnerHTML={{__html:`html,body{margin:0;min-height:100%;background:#061a3b;color-scheme:dark}body:before{content:"";position:fixed;inset:0;z-index:2147483646;pointer-events:none;background:linear-gradient(135deg,#0a2855,#061a3b) url("/launch.svg?v=5") center center/cover no-repeat;opacity:1;transition:opacity .18s ease-out}body.qd-mounted:before,body:has(.qdSplash):before{opacity:0}`}}/><link rel="apple-touch-startup-image" href="/launch.svg?v=5"/><link rel="preload" href="/launch.svg?v=5" as="image"/><link rel="preload" href="/splash-crest.webp" as="image" fetchPriority="high"/><link rel="preconnect" href="https://bwonxnayayopbohxuphs.supabase.co" crossOrigin="anonymous"/><link rel="dns-prefetch" href="https://bwonxnayayopbohxuphs.supabase.co"/><script dangerouslySetInnerHTML={{__html:`try{var t=localStorage.getItem("quiniderio-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`}}/><meta name="viewport" content="width=device-width, initial-scale=1"/><meta name="theme-color" content="#061a3b"/><meta name="color-scheme" content="dark"/><meta name="apple-mobile-web-app-capable" content="yes"/><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"/></head><body className={inter.variable+" qdModern"}>{children}</body></html>}
