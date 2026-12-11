-- Liste de tâches du dashboard (11/12, Nathan : « une liste de tâches pour
-- moi et Marceau »). Une ligne par tâche et par jour ; lecture et écriture par
-- le serveur seulement (clé service).
create table if not exists public.admin_tasks (
  id bigint generated always as identity primary key,
  day date not null,
  assignee text not null check (assignee in ('nathan','marceau','claude')),
  title text not null,
  detail text,
  minutes int,
  position int not null default 0,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists admin_tasks_day on public.admin_tasks (day, assignee, position);
alter table public.admin_tasks enable row level security;
