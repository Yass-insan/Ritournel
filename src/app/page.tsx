import Link from "next/link";
import { Logo } from "@/components/Logo";
import { qrSvg } from "@/lib/cards";
import { env } from "@/lib/env";
import { Composer, HeroPhone, Pricing, Roi } from "@/components/site/Interactive";
import { Beacon } from "@/components/site/Beacon";
import "./site.css";

const Soon = () => <span className="soon-tag">Bientôt</span>;

const FAQ: [string, string][] = [
  ["Mes clients doivent-ils télécharger une application ?", "Non. Ils scannent l'affiche en boutique, indiquent leur prénom et leur téléphone ou e-mail, et la carte s'ouvre dans leur navigateur. Ils peuvent l'ajouter à l'écran d'accueil de leur téléphone. L'ajout à Apple Wallet et Google Wallet arrive bientôt."],
  ["Faut-il acheter du matériel ?", "Non. Le téléphone ou la tablette de la boutique suffit pour scanner les cartes. Une douchette USB ou Bluetooth fonctionne aussi si vous en avez une."],
  ["Comment se passe le paiement ?", "Par carte bancaire, via Stripe. La carte est demandée à l'inscription mais rien n'est prélevé pendant le premier mois. Vous recevez une facture à chaque paiement."],
  ["Mes employés ont-ils accès à tout ?", "Non. Chaque employé ouvre la caisse avec son propre code à 4 chiffres, sur un appareil que vous avez enregistré. Il ne voit ni vos statistiques ni votre abonnement, et chaque passage indique qui l'a validé."],
  ["Comment empêchez-vous la triche ?", "Le QR code de la carte change toutes les 30 secondes : une capture d'écran ne sert à rien. Un délai minimum entre deux passages bloque les doubles tampons, et les saisies manuelles répétées sont signalées."],
  ["Et le RGPD ?", "Les données sont hébergées en Europe (Paris). Chaque client donne son accord à l'inscription, et vous pouvez exporter ou supprimer la fiche d'un client à tout moment depuis votre espace."],
  ["Puis-je arrêter quand je veux ?", "Oui. En formule mensuelle, vous résiliez en un clic depuis votre espace, sans frais. En formule annuelle, l'abonnement court jusqu'à la fin de l'année payée."],
];

