import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getSettings } from "@/lib/admin";

export const metadata: Metadata = {
  title: { default: "Ritournel · La carte de fidélité qui fait revenir vos clients", template: "%s · Ritournel" },
  description: "La carte de fidélité digitale des commerces de quartier : carte web, Apple Wallet et Google Wallet, caisse anti-fraude et statistiques.",
  applicationName: "Ritournel",
  icons: { icon: "/icons/icon.svg", apple: "/icons/icon-180.png" },
  appleWebApp: { capable: true, title: "Ritournel", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#060b08", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>
        <SiteBanner />
        {children}
      </body>
    </html>
  );
}

async function SiteBanner() {
  const { maintenance_message } = await getSettings();
  if (!maintenance_message) return null;
  return <div className="sitebar" role="status">{maintenance_message}</div>;
}
