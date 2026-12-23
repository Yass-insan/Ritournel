-- Mesure d'audience anonyme du site vitrine : un compteur par jour et par page, sans cookie ni donnée personnelle.
create table public.site_stats (
  day date not null default (now() at time zone 'Europe/Paris')::date,
  path text not null check (char_length(path) between 1 and 64),
  views integer not null default 0 check (views >= 0),
  primary key (day, path)
);
alter table public.site_stats enable row level security;
revoke all on public.site_stats from anon, authenticated;

create or replace function public.bump_site_view(p_path text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.site_stats (day, path, views)
  values ((now() at time zone 'Europe/Paris')::date, p_path, 1)
  on conflict (day, path) do update set views = public.site_stats.views + 1;
$$;
revoke all on function public.bump_site_view(text) from public, anon, authenticated;
grant execute on function public.bump_site_view(text) to service_role;
