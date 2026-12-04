-- 04/12/2026: layout dos dashboards (inicio, painel, dpessoal): {"painel":[{"id":"graf","w":4,"ht":"a","h":false},...]}
alter table public.config add column if not exists dash jsonb not null default '{}'::jsonb;
