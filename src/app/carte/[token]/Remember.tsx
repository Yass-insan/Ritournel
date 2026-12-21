"use client";
import { useEffect } from "react";

/** Garde aussi la carte en mémoire locale, utile si les cookies sont effacés. */
export function Remember({ token }: { token: string }) {
  useEffect(() => {
    try {
      const list: string[] = JSON.parse(localStorage.getItem("rt_cards") || "[]");
      localStorage.setItem("rt_cards", JSON.stringify([token, ...list.filter((t) => t !== token)].slice(0, 30)));
    } catch {}
  }, [token]);
  return null;
}
