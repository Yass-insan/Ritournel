import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { getCurrentShop } from "@/lib/auth";
import { ShopForm } from "./ShopForm";

export default async function WelcomePage() {
  if (await getCurrentShop()) redirect("/app");
  return (
    <div className="stack" style={{ gap: 22, maxWidth: 460, margin: "0 auto" }}>
      <Logo href="/app" />
      <div className="stack" style={{ gap: 8 }}>
        <h2>Bienvenue ! Parlez-nous de votre commerce.</h2>
        <p className="mute">On prépare une carte adaptée à votre métier. Vous pourrez tout modifier ensuite.</p>
      </div>
      <ShopForm />
    </div>
  );
}
