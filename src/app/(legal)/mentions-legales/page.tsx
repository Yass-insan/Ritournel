export const metadata = { title: "Mentions légales" };
export default function Page() {
  return (
    <article className="stack">
      <h2>Mentions légales</h2>
      <p><b>Éditeur :</b> [Raison sociale], [forme juridique] au capital de [montant], RCS [ville] [numéro], siège : [adresse]. Directeur de la publication : [nom]. Contact : [e-mail].</p>
      <p><b>Hébergement :</b> Vercel Inc. (application) et Supabase (base de données, région Union européenne).</p>
    </article>
  );
}
