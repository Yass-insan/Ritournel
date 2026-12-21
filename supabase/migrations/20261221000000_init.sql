-- Ritournel : schéma initial
-- Principe de sécurité :
--   * Les commerçants (comptes Supabase) lisent et modifient leurs données via RLS.
--   * La caisse (employés avec code) et la carte client (lien secret) passent par le
--     serveur Next.js, qui utilise la clé service_role et vérifie lui-même les droits.
--   * Toutes les écritures sensibles (tampons, récompenses) passent par des fonctions
--     SQL atomiques réservées à service_role.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- types
create type public.mechanic as enum ('stamps', 'points', 'cashback', 'sub');
create type public.member_role as enum ('owner', 'manager');
create type public.sub_status as enum ('none', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'incomplete');
create type public.tx_type as enum ('join', 'visit', 'reward', 'adjust', 'cashback_spend', 'renew');
create type public.tx_source as enum ('qr', 'wallet', 'manual', 'dashboard', 'system');

-- ---------------------------------------------------------------- profils
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- commerces
create table public.shops (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$'),
  name text not null check (char_length(name) between 2 and 80),
  trade text not null default 'boulangerie',
  address text not null default '',
  logo_url text,
  -- programme de fidélité
  mechanic public.mechanic not null default 'stamps',
  goal integer not null default 10 check (goal between 1 and 1000),
  reward text not null default 'Une récompense offerte' check (char_length(reward) <= 120),
  welcome_gift text not null default '' check (char_length(welcome_gift) <= 120),
  min_amount_cents integer not null default 0 check (min_amount_cents >= 0),
  cashback_percent numeric(5, 2) not null default 5 check (cashback_percent between 0 and 50),
  min_interval_minutes integer not null default 10 check (min_interval_minutes between 0 and 1440),
  color_bg text not null default '#0e1611' check (color_bg ~ '^#[0-9a-fA-F]{6}$'),
  color_fg text not null default '#eef6f0' check (color_fg ~ '^#[0-9a-fA-F]{6}$'),
  color_accent text not null default '#2bff88' check (color_accent ~ '^#[0-9a-fA-F]{6}$'),
  -- abonnement (écrit uniquement par le webhook Stripe)
  plan text not null default 'commerce',
  billing_interval text not null default 'year' check (billing_interval in ('month', 'year')),
  subscription_status public.sub_status not null default 'none',
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  -- administration
  suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.shop_members (
  shop_id uuid not null references public.shops (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'owner',
  created_at timestamptz not null default now(),
  primary key (shop_id, user_id)
);
create index on public.shop_members (user_id);

-- paliers de récompense supplémentaires (ex. 5 tampons = un café)
create table public.reward_levels (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  at integer not null check (at > 0),
  label text not null check (char_length(label) between 1 and 120),
  unique (shop_id, at)
);

-- ---------------------------------------------------------------- équipe et caisse
create table public.staff (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  role_label text not null default 'Vendeur',
  pin_hash text not null,
  active boolean not null default true,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);
create index on public.staff (shop_id);

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null default 'Caisse',
  created_by uuid references auth.users (id) on delete set null,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.devices (shop_id);

-- ---------------------------------------------------------------- clients et cartes
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  phone text check (phone is null or phone ~ '^\+[1-9][0-9]{6,14}$'),
  email text check (email is null or position('@' in email) > 1),
  birthday date,
  note text not null default '',
  consent_sms boolean not null default false,
  consent_email boolean not null default false,
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  check (phone is not null or email is not null)
);
create unique index customers_shop_phone on public.customers (shop_id, phone) where phone is not null;
create unique index customers_shop_email on public.customers (shop_id, lower(email)) where email is not null;

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  customer_id uuid not null unique references public.customers (id) on delete cascade,
  -- jeton secret de l'URL de la carte (/carte/<token>), 32 octets aléatoires
  public_token text not null unique default encode(gen_random_bytes(24), 'hex'),
  stamps integer not null default 0 check (stamps >= 0),
  points integer not null default 0 check (points >= 0),
  cashback_cents integer not null default 0 check (cashback_cents >= 0),
  sessions_left integer not null default 0 check (sessions_left >= 0),
  visits integer not null default 0,
  rewards_redeemed integer not null default 0,
  total_spent_cents bigint not null default 0,
  last_visit_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.cards (shop_id);

create table public.transactions (
  id bigint generated always as identity primary key,
  shop_id uuid not null references public.shops (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  type public.tx_type not null,
  source public.tx_source not null,
  amount_cents integer not null default 0,
  delta integer not null default 0,
  staff_id uuid references public.staff (id) on delete set null,
  device_id uuid references public.devices (id) on delete set null,
  actor_user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.transactions (shop_id, created_at desc);
create index on public.transactions (card_id, created_at desc);

-- ---------------------------------------------------------------- journal et alertes
create table public.audit_log (
  id bigint generated always as identity primary key,
  shop_id uuid references public.shops (id) on delete set null,
  actor_user_id uuid,
  actor_staff_id uuid,
  action text not null,
  target text,
  details jsonb not null default '{}',
  ip inet,
  created_at timestamptz not null default now()
);
create index on public.audit_log (shop_id, created_at desc);

create table public.fraud_alerts (
  id bigint generated always as identity primary key,
  shop_id uuid not null references public.shops (id) on delete cascade,
  card_id uuid references public.cards (id) on delete cascade,
  staff_id uuid references public.staff (id) on delete set null,
  message text not null,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.fraud_alerts (shop_id, resolved);

-- ---------------------------------------------------------------- technique
create table public.stripe_events (
  id text primary key,
  type text not null,
  processed_at timestamptz not null default now()
);

create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  hits integer not null
);

-- ================================================================ fonctions
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
create trigger shops_touch before update on public.shops
  for each row execute function public.touch_updated_at();

-- le journal est en ajout seul
create or replace function public.audit_log_immutable() returns trigger
language plpgsql as $$ begin raise exception 'audit_log est en ajout seul'; end $$;
create trigger audit_log_no_update before update or delete on public.audit_log
  for each row execute function public.audit_log_immutable();

-- profil créé automatiquement à l'inscription
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- appartenance à un commerce (utilisée par les politiques RLS)
create or replace function public.is_shop_member(p_shop uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.shop_members where shop_id = p_shop and user_id = auth.uid());
$$;

create or replace function public.is_shop_owner(p_shop uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.shop_members where shop_id = p_shop and user_id = auth.uid() and role = 'owner');
$$;

-- admin : drapeau en base ET double authentification validée sur la session
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

-- création d'un commerce par un utilisateur connecté (devient propriétaire)
create or replace function public.create_shop(
  p_name text, p_slug text, p_trade text, p_mechanic public.mechanic,
  p_goal integer, p_reward text, p_welcome text, p_interval text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'non connecté' using errcode = '28000'; end if;
  if (select count(*) from public.shop_members where user_id = auth.uid() and role = 'owner') >= 5 then
    raise exception 'limite de commerces atteinte';
  end if;
  insert into public.shops (name, slug, trade, mechanic, goal, reward, welcome_gift, billing_interval)
  values (p_name, p_slug, p_trade, p_mechanic, p_goal, p_reward, coalesce(p_welcome, ''), coalesce(p_interval, 'year'))
  returning id into v_id;
  insert into public.shop_members (shop_id, user_id, role) values (v_id, auth.uid(), 'owner');
  insert into public.audit_log (shop_id, actor_user_id, action) values (v_id, auth.uid(), 'shop.create');
  return v_id;
end $$;

-- limitation de débit générique : renvoie true si la requête est autorisée
create or replace function public.hit_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql security definer set search_path = public as $$
declare v_hits integer;
begin
  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  return v_hits <= p_max;
end $$;

-- Enregistre un passage en caisse, de façon atomique.
-- Renvoie l'état de la carte après le passage, ou lève une exception métier :
--   'shop_inactive', 'card_not_found', 'too_soon', 'below_minimum', 'no_sessions'
create or replace function public.record_visit(
  p_shop uuid, p_card uuid, p_amount_cents integer, p_source public.tx_source,
  p_staff uuid default null, p_device uuid default null, p_actor uuid default null,
  p_force boolean default false
) returns public.cards
language plpgsql security definer set search_path = public as $$
declare
  s public.shops;
  c public.cards;
  v_delta integer := 0;
  v_recent integer;
begin
  select * into s from public.shops where id = p_shop;
  if not found or s.suspended or s.subscription_status not in ('trialing', 'active', 'past_due') then
    raise exception 'shop_inactive';
  end if;

  select * into c from public.cards where id = p_card and shop_id = p_shop for update;
  if not found then raise exception 'card_not_found'; end if;

  if coalesce(p_amount_cents, 0) < 0 or coalesce(p_amount_cents, 0) > 1000000 then
    raise exception 'invalid_amount';
  end if;

  -- anti-doublon : un seul passage par intervalle, sauf validation du gérant
  if not p_force and c.last_visit_at is not null
     and c.last_visit_at > now() - make_interval(mins => s.min_interval_minutes) then
    raise exception 'too_soon';
  end if;

  if s.mechanic in ('stamps', 'points') and s.min_amount_cents > 0
     and p_amount_cents is not null and p_amount_cents < s.min_amount_cents then
    raise exception 'below_minimum';
  end if;

  if s.mechanic = 'stamps' then
    v_delta := 1;
    c.stamps := c.stamps + 1;
  elsif s.mechanic = 'points' then
    v_delta := greatest(floor(coalesce(p_amount_cents, 0) / 100.0)::integer, 0);
    c.points := c.points + v_delta;
  elsif s.mechanic = 'cashback' then
    v_delta := floor(coalesce(p_amount_cents, 0) * s.cashback_percent / 100.0)::integer;
    c.cashback_cents := c.cashback_cents + v_delta;
  elsif s.mechanic = 'sub' then
    if c.sessions_left <= 0 then raise exception 'no_sessions'; end if;
    v_delta := -1;
    c.sessions_left := c.sessions_left - 1;
  end if;

  update public.cards set
    stamps = c.stamps, points = c.points, cashback_cents = c.cashback_cents,
    sessions_left = c.sessions_left, visits = visits + 1,
    total_spent_cents = total_spent_cents + coalesce(p_amount_cents, 0),
    last_visit_at = now()
  where id = c.id
  returning * into c;

  insert into public.transactions (shop_id, card_id, type, source, amount_cents, delta, staff_id, device_id, actor_user_id)
  values (p_shop, c.id, 'visit', p_source, coalesce(p_amount_cents, 0), v_delta, p_staff, p_device, p_actor);

  -- alerte anti-fraude : plus de 3 passages manuels par le même employé en 10 minutes
  if p_staff is not null then
    select count(*) into v_recent from public.transactions
     where staff_id = p_staff and type = 'visit' and source = 'manual'
       and created_at > now() - interval '10 minutes';
    if v_recent > 3 then
      insert into public.fraud_alerts (shop_id, card_id, staff_id, message)
      values (p_shop, c.id, p_staff, v_recent || ' passages saisis à la main en 10 minutes');
    end if;
  end if;

  if p_force then
    insert into public.audit_log (shop_id, actor_user_id, actor_staff_id, action, target)
    values (p_shop, p_actor, p_staff, 'visit.force', c.id::text);
  end if;

  return c;
end $$;

-- Utilise la récompense (tampons / points), dépense la cagnotte, ou recharge un abonnement.
create or replace function public.redeem(
  p_shop uuid, p_card uuid, p_amount_cents integer default null,
  p_staff uuid default null, p_device uuid default null, p_actor uuid default null
) returns public.cards
language plpgsql security definer set search_path = public as $$
declare s public.shops; c public.cards; v_delta integer; v_type public.tx_type := 'reward';
begin
  select * into s from public.shops where id = p_shop;
  if not found or s.suspended then raise exception 'shop_inactive'; end if;
  select * into c from public.cards where id = p_card and shop_id = p_shop for update;
  if not found then raise exception 'card_not_found'; end if;

  if s.mechanic = 'stamps' then
    if c.stamps < s.goal then raise exception 'not_enough'; end if;
    v_delta := -s.goal; c.stamps := c.stamps - s.goal;
  elsif s.mechanic = 'points' then
    if c.points < s.goal then raise exception 'not_enough'; end if;
    v_delta := -s.goal; c.points := c.points - s.goal;
  elsif s.mechanic = 'cashback' then
    v_type := 'cashback_spend';
    v_delta := -least(coalesce(p_amount_cents, c.cashback_cents), c.cashback_cents);
    if v_delta = 0 then raise exception 'not_enough'; end if;
    c.cashback_cents := c.cashback_cents + v_delta;
  else
    v_type := 'renew';
    v_delta := s.goal; c.sessions_left := c.sessions_left + s.goal;
  end if;

  update public.cards set stamps = c.stamps, points = c.points, cashback_cents = c.cashback_cents,
    sessions_left = c.sessions_left,
    rewards_redeemed = rewards_redeemed + case when v_type = 'reward' then 1 else 0 end
  where id = c.id returning * into c;

  insert into public.transactions (shop_id, card_id, type, source, delta, staff_id, device_id, actor_user_id)
  values (p_shop, c.id, v_type, 'manual', v_delta, p_staff, p_device, p_actor);
  return c;
end $$;

-- Inscription d'un client depuis la page publique du commerce (appelée par le serveur).
create or replace function public.join_program(
  p_shop uuid, p_name text, p_phone text, p_email text,
  p_consent_sms boolean, p_consent_email boolean, p_birthday date default null
) returns public.cards
language plpgsql security definer set search_path = public as $$
declare v_cust uuid; c public.cards; s public.shops;
begin
  select * into s from public.shops where id = p_shop;
  if not found or s.suspended or s.subscription_status not in ('trialing', 'active', 'past_due') then
    raise exception 'shop_inactive';
  end if;

  select id into v_cust from public.customers
   where shop_id = p_shop and ((p_phone is not null and phone = p_phone)
      or (p_email is not null and lower(email) = lower(p_email)))
   limit 1;

  if v_cust is null then
    insert into public.customers (shop_id, name, phone, email, birthday, consent_sms, consent_email, consent_at)
    values (p_shop, p_name, p_phone, p_email, p_birthday, coalesce(p_consent_sms, false), coalesce(p_consent_email, false),
            case when p_consent_sms or p_consent_email then now() end)
    returning id into v_cust;
    insert into public.cards (shop_id, customer_id, sessions_left)
    values (p_shop, v_cust, case when s.mechanic = 'sub' then s.goal else 0 end)
    returning * into c;
    insert into public.transactions (shop_id, card_id, type, source) values (p_shop, c.id, 'join', 'system');
  else
    select * into c from public.cards where customer_id = v_cust;
  end if;
  return c;
end $$;


-- Indicateurs du tableau de bord (réservé aux membres du commerce)
create or replace function public.shop_dashboard(p_shop uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb; s public.shops;
begin
  if not (public.is_shop_member(p_shop) or public.is_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into s from public.shops where id = p_shop;
  with v as (
    select t.card_id, t.amount_cents, t.created_at,
           row_number() over (partition by t.card_id order by t.created_at) as n
      from public.transactions t where t.shop_id = p_shop and t.type = 'visit'
  )
  select jsonb_build_object(
    'customers', (select count(*) from public.cards where shop_id = p_shop),
    'new_30', (select count(*) from public.cards where shop_id = p_shop and created_at > now() - interval '30 days'),
    'new_prev', (select count(*) from public.cards where shop_id = p_shop and created_at between now() - interval '60 days' and now() - interval '30 days'),
    'visits_30', (select count(*) from v where created_at > now() - interval '30 days'),
    'visits_prev', (select count(*) from v where created_at between now() - interval '60 days' and now() - interval '30 days'),
    'returning_revenue_30', (select coalesce(sum(amount_cents), 0) from v where n > 1 and created_at > now() - interval '30 days'),
    'returning_revenue_prev', (select coalesce(sum(amount_cents), 0) from v where n > 1 and created_at between now() - interval '60 days' and now() - interval '30 days'),
    'active_30', (select count(*) from public.cards where shop_id = p_shop and last_visit_at > now() - interval '30 days'),
    'away', (select count(*) from public.cards where shop_id = p_shop and visits > 1 and last_visit_at between now() - interval '45 days' and now() - interval '21 days'),
    'lost', (select count(*) from public.cards where shop_id = p_shop and visits > 0 and last_visit_at < now() - interval '45 days'),
    'close_to_reward', (select count(*) from public.cards where shop_id = p_shop and (
        (s.mechanic = 'stamps' and stamps < s.goal and s.goal - stamps <= 2) or
        (s.mechanic = 'points' and points < s.goal and s.goal - points <= greatest(s.goal / 10, 1)))),
    'rewards_30', (select count(*) from public.transactions where shop_id = p_shop and type = 'reward' and created_at > now() - interval '30 days'),
    'weeks', (select coalesce(jsonb_agg(jsonb_build_object('week', w, 'visits', c) order by w), '[]') from (
        select date_trunc('week', created_at)::date as w, count(*) as c from v
         where created_at > now() - interval '12 weeks' group by 1) x)
  ) into r;
  return r;
end $$;

-- ================================================================ droits
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- utilisateurs connectés : lecture et écriture limitées, toujours filtrées par RLS
grant select, update on public.profiles to authenticated;
grant select on public.shops to authenticated;
grant update (name, trade, address, logo_url, mechanic, goal, reward, welcome_gift, min_amount_cents,
  cashback_percent, min_interval_minutes, color_bg, color_fg, color_accent) on public.shops to authenticated;
grant select on public.shop_members to authenticated;
grant select, insert, update, delete on public.reward_levels to authenticated;
grant select on public.staff to authenticated;
grant select, update (name) on public.devices to authenticated;
grant select, update (name, note, birthday, consent_sms, consent_email) on public.customers to authenticated;
grant select on public.cards, public.transactions, public.fraud_alerts, public.audit_log to authenticated;
grant update (resolved) on public.fraud_alerts to authenticated;
grant execute on function public.create_shop(text, text, text, public.mechanic, integer, text, text, text) to authenticated;
grant execute on function public.is_shop_member(uuid), public.is_shop_owner(uuid), public.is_admin() to authenticated;
grant execute on function public.shop_dashboard(uuid) to authenticated;

-- ================================================================ RLS
alter table public.profiles enable row level security;
alter table public.shops enable row level security;
alter table public.shop_members enable row level security;
alter table public.reward_levels enable row level security;
alter table public.staff enable row level security;
alter table public.devices enable row level security;
alter table public.customers enable row level security;
alter table public.cards enable row level security;
alter table public.transactions enable row level security;
alter table public.audit_log enable row level security;
alter table public.fraud_alerts enable row level security;
alter table public.stripe_events enable row level security;
alter table public.rate_limits enable row level security;

create policy profiles_self on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_self_update on public.profiles for update using (id = auth.uid())
  with check (id = auth.uid() and is_admin = (select p.is_admin from public.profiles p where p.id = auth.uid()));

create policy shops_read on public.shops for select using (public.is_shop_member(id) or public.is_admin());
create policy shops_update on public.shops for update using (public.is_shop_owner(id)) with check (public.is_shop_owner(id));

create policy members_read on public.shop_members for select using (user_id = auth.uid() or public.is_shop_member(shop_id) or public.is_admin());

create policy levels_all on public.reward_levels for all
  using (public.is_shop_member(shop_id)) with check (public.is_shop_owner(shop_id));

create policy staff_read on public.staff for select using (public.is_shop_member(shop_id));
create policy devices_read on public.devices for select using (public.is_shop_member(shop_id));
create policy devices_update on public.devices for update using (public.is_shop_owner(shop_id));

create policy customers_read on public.customers for select using (public.is_shop_member(shop_id));
create policy customers_update on public.customers for update using (public.is_shop_member(shop_id)) with check (public.is_shop_member(shop_id));
create policy cards_read on public.cards for select using (public.is_shop_member(shop_id));
create policy tx_read on public.transactions for select using (public.is_shop_member(shop_id));
create policy audit_read on public.audit_log for select using (public.is_shop_owner(shop_id) or public.is_admin());
create policy fraud_read on public.fraud_alerts for select using (public.is_shop_member(shop_id));
create policy fraud_update on public.fraud_alerts for update using (public.is_shop_owner(shop_id));
-- stripe_events et rate_limits : aucune politique, donc inaccessibles hors service_role

-- la colonne pin_hash ne doit jamais sortir vers le navigateur
revoke select on public.staff from authenticated;
grant select (id, shop_id, name, role_label, active, locked_until, created_at) on public.staff to authenticated;
