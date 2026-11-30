-- Limite diário compartilhado entre instâncias + registro de consumo por conta/visitante.
-- Rode no SQL Editor do Supabase e defina SUPABASE_SERVICE_ROLE_KEY no servidor do Letria.

-- Ordem segura: este arquivo cria letria_data (se ainda não existir) ANTES do gatilho,
-- então pode ser rodado num projeto Supabase novo ou num que já tem a tabela.
create table if not exists public.letria_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.letria_data to authenticated;
grant all on public.letria_data to service_role;
alter table public.letria_data enable row level security;
drop policy if exists "ler o proprio" on public.letria_data;
create policy "ler o proprio" on public.letria_data for select to authenticated using (auth.uid() = user_id);
drop policy if exists "criar o proprio" on public.letria_data;
create policy "criar o proprio" on public.letria_data for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "atualizar o proprio" on public.letria_data;
create policy "atualizar o proprio" on public.letria_data for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "apagar o proprio" on public.letria_data;
create policy "apagar o proprio" on public.letria_data for delete to authenticated using (auth.uid() = user_id);

create table if not exists public.letria_usage (
  visitor_key text not null,
  day date not null,
  requests integer not null default 0,
  input_chars bigint not null default 0,
  output_chars bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (visitor_key, day)
);

alter table public.letria_usage enable row level security;
-- Sem políticas: navegador (anon/authenticated) não lê nem escreve. Só o servidor (service_role).
revoke all on public.letria_usage from anon, authenticated;
grant all on public.letria_usage to service_role;

create or replace function public.letria_consume_request(p_key text, p_limit integer, p_input_chars bigint default 0)
returns table (allowed boolean, used integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used integer;
begin
  insert into public.letria_usage as u (visitor_key, day, requests, input_chars)
  values (p_key, (now() at time zone 'utc')::date, 1, p_input_chars)
  on conflict (visitor_key, day) do update
    set requests = u.requests + 1,
        input_chars = u.input_chars + excluded.input_chars,
        updated_at = now()
    where u.requests < p_limit
  returning u.requests into v_used;

  if v_used is null then
    return query select false, p_limit;
  else
    return query select true, v_used;
  end if;
end;
$$;

create or replace function public.letria_record_output(p_key text, p_output_chars bigint)
returns void
language sql
security definer
set search_path = public
as $$
  update public.letria_usage
     set output_chars = output_chars + p_output_chars, updated_at = now()
   where visitor_key = p_key and day = (now() at time zone 'utc')::date;
$$;

revoke all on function public.letria_consume_request(text, integer, bigint) from public, anon, authenticated;
revoke all on function public.letria_record_output(text, bigint) from public, anon, authenticated;
grant execute on function public.letria_consume_request(text, integer, bigint) to service_role;
grant execute on function public.letria_record_output(text, bigint) to service_role;

-- Versões anteriores dos dados sincronizados, para recuperar algo sobrescrito.
create table if not exists public.letria_data_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  data jsonb not null,
  saved_at timestamptz not null default now()
);
create index if not exists letria_data_history_user on public.letria_data_history (user_id, saved_at desc);
alter table public.letria_data_history enable row level security;
grant select, delete on public.letria_data_history to authenticated;
grant all on public.letria_data_history to service_role;
drop policy if exists "dono lê o histórico" on public.letria_data_history;
create policy "dono lê o histórico" on public.letria_data_history
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "dono apaga o histórico" on public.letria_data_history;
create policy "dono apaga o histórico" on public.letria_data_history
  for delete to authenticated using (auth.uid() = user_id);

-- Cada vez que a nuvem é sobrescrita, guarda a versão anterior (mantém as 5 últimas).
create or replace function public.letria_keep_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.data is distinct from new.data then
    insert into public.letria_data_history (user_id, data) values (old.user_id, old.data);
    delete from public.letria_data_history
     where user_id = old.user_id
       and id not in (
         select id from public.letria_data_history
          where user_id = old.user_id order by saved_at desc limit 5
       );
  end if;
  return new;
end;
$$;

drop trigger if exists letria_data_keep_history on public.letria_data;
create trigger letria_data_keep_history
  before update on public.letria_data
  for each row execute function public.letria_keep_history();

-- Conferência (rode depois): deve listar as 3 tabelas e o gatilho.
-- select table_name from information_schema.tables where table_schema='public' and table_name like 'letria_%';
-- select tgname from pg_trigger where tgname = 'letria_data_keep_history';
