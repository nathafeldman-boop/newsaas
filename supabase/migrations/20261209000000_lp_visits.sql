-- Visites de la page d'accueil (9/12, Nathan : « une personne qui arrive sur
-- la LP, c'est une visite […] fais par IP, et compte Google »). Une ligne par
-- personne et par jour (heure de Paris) : la même adresse IP, le même
-- navigateur (cookie) ou le même compte ne comptent qu'une fois dans la
-- journée. L'IP n'est jamais stockée en clair : seulement une empreinte
-- salée, différente chaque jour.
create table if not exists public.lp_visits (
  id bigint generated always as identity primary key,
  day date not null,
  ip_hash text not null,
  visitor_id text not null,
  user_id uuid references auth.users (id) on delete set null,
  utm_source text,
  referrer_host text,
  created_at timestamptz not null default now()
);

create unique index if not exists lp_visits_day_ip on public.lp_visits (day, ip_hash);
create unique index if not exists lp_visits_day_visitor on public.lp_visits (day, visitor_id);
create unique index if not exists lp_visits_day_user on public.lp_visits (day, user_id) where user_id is not null;
create index if not exists lp_visits_created_at on public.lp_visits (created_at);

-- Lecture et écriture par le serveur seulement (clé service) : aucune règle
-- d'accès pour les visiteurs.
alter table public.lp_visits enable row level security;
