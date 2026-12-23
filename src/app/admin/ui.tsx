import { STATUS } from "@/lib/admin";

export function Kpi({ label, value, sub, accent }: { label: string; value: React.ReactNode; sub?: React.ReactNode; accent?: boolean }) {
  return (
    <div className="card kpi">
      <span className="small mute">{label}</span>
      <div className={`v ${accent ? "acc" : ""}`}>{value}</div>
      {sub ? <div className="xs mute" style={{ marginTop: 6 }}>{sub}</div> : null}
    </div>
  );
}

export function Status({ status, suspended }: { status: string; suspended?: boolean }) {
  if (suspended) return <span className="tag bad">Suspendu</span>;
  const s = STATUS[status] ?? { label: status, tone: "mute" as const };
  return <span className={`tag ${s.tone}`}>{s.label}</span>;
}

export function Bars({ data, label }: { data: { label: string; n: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 130 }} role="img" aria-label={label}>
        {data.map((d) => (
          <div key={d.label} title={`Semaine du ${d.label} : ${d.n}`} style={{ flex: 1, height: `${(d.n / max) * 100}%`, minHeight: 3, background: d.n ? "var(--acc)" : "var(--line)", borderRadius: "6px 6px 2px 2px" }} />
        ))}
      </div>
      <div className="row between xs mute"><span>{data[0]?.label}</span><span>Cette semaine : {data[data.length - 1]?.n ?? 0}</span></div>
    </div>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="row between" style={{ marginBottom: 20, alignItems: "flex-end" }}>
      <div className="stack" style={{ gap: 4 }}><h2>{title}</h2>{sub ? <p className="mute small">{sub}</p> : null}</div>
      {children}
    </div>
  );
}

/** Lien de téléchargement d'un export CSV (fichier, pas une page : pas de <Link>). */
export function ExportLink({ type }: { type: "commerces" | "paiements" | "utilisateurs" }) {
  return <a className="btn" href={`/admin/export/${type}`} download>Exporter en CSV</a>;
}
