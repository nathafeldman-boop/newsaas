-- Jours où chaque utilisateur connecté a ouvert Stageio (11/12, garantie
-- 1 mois : « il faut s'être connecté 20 jours de suite »). Une ligne par
-- utilisateur et par jour (heure de Paris), écrite par /api/presence.
create table if not exists public.active_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

-- Lecture et écriture par le serveur seulement (clé service).
alter table public.active_days enable row level security;
