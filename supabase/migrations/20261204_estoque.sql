-- 04/12/2026: estoque simples (poucos itens). custo = unitário sem DIFAL; icms da compra; qtd disponível.
create table public.estoque (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pn text, nome text not null check (length(nome) between 1 and 200), custo numeric(14,2) not null default 0, icms numeric(6,3), qtd numeric(12,2) not null default 0,
  fornecedor text, data date not null default current_date, obs text, criado_em timestamptz not null default now());
alter table public.estoque enable row level security;
create policy estoque_dono on public.estoque for all to authenticated using (user_id = auth.uid() and public.is_dono()) with check (user_id = auth.uid() and public.is_dono());
revoke all on public.estoque from anon;
grant select, insert, update, delete on public.estoque to authenticated;
grant select, insert, update, delete on public.estoque to service_role;
