import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Ritournel · La carte de fidélité qui fait revenir vos clients", template: "%s · Ritournel" },
  description: "La carte de fidélité digitale des commerces de quartier : carte web, Apple Wallet et Google Wallet, caisse anti-fraude et statistiques.",
  applicationName: "Ritournel",
  icons: { icon: "/icons/icon.svg", apple: "/icons/icon-180.png" },
  appleWebApp: { capable: true, title: "Ritournel", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#060b08", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
