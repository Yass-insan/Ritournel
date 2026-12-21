"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";

const read = () => {
  try { return localStorage.getItem("rt_cards") || "[]"; } catch { return "[]"; }
};

export function LocalCards() {
  const raw = useSyncExternalStore(() => () => {}, read, () => "[]");
  const list: string[] = JSON.parse(raw);
  if (!list.length) return <p className="card mute">Aucune carte enregistrée sur ce téléphone.</p>;
  return (
    <div className="stack">
      {list.map((t, i) => <Link key={t} href={`/carte/${t}`} className="card row between" style={{ textDecoration: "none" }}><b>Carte {i + 1}</b><span className="acc">Ouvrir</span></Link>)}
    </div>
  );
}
