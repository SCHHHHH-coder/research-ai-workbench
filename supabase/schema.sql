create table if not exists public.workbench_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.workbench_states enable row level security;

drop policy if exists "workbench read own" on public.workbench_states;
drop policy if exists "workbench insert own" on public.workbench_states;
drop policy if exists "workbench update own" on public.workbench_states;

create policy "workbench read own"
on public.workbench_states for select
using (auth.uid() = user_id);

create policy "workbench insert own"
on public.workbench_states for insert
with check (auth.uid() = user_id);

create policy "workbench update own"
on public.workbench_states for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create or replace function public.workbench_bump_revision()
returns trigger language plpgsql as $$
begin
  new.revision = old.revision + 1;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists workbench_states_bump_revision on public.workbench_states;
create trigger workbench_states_bump_revision
before update on public.workbench_states
for each row execute function public.workbench_bump_revision();

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'workbench_states'
  ) then
    alter publication supabase_realtime add table public.workbench_states;
  end if;
end $$;
