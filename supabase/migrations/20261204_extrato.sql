-- 04/12/2026: importação de extrato OFX (Sicredi). Cada movimento guardado pelo FITID (não duplica); conciliado com um lançamento ou ignorado.
create table public.extrato (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  conta text not null check (conta in ('pj','pf')), fitid text not null, data date not null, valor numeric(14,2) not null, memo text,
  status text not null default 'pendente' check (status in ('pendente','conciliado','ignorado')), lancamento_id uuid references public.lancamentos(id) on delete set null,
  criado_em timestamptz not null default now());
create unique index extrato_fitid_uk on public.extrato(user_id, conta, fitid);
alter table public.extrato enable row level security;
create policy extrato_dono on public.extrato for all to authenticated using (user_id = auth.uid() and public.is_dono()) with check (user_id = auth.uid() and public.is_dono());
revoke all on public.extrato from anon;
grant select, insert, update, delete on public.extrato to authenticated;
grant select, insert, update, delete on public.extrato to service_role;
-- saldo do banco informado no último OFX, por conta: {"pj":{"saldo":0,"data":"2026-12-04","acct":"..."},"pf":{...}}
alter table public.config add column if not exists bancos jsonb not null default '{}'::jsonb;
