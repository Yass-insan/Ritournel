# Ritournel

La carte de fidélité digitale des commerces de quartier : carte web installable (puis Apple Wallet et Google Wallet), caisse avec QR code anti-fraude, tableau de bord, abonnement en ligne.

## Pile technique

| Rôle | Outil |
| --- | --- |
| Application et site | Next.js 16 (App Router, actions serveur), hébergé sur Vercel |
| Base de données et comptes | Supabase (PostgreSQL en Europe, authentification, RLS) |
| Paiement | Stripe Billing (abonnement, essai de 30 jours, TVA automatique, factures, portail client) |
| Tests | Vitest (logique métier + base de données réelle) et GitHub Actions |

## Ce qui est en place

- **Commerçant** : inscription, connexion par mot de passe ou lien magique, mot de passe oublié, double authentification (TOTP).
- **Onboarding** : création du commerce avec des réglages adaptés au métier.
- **Ma carte** : tampons, points, cashback ou abonnement à séances ; couleurs ; récompense ; cadeau de bienvenue ; aperçu en direct.
- **Affiche QR** imprimable : les clients scannent et créent leur carte en 10 secondes, avec consentements SMS / e-mail séparés.
- **Carte client** web, installable sur l'écran d'accueil, avec un **QR code qui change toutes les 30 secondes**, signé par le serveur.
- **Caisse** : scan caméra, douchette ou recherche manuelle ; montant ; récompense ; recharge. Validation côté serveur, anti-doublon, alertes anti-fraude.
- **Employés** : chaque employé a son code à 4 chiffres (haché), utilisable seulement sur un appareil de caisse enregistré par le gérant ; blocage après 5 erreurs.
- **Clients** : liste, recherche, fiche, historique, note, **export et suppression RGPD**.
- **Tableau de bord** : chiffre d'affaires des clients revenus, passages, clients proches de la récompense, sur le départ, perdus.
- **Abonnement** : 9,99 € / mois à l'année ou 14,99 € / mois, premier mois offert une seule fois ; statut synchronisé par webhook Stripe.
- **Admin** : console réservée aux comptes admin avec double authentification ; suspension d'un commerce ; journal des actions sensibles.

## Sécurité

- Chaque table a la **RLS** activée : un commerçant ne lit que les lignes de ses commerces. Testé dans `tests/db`.
- Les écritures sensibles (passage, récompense, inscription client) passent par des **fonctions SQL atomiques** réservées au serveur.
- Les colonnes d'abonnement ne sont modifiables que par le webhook Stripe ; le hachage des codes employés n'est jamais lisible depuis le navigateur.
- **Journal en ajout seul** des actions sensibles (passages forcés, suppressions, changements de programme, employés, facturation).
- Limitation de débit sur les codes employés, les inscriptions clients et les QR codes.
- En-têtes de sécurité (HSTS, anti-iframe, etc.).

## Démarrer en local

```bash
npm install
cp .env.example .env.local   # puis renseignez les valeurs
npm run dev
```

### Base de données Supabase

1. Créez un projet Supabase **en région Europe (Francfort ou Paris)**.
2. Appliquez les migrations : `npx supabase link --project-ref <ref>` puis `npx supabase db push`
   (ou collez le contenu de `supabase/migrations/*.sql` dans l'éditeur SQL).
3. Authentication > URL Configuration : *Site URL* = votre domaine, et ajoutez `https://votre-domaine/auth/confirm` aux *Redirect URLs*.
4. Authentication > Sign In / Providers > Email : activez la confirmation d'e-mail.
5. Authentication > Multi-Factor : activez TOTP.
6. Pour vous nommer admin : `update profiles set is_admin = true where id = '<votre id utilisateur>';`

### Stripe

1. Créez un produit **Commerce** avec deux prix récurrents : 14,99 € par mois et 119,88 € par an (HT).
2. Activez **Stripe Tax** et le **portail client** (Settings > Billing > Customer portal : annulation, changement de carte, factures).
3. Ajoutez un webhook vers `https://votre-domaine/api/stripe/webhook` avec les événements
   `checkout.session.completed`, `customer.subscription.*`, `invoice.payment_failed`.

### Tests

```bash
npm test                          # logique métier
TEST_DATABASE_URL=postgres://postgres@localhost:5432/postgres npm test   # + tests de la base
```

Les tests de base recréent une base jetable, y appliquent une imitation minimale de Supabase (`supabase/tests/supabase-stub.sql`) puis les migrations.

## Prochaines étapes

- Cartes Apple Wallet et Google Wallet (comptes développeur nécessaires), mise à jour à distance des cartes installées.
- Prestataire SMS et e-mail : relances automatiques, campagnes, anniversaire, gestion du STOP.
- Caisse hors ligne (file d'attente locale synchronisée au retour du réseau).
- Site vitrine complet repris du prototype, statistiques de visite et bandeau cookies.
- Intégrations caisse (SumUp, Zettle, Square).
