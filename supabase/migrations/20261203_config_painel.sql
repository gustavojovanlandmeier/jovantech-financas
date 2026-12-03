alter table public.config add column if not exists painel jsonb not null default '[]'::jsonb;
