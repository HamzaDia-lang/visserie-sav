-- =====================================================================
--  Stockage des données lourdes de la borne (images, modèles 3D, catalogue)
--  À lancer une fois dans Supabase : SQL Editor > New query > Run.
--  Sans effet sur les tables et les fonctions vis_* du site.
-- =====================================================================
-- Un espace « borne », lisible par tout le monde (comme le site), où personne ne peut écrire
-- sans la clé secrète du projet : aucune règle d'écriture n'est créée.
insert into storage.buckets (id, name, public, file_size_limit)
values ('borne', 'borne', true, 52428800)
on conflict (id) do update set public = true, file_size_limit = 52428800;

-- Contrôle : doit renvoyer une ligne « borne | true ».
select id, public from storage.buckets where id = 'borne';
