"use client";

import {useEffect,useState} from "react";
import {createPortal} from "react-dom";
import useBackDismiss from "./useBackDismiss";
import usePageScrollLock from "./usePageScrollLock";
import "./avatar-zoom.css";

/** Avatars whose photo can be enlarged with a tap. Initials (no photo) are ignored. */
const ZOOMABLE=".rankingAvatar img,.playerStatsAvatar img,.bigAvatar img,.rivalPlayerBanner img";

/** Tap any player photo to see it large; tap anywhere, Escape or Back to close. */
export default function AvatarZoom(){
  const [photo,setPhoto]=useState<{src:string,name:string}|null>(null);
  usePageScrollLock(!!photo);
  useBackDismiss(!!photo,()=>setPhoto(null));

  useEffect(()=>{
    const open=(event:MouseEvent)=>{
      const img=(event.target as Element|null)?.closest?.(ZOOMABLE) as HTMLImageElement|null;
      if(!img||!img.currentSrc&&!img.src)return;
      // The photo opens on its own instead of the row or card it sits in.
      event.preventDefault();event.stopPropagation();
      setPhoto({src:img.currentSrc||img.src,name:img.alt||""});
    };
    document.addEventListener("click",open,true);
    return()=>document.removeEventListener("click",open,true);
  },[]);
  useEffect(()=>{
    if(!photo)return;
    const key=(e:KeyboardEvent)=>{if(e.key==="Escape")setPhoto(null)};
    window.addEventListener("keydown",key);
    return()=>window.removeEventListener("keydown",key);
  },[photo]);

  if(!photo||typeof document==="undefined")return null;
  return createPortal(
    <div className="qdAvatarZoom" role="dialog" aria-modal="true" aria-label={photo.name?"Foto de "+photo.name:"Foto de perfil"} onClick={()=>setPhoto(null)}>
      <figure>
        <img src={photo.src} alt={photo.name}/>
        {photo.name&&<figcaption>{photo.name}</figcaption>}
      </figure>
      <button type="button" aria-label="Cerrar" onClick={()=>setPhoto(null)}>×</button>
    </div>,document.body);
}
