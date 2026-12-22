"use client";

import {OPEN_WRAPPED_EVENT, useWrappedReplay} from "./WrappedPopup";
import "./wrapped-story.css";

/** Acceso en Inicio para volver a ver el Wrapped; desaparece al terminar la jornada indicada. */
export default function WrappedHomeButton() {
  const visible = useWrappedReplay();
  if (!visible) return null;
  return <button type="button" className="qdWrHomeButton" onClick={() => window.dispatchEvent(new Event(OPEN_WRAPPED_EVENT))}>
    <span className="qdWrHomeIcon" aria-hidden="true">🎁</span>
    <span className="qdWrHomeText"><b>Tu Wrapped Navideño 🎄</b><small>Vuelve a ver tu repaso de temporada</small></span>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
  </button>;
}
