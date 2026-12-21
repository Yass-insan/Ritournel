-- Console super admin : notes internes par commerce et réglages globaux du site.
-- Les deux tables n'ont aucune politique RLS : seules les requêtes serveur (clé secrète) y accèdent.

create table if not exists public.admin_notes (
  shop_id uuid primary key references public.shops (id) on delete cascade,
  note text not null default '' check (char_length(note) <= 4000),
  updated_at timestamptz not null default now()
);
alter table public.admin_notes enable row level security;
revoke all on public.admin_notes from anon, authenticated;

create table if not exists public.app_settings (
  id smallint primary key default 1 check (id = 1),
  maintenance_message text not null default '' check (char_length(maintenance_message) <= 300),
  signup_open boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict do nothing;
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
