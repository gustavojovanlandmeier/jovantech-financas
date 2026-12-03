-- Aplicado no projeto Supabase dccsbhlzmtrvlkinurpb (jovantech-financas) em 03/12/2026.
-- Dono único: o primeiro usuário cadastrado vira o dono; ninguém mais acessa dados.
create table public.dono (user_id uuid primary key references auth.users(id) on delete cascade, criado_em timestamptz not null default now());
alter table public.dono enable row level security;
create policy dono_self on public.dono for select to authenticated using (user_id = auth.uid());
create or replace function public.is_dono() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.dono where user_id = auth.uid()) $$;
revoke all on function public.is_dono() from public, anon;
grant execute on function public.is_dono() to authenticated;
create or replace function public.primeiro_dono() returns trigger language plpgsql security definer set search_path = public as $$
begin if not exists (select 1 from public.dono) then insert into public.dono(user_id) values (new.id); end if; return new; end $$;
create trigger primeiro_dono after insert on auth.users for each row execute function public.primeiro_dono();
revoke execute on function public.primeiro_dono() from public, anon, authenticated;

create table public.config (user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  aliq_revenda numeric(6,3) not null default 7.47, aliq_servico numeric(6,3) not null default 9, icms_rs numeric(6,3) not null default 17,
  ini_pj numeric(14,2) not null default 0, ini_pf numeric(14,2) not null default 0, validade_dias int not null default 7,
  condicoes text not null default '', empresa jsonb not null default '{}'::jsonb, atualizado_em timestamptz not null default now());
create table public.clientes (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  cnpj text, razao_social text not null check (length(razao_social) between 1 and 200), nome_fantasia text, contato text, email text, telefone text, whatsapp text,
  cep text, logradouro text, numero text, complemento text, bairro text, cidade text, uf text, situacao text, atividade text, obs text, criado_em timestamptz not null default now());
create unique index clientes_cnpj_uk on public.clientes(user_id, cnpj) where cnpj is not null and cnpj <> '';
create table public.lancamentos (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('venda','servico','despesa','retirada','gasto','receita')), descricao text not null check (length(descricao) between 1 and 200),
  valor numeric(14,2) not null check (valor > 0), custo numeric(14,2), data date not null, venc date, pg date, pago boolean not null default true,
  cliente_id uuid references public.clientes(id) on delete set null, cliente_nome text, nota boolean not null default false, cat text, fixa boolean not null default false,
  orcamento_id uuid, criado_em timestamptz not null default now());
create index lanc_user_data on public.lancamentos(user_id, data);
create table public.orcamentos (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  numero int not null default 0, cliente_id uuid references public.clientes(id) on delete set null, cliente_nome text, data date not null default current_date, validade date,
  status text not null default 'rascunho' check (status in ('rascunho','enviado','aprovado','recusado')), itens jsonb not null default '[]'::jsonb,
  obs text not null default '', condicoes text not null default '', desconto numeric(14,2) not null default 0, total_venda numeric(14,2) not null default 0,
  total_compra numeric(14,2) not null default 0, lancado boolean not null default false, criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now());
create unique index orc_numero_uk on public.orcamentos(user_id, numero);
create or replace function public.orc_numero() returns trigger language plpgsql set search_path = public as $$
begin if new.numero is null or new.numero = 0 then select coalesce(max(numero),0)+1 into new.numero from public.orcamentos where user_id = new.user_id; end if;
  new.atualizado_em := now(); return new; end $$;
create trigger orc_numero before insert on public.orcamentos for each row execute function public.orc_numero();
create or replace function public.orc_upd() returns trigger language plpgsql set search_path = public as $$ begin new.atualizado_em := now(); new.numero := old.numero; return new; end $$;
create trigger orc_upd before update on public.orcamentos for each row execute function public.orc_upd();
alter table public.lancamentos add constraint lanc_orc_fk foreign key (orcamento_id) references public.orcamentos(id) on delete set null;
do $$ declare t text; begin
  foreach t in array array['config','clientes','lancamentos','orcamentos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all to authenticated using (user_id = auth.uid() and public.is_dono()) with check (user_id = auth.uid() and public.is_dono())', t||'_dono', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop; end $$;
revoke all on public.dono from anon; grant select on public.dono to authenticated; grant select, insert, update, delete on public.dono to service_role;
