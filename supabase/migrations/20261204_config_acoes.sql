-- 04/12/2026: ações monitoradas (dashboards Principal e Pessoal): [{"s":"^BVSP","l":"IBOV","n":"IBOVESPA"},...]; null = lista padrão
alter table public.config add column if not exists acoes jsonb;
