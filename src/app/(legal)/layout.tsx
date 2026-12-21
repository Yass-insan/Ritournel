import { Logo } from "@/components/Logo";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="wrap stack" style={{ maxWidth: 760, paddingTop: 32, paddingBottom: 80, gap: 18 }}>
      <Logo />
      <p className="banner">Document provisoire, à compléter avec les informations de la société et à faire relire avant le lancement.</p>
      {children}
    </main>
  );
}
