-- Avis d'abonnés payants (12/12, Nathan : « écrire à 5 abonnés payants et me
-- prévenir sur le dash quand ils répondent »). Une ligne par demande, avec un
-- jeton secret pour le lien de l'email (/avis/<jeton>). Serveur seulement.
create table if not exists public.customer_feedback (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  first_name text,
  why_paid text,
  almost_left text,
  can_quote boolean not null default false,
  sent_at timestamptz,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.customer_feedback enable row level security;
