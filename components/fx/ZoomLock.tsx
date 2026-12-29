"use client";
import { useEffect } from "react";

/** Locks zoom: pinch / double-tap on phones and Ctrl/⌘ + scroll or +/−/0 in desktop browsers. */
export function ZoomLock() {
  useEffect(() => {
    const wheel = (e: WheelEvent) => { if (e.ctrlKey || e.metaKey) e.preventDefault(); };
    const keys = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && ["+", "-", "=", "0", "_"].includes(e.key)) e.preventDefault(); };
    const gesture = (e: Event) => e.preventDefault();
    const touch = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault(); };
    let last = 0;
    const dbl = (e: TouchEvent) => { const now = Date.now(); if (now - last < 300) e.preventDefault(); last = now; };
    window.addEventListener("wheel", wheel, { passive: false }); window.addEventListener("keydown", keys);
    document.addEventListener("gesturestart", gesture); document.addEventListener("gesturechange", gesture);
    document.addEventListener("touchmove", touch, { passive: false }); document.addEventListener("touchend", dbl, { passive: false });
    return () => {
      window.removeEventListener("wheel", wheel); window.removeEventListener("keydown", keys);
      document.removeEventListener("gesturestart", gesture); document.removeEventListener("gesturechange", gesture);
      document.removeEventListener("touchmove", touch); document.removeEventListener("touchend", dbl);
    };
  }, []);
  return null;
}
