"use client";
import { useEffect } from "react";

/** Compte une visite par page et par onglet (sans cookie : sessionStorage n'est jamais envoyé au serveur). */
export function Beacon({ path }: { path: string }) {
  useEffect(() => {
    try {
      const k = `rv:${path}`;
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
    } catch { /* navigation privée stricte : on compte quand même */ }
    const body = new Blob([path], { type: "text/plain" });
    if (!navigator.sendBeacon?.("/api/v", body)) fetch("/api/v", { method: "POST", body: path, keepalive: true }).catch(() => {});
  }, [path]);
  return null;
}
