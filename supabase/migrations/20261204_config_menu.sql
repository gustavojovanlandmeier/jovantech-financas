-- 04/12/2026: ordem/ocultos do menu lateral: {"nav":[["g","Visão"],["painel"],...],"oc":["chave",...]}
alter table public.config add column if not exists menu jsonb not null default '{}'::jsonb;