export default async function Home() {
  const joinQr = await qrSvg(`${env.appUrl}/inscription`);
  return (
    <div className="site">
      <Beacon path="/" />
      <header className="stop">
        <div className="in">
          <Logo />
          <nav>
            <a className="lnk hide-m" href="#fonctions">Fonctionnalités</a>
            <a className="lnk hide-m" href="#tarifs">Tarifs</a>
            <Link className="lnk hide-m" href="/mes-cartes">Mes cartes</Link>
            <Link className="lnk" href="/connexion">Se connecter</Link>
            <Link className="btn primary sm" href="/inscription">Essai gratuit</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="glow" aria-hidden />
          <div className="wrap hero-grid">
            <div className="hero-txt">
              <span className="eyebrow"><b>1er mois offert</b>Carte de fidélité digitale pour commerces de quartier</span>
              <h1>Vos clients reviennent.<br /><span className="gt">Vous savez pourquoi.</span></h1>
              <p className="lead">Une carte de fidélité dans le téléphone de vos clients, sans application. Un QR code anti-fraude en caisse, et un tableau de bord qui vous montre qui revient et qui s&apos;éloigne.</p>
              <div className="row">
                <Link className="btn primary big" href="/inscription">Essayer 1 mois offert</Link>
                <a className="btn big" href="#composer">Composer ma carte</a>
              </div>
              <ul className="ticks">
                <li>Sans application à installer</li>
                <li>Prête en 3 minutes</li>
                <li>Sans engagement</li>
              </ul>
            </div>
            <HeroPhone />
          </div>
        </section>

        <div className="compat wrap" aria-label="Compatibilités">
          <span>iPhone et Android</span><span>Douchette de caisse</span><span>Imprimante pour l&apos;affiche</span>
          <span className="dim">Apple Wallet <Soon /></span><span className="dim">Google Wallet <Soon /></span><span className="dim">SumUp, Square, Zettle <Soon /></span>
        </div>

        <section className="sec" id="composer">
          <div className="wrap">
            <div className="sh"><h2>Composez la vôtre, <span className="gt">tout de suite.</span></h2><p>Choisissez un métier, une couleur, une récompense. Vous pourrez tout modifier ensuite, et ajouter votre logo.</p></div>
            <Composer />
          </div>
        </section>

        <section className="sec" id="fonctions">
          <div className="wrap">
            <div className="sh"><span className="k">Ce qui est inclus</span><h2>Une carte qui <span className="gt">travaille pour vous.</span></h2><p>Le tampon dans le téléphone, et tout ce qui va avec : la caisse, l&apos;équipe, les chiffres et le suivi de vos habitués.</p></div>
            <div className="bento">
              <div className="bx w2">
                <div className="bi">◎</div>
                <h3>Un QR code impossible à recopier</h3>
                <p>Le code de la carte change toutes les 30 secondes. Une capture d&apos;écran envoyée à un ami ne fonctionne pas, et deux tampons d&apos;affilée sont bloqués.</p>
                <div className="qrdemo"><div className="qrb" dangerouslySetInnerHTML={{ __html: joinQr }} /><div><span className="mute small">Nouveau code dans</span><b>30 s</b></div></div>
              </div>
              <div className="bx">
                <div className="bi">€</div>
                <h3>Ce qu&apos;elle vous rapporte</h3>
                <p>Le chiffre d&apos;affaires de vos clients revenus, les passages par semaine et les récompenses offertes.</p>
                <div className="bignum gt" style={{ marginTop: "auto" }}>2 292 €</div>
              </div>
              <div className="bx">
                <div className="bi">!</div>
                <h3>Les clients sur le départ</h3>
                <p>Le tableau de bord repère ceux qui ne sont pas venus depuis 3 semaines, et ceux qui sont tout près de leur récompense.</p>
                <div className="rows">
                  <div><b>Léa B.</b><span className="warn">il y a 24 j</span></div>
                  <div><b>Rayan D.</b><span className="bad">il y a 52 j</span></div>
                </div>
              </div>
              <div className="bx">
                <div className="bi">#</div>
                <h3>Vos employés, chacun son code</h3>
                <p>La caisse s&apos;ouvre sur la tablette de la boutique avec un code à 4 chiffres. Vous savez qui a validé chaque passage.</p>
              </div>
              <div className="bx">
                <div className="bi">★</div>
                <h3>Tampons, points, cashback ou séances</h3>
                <p>Quatre types de cartes, adaptés à votre métier : boulangerie, coiffeur, restaurant, salle de sport…</p>
              </div>
              <div className="bx">
                <div className="bi">✦</div>
                <h3>Copilote IA <Soon /></h3>
                <p>Posez une question comme à un associé : il répond avec vos chiffres, propose une action et écrit le message.</p>
              </div>
              <div className="bx">
                <div className="bi">↻</div>
                <h3>Roue, défis, parrainage <Soon /></h3>
                <p>Une raison de revenir en plus du tampon. Tout sera réglable depuis votre espace.</p>
              </div>
              <div className="bx">
                <div className="bi">☆</div>
                <h3>Avis Google <Soon /></h3>
                <p>Après une visite, une note en un geste. Les bons avis vont sur Google, les autres arrivent chez vous, en privé.</p>
              </div>
              <div className="bx w3">
                <div className="bi">⌂</div>
                <h3>Pass Quartier et cartes cadeaux <Soon /></h3>
                <p>Les commerces voisins s&apos;échangent des clients, et vos clients achètent une carte cadeau depuis leur téléphone.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="wrap">
            <div className="sh"><h2>Du premier scan <span className="gt">à l&apos;habitué.</span></h2><p>Pas de matériel, pas d&apos;application à installer. Votre téléphone suffit.</p></div>
            <div className="steps4">
              <div className="stp"><span className="n">1</span><h3>Créez votre carte</h3><p>En trois minutes : nom, couleurs, récompense.</p></div>
              <div className="stp"><span className="n">2</span><h3>Affichez le QR code</h3><p>Imprimez l&apos;affiche et posez-la près de la caisse ou en vitrine.</p></div>
              <div className="stp"><span className="n">3</span><h3>Ils s&apos;inscrivent en 10 secondes</h3><p>Prénom, téléphone, et la carte est dans leur téléphone.</p></div>
              <div className="stp"><span className="n">4</span><h3>Ils reviennent</h3><p>Vous scannez leur carte à chaque passage, la récompense fait le reste.</p></div>
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="wrap">
            <div className="slab lockwrap">
              <div className="stack" style={{ gap: 16 }}>
                <span className="k">Bientôt</span>
                <h2>Vous leur parlerez <span className="gt">sur leur écran verrouillé.</span></h2>
                <p className="mute" style={{ fontSize: 17 }}>Pas de SMS payant, pas de boîte mail : votre message arrivera comme une notification, au bon moment.</p>
                <ul className="feat-l">
                  <li><b>Bienvenue</b><span>Le cadeau arrive dès l&apos;inscription.</span></li>
                  <li><b>Récompense proche</b><span>Plus qu&apos;un passage avant le cadeau.</span></li>
                  <li><b>Anniversaire</b><span>Le jour J, automatiquement.</span></li>
                  <li><b>Sur le départ</b><span>Quand il dépasse son rythme habituel.</span></li>
                </ul>
              </div>
              <div className="lock" aria-hidden>
                <div className="date">lundi</div>
                <div className="time">9:41</div>
                <div className="bub"><div className="ic">L</div><div><b>Boulangerie Lune</b><span>Plus qu&apos;un tampon avant votre viennoiserie offerte.</span></div></div>
              </div>
            </div>
          </div>
        </section>

        <section className="sec"><div className="wrap"><Roi /></div></section>

        <section className="sec" id="tarifs">
          <div className="wrap">
            <div className="sh" style={{ marginBottom: 22 }}><h2>Un prix simple. <span className="gt">Le premier mois offert.</span></h2><p>Rien à payer aujourd&apos;hui, aucun frais de mise en service, résiliable en un clic.</p></div>
            <Pricing />
          </div>
        </section>

        <section className="sec">
          <div className="wrap" style={{ maxWidth: 820 }}>
            <div className="sh" style={{ marginBottom: 20 }}><h2>Ce que tout le monde demande.</h2></div>
            <div className="faq">
              {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="wrap">
            <div className="slab final">
              <h2>Votre carte, prête <span className="gt">en 3 minutes.</span></h2>
              <p className="mute" style={{ fontSize: 18 }}>Vos premiers clients l&apos;ajoutent dès demain matin.</p>
              <div className="row" style={{ justifyContent: "center" }}>
                <Link className="btn primary big" href="/inscription">Essayer 1 mois offert</Link>
                <Link className="btn big" href="/connexion">J&apos;ai déjà un compte</Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="ft">
        <div className="wrap cols">
          <div className="stack" style={{ gap: 10 }}><Logo /><p className="mute small">La fidélité des commerces de quartier.</p></div>
          <div><b>Produit</b><a href="#fonctions">Fonctionnalités</a><a href="#tarifs">Tarifs</a><a href="#composer">Composer ma carte</a></div>
          <div><b>Accès</b><Link href="/connexion">Connexion commerçant</Link><Link href="/caisse">Caisse employé</Link><Link href="/mes-cartes">Mes cartes (clients)</Link><Link href="/inscription">Créer un compte</Link></div>
          <div><b>Légal</b><Link href="/mentions-legales">Mentions légales</Link><Link href="/cgv">CGV</Link><Link href="/confidentialite">Confidentialité</Link></div>
        </div>
        <p className="wrap xs mute" style={{ marginTop: 24 }}>© {new Date().getFullYear()} Ritournel. Les commerces et chiffres montrés en illustration sont des exemples.</p>
      </footer>
      <div className="mbar"><Link className="btn primary big block" href="/inscription">Essayer 1 mois offert</Link></div>
    </div>
  );
}
