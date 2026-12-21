import Link from "next/link";
export default function NotFound() {
  return (
    <main className="narrow stack" style={{ paddingTop: 80, textAlign: "center" }}>
      <h2>Page introuvable</h2>
      <p className="mute">Ce lien n&apos;existe pas ou plus.</p>
      <Link href="/" className="btn">Retour à l&apos;accueil</Link>
    </main>
  );
}
