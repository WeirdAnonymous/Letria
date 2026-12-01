-- Perfil mínimo do Letria. O modo é escolhido uma única vez por conta.
-- Não há políticas de UPDATE ou DELETE para usuários comuns.
create table if not exists public.letria_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  content_mode text not null check (content_mode in ('juvenile', 'adult')),
  mode_locked_at timestamptz not null default now()
);

alter table public.letria_profiles enable row level security;
grant select, insert on table public.letria_profiles to authenticated;

drop policy if exists "ler o proprio modo letria" on public.letria_profiles;
create policy "ler o proprio modo letria"
  on public.letria_profiles for select
  using (auth.uid() = user_id);

drop policy if exists "definir modo letria uma vez" on public.letria_profiles;
create policy "definir modo letria uma vez"
  on public.letria_profiles for insert
  with check (auth.uid() = user_id);

-- Intencionalmente não criar políticas de UPDATE ou DELETE.
