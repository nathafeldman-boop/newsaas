-- Appareil des visiteurs et des inscrits (10/12, Nathan : « dis-moi s'ils
-- sont sur téléphone ou sur PC ») : « mobile », « tablet » ou « desktop »,
-- déduit du navigateur. Rien d'autre n'est gardé du navigateur.
alter table public.lp_visits add column if not exists device text;
alter table public.profiles add column if not exists signup_device text;
