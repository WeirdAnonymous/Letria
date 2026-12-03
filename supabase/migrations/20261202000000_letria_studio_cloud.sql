-- Armazenamento do Estúdio por conta. Cada usuário só pode acessar a própria obra.
create table if not exists public.letria_studio_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.letria_studio_data enable row level security;
grant select, insert, update, delete on table public.letria_studio_data to authenticated;

drop policy if exists "estudio: ler propria obra" on public.letria_studio_data;
create policy "estudio: ler propria obra"
  on public.letria_studio_data for select
  using (auth.uid() = user_id);

drop policy if exists "estudio: criar propria obra" on public.letria_studio_data;
create policy "estudio: criar propria obra"
  on public.letria_studio_data for insert
  with check (auth.uid() = user_id);

drop policy if exists "estudio: atualizar propria obra" on public.letria_studio_data;
create policy "estudio: atualizar propria obra"
  on public.letria_studio_data for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "estudio: excluir propria obra" on public.letria_studio_data;
create policy "estudio: excluir propria obra"
  on public.letria_studio_data for delete
  using (auth.uid() = user_id);
