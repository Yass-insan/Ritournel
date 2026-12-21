export const metadata = { title: "Politique de confidentialité" };
export default function Page() {
  return (
    <article className="stack">
      <h2>Politique de confidentialité</h2>
      <h3>Clients des commerces</h3>
      <p>Quand vous créez une carte de fidélité, le commerce concerné est responsable du traitement de vos données (prénom, téléphone ou e-mail, date d&apos;anniversaire facultative, historique de passages). Ritournel agit comme sous-traitant pour son compte. Ces données servent uniquement à gérer votre carte et, si vous l&apos;avez accepté, à vous envoyer les offres de ce commerce.</p>
      <p>Vous pouvez demander l&apos;accès, la rectification ou la suppression de vos données auprès du commerce ou en écrivant à [e-mail]. Les messages SMS contiennent un moyen de désinscription (STOP).</p>
      <h3>Commerçants</h3>
      <p>Ritournel traite les données de votre compte (nom, e-mail, informations de facturation) pour fournir le service et vous facturer. Les paiements sont traités par Stripe. Les données sont hébergées dans l&apos;Union européenne.</p>
      <h3>Conservation</h3>
      <p>Les données d&apos;un client sont conservées tant que sa carte est active, puis supprimées [durée à définir] après son dernier passage, ou immédiatement sur demande.</p>
    </article>
  );
}
