-- 04/12/2026: Carteira de Investimentos (aplicado no projeto dccsbhlzmtrvlkinurpb)
create table if not exists public.invest_pos (id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  corretora text not null check (corretora in ('binance','bybit','nomad','rico','outra')), simbolo text not null check (length(simbolo) between 1 and 30), rotulo text, nome text,
  classe text not null default 'us' check (classe in ('cm','us','br','rf','outro')), qtd numeric(24,10) not null default 0, preco_medio numeric(18,8), moeda text not null default 'USD' check (moeda in ('USD','BRL')),
  preco_ref numeric(18,8), origem text not null default 'manual' check (origem in ('manual','api')), atualizado timestamptz not null default now(), criado_em timestamptz not null default now());
create unique index if not exists invest_pos_uk on public.invest_pos(user_id, corretora, simbolo);
create table if not exists public.invest_hist (user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, data date not null, total_brl numeric(16,2) not null, custo_brl numeric(16,2), primary key (user_id, data));
-- chaves de API (somente leitura nas corretoras): o app só grava via chave_salvar; sem select para authenticated. A Edge Function corretoras-sync lê com service_role.
create table if not exists public.corretora_chave (user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, corretora text not null check (corretora in ('binance','bybit')),
  api_key text not null, api_secret text not null, criado_em timestamptz not null default now(), ultimo_sync timestamptz, ultimo_erro text, primary key (user_id, corretora));
-- RLS dono em invest_pos/invest_hist; corretora_chave sem acesso a anon/authenticated; funções chave_salvar, chave_remover, chaves_status (security definer, checam is_dono()).
