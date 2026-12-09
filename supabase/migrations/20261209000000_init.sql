-- Task Nook: initial schema
-- Hierarchy: projects > domains > tasks > subtasks, all owned by an auth user.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- types
create type public.task_status as enum ('todo', 'progress', 'feedback', 'blocked', 'done');

-- ---------------------------------------------------------------- tables
create table public.projects (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.domains (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tasks (
  id         uuid primary key default gen_random_uuid(),
  domain_id  uuid not null references public.domains (id) on delete cascade,
  title      text not null check (char_length(btrim(title)) between 1 and 120),
  status     public.task_status not null default 'todo',
  notes      text not null default '',
  waiting_on text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subtasks (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks (id) on delete cascade,
  title      text not null check (char_length(btrim(title)) between 1 and 120),
  status     public.task_status not null default 'todo',
  notes      text not null default '',
  waiting_on text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index projects_user_id_idx  on public.projects (user_id);
create index domains_project_id_idx on public.domains (project_id);
create index tasks_domain_id_idx    on public.tasks (domain_id);
create index subtasks_task_id_idx   on public.subtasks (task_id);

-- ---------------------------------------------------------------- updated_at
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger projects_set_updated_at before update on public.projects for each row execute function public.set_updated_at();
create trigger domains_set_updated_at  before update on public.domains  for each row execute function public.set_updated_at();
create trigger tasks_set_updated_at    before update on public.tasks    for each row execute function public.set_updated_at();
create trigger subtasks_set_updated_at before update on public.subtasks for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- completion rule
-- A parent task cannot be Done while any of its subtasks is not Done.
create function public.enforce_task_completion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'done' and exists (
    select 1 from public.subtasks s where s.task_id = new.id and s.status <> 'done'
  ) then
    raise exception 'All subtasks must be done before this task can be completed'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger tasks_enforce_completion
  before insert or update of status on public.tasks
  for each row execute function public.enforce_task_completion();

-- An unfinished subtask (added, or re-opened) reopens a completed parent, in the same transaction.
-- SECURITY DEFINER so it works regardless of the caller's grants; the subtask row itself
-- has already passed row level security for the owner.
create function public.reopen_parent_task()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'done' then
    update public.tasks set status = 'todo' where id = new.task_id and status = 'done';
  end if;
  return null;
end;
$$;

revoke all on function public.reopen_parent_task() from public, anon, authenticated;

create trigger subtasks_reopen_parent
  after insert or update of status on public.subtasks
  for each row execute function public.reopen_parent_task();

-- ---------------------------------------------------------------- row level security
alter table public.projects enable row level security;
alter table public.domains  enable row level security;
alter table public.tasks    enable row level security;
alter table public.subtasks enable row level security;

create policy "own projects" on public.projects
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "own domains" on public.domains
  for all to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid())))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid())));

create policy "own tasks" on public.tasks
  for all to authenticated
  using (exists (
    select 1 from public.domains d join public.projects p on p.id = d.project_id
    where d.id = domain_id and p.user_id = (select auth.uid())))
  with check (exists (
    select 1 from public.domains d join public.projects p on p.id = d.project_id
    where d.id = domain_id and p.user_id = (select auth.uid())));

create policy "own subtasks" on public.subtasks
  for all to authenticated
  using (exists (
    select 1 from public.tasks t
    join public.domains d on d.id = t.domain_id
    join public.projects p on p.id = d.project_id
    where t.id = task_id and p.user_id = (select auth.uid())))
  with check (exists (
    select 1 from public.tasks t
    join public.domains d on d.id = t.domain_id
    join public.projects p on p.id = d.project_id
    where t.id = task_id and p.user_id = (select auth.uid())));

-- Signed-out visitors get nothing.
revoke all on public.projects, public.domains, public.tasks, public.subtasks from anon;
