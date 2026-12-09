-- Team access: project members, task assignees, per-person project notes.
-- A person sees a project (and everything in it) only if they are a member.
-- The project's creator (projects.user_id) is always a member and the only one who can change membership.

create table public.profiles (
  id    uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  name  text not null
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon;
create policy "profiles readable by signed-in users" on public.profiles for select to authenticated using (true);
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), initcap(split_part(new.email, '@', 1))))
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

insert into public.profiles (id, email, name)
select u.id, u.email, initcap(split_part(u.email, '@', 1)) from auth.users u
on conflict (id) do nothing;

create table public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index project_members_user_idx on public.project_members (user_id);

create function public.is_member(pid uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.project_members m where m.project_id = pid and m.user_id = (select auth.uid()))
$$;
create function public.is_project_owner(pid uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.projects p where p.id = pid and p.user_id = (select auth.uid()))
$$;
create function public.project_of_domain(did uuid)
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select project_id from public.domains where id = did
$$;
create function public.project_of_task(tid uuid)
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select d.project_id from public.tasks t join public.domains d on d.id = t.domain_id where t.id = tid
$$;
revoke all on function public.is_member(uuid), public.is_project_owner(uuid), public.project_of_domain(uuid), public.project_of_task(uuid) from public, anon;
grant execute on function public.is_member(uuid), public.is_project_owner(uuid), public.project_of_domain(uuid), public.project_of_task(uuid) to authenticated;

create function public.add_creator_as_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.project_members (project_id, user_id) values (new.id, new.user_id) on conflict do nothing;
  return new;
end;
$$;
revoke all on function public.add_creator_as_member() from public, anon, authenticated;
create trigger projects_add_creator after insert on public.projects for each row execute function public.add_creator_as_member();

insert into public.project_members (project_id, user_id) select id, user_id from public.projects on conflict do nothing;

create function public.on_member_removed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.projects p where p.id = old.project_id and p.user_id = old.user_id) then
    raise exception 'The creator of a project cannot be removed from it' using errcode = 'check_violation';
  end if;
  update public.tasks t set assignee_id = null
   where t.assignee_id = old.user_id
     and t.domain_id in (select d.id from public.domains d where d.project_id = old.project_id);
  return old;
end;
$$;
revoke all on function public.on_member_removed() from public, anon, authenticated;

alter table public.tasks add column assignee_id uuid references auth.users (id) on delete set null default auth.uid();
update public.tasks t set assignee_id = p.user_id
  from public.domains d join public.projects p on p.id = d.project_id where d.id = t.domain_id;
create index tasks_assignee_idx on public.tasks (assignee_id);

create trigger members_removed before delete on public.project_members for each row execute function public.on_member_removed();

create function public.enforce_assignee_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assignee_id is not null and not exists (
    select 1 from public.domains d join public.project_members m on m.project_id = d.project_id
    where d.id = new.domain_id and m.user_id = new.assignee_id
  ) then
    raise exception 'The assignee must be a member of the project' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_assignee_member() from public, anon, authenticated;
create trigger tasks_enforce_assignee before insert or update of assignee_id, domain_id on public.tasks
  for each row execute function public.enforce_assignee_member();

create table public.project_notes (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text       text not null default '',
  updated_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create trigger project_notes_set_updated_at before update on public.project_notes for each row execute function public.set_updated_at();

drop policy "own projects"  on public.projects;
drop policy "own domains"   on public.domains;
drop policy "own tasks"     on public.tasks;
drop policy "own subtasks"  on public.subtasks;

alter table public.project_members enable row level security;
alter table public.project_notes   enable row level security;
revoke all on public.project_members, public.project_notes from anon;

create policy "members see projects"   on public.projects for select to authenticated using (public.is_member(id));
create policy "create own project"     on public.projects for insert to authenticated with check (user_id = (select auth.uid()));
create policy "creator edits project"  on public.projects for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "creator deletes project" on public.projects for delete to authenticated using (user_id = (select auth.uid()));

create policy "members see members"   on public.project_members for select to authenticated using (public.is_member(project_id));
create policy "creator adds members"  on public.project_members for insert to authenticated with check (public.is_project_owner(project_id));
create policy "creator removes members" on public.project_members for delete to authenticated using (public.is_project_owner(project_id));

create policy "member domains" on public.domains for all to authenticated
  using (public.is_member(project_id)) with check (public.is_member(project_id));

create policy "member tasks" on public.tasks for all to authenticated
  using (public.is_member(public.project_of_domain(domain_id)))
  with check (public.is_member(public.project_of_domain(domain_id)));

create policy "member subtasks" on public.subtasks for all to authenticated
  using (public.is_member(public.project_of_task(task_id)))
  with check (public.is_member(public.project_of_task(task_id)));

create policy "members read all notes" on public.project_notes for select to authenticated using (public.is_member(project_id));
create policy "write own note" on public.project_notes for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member(project_id));
create policy "update own note" on public.project_notes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.is_member(project_id));
create policy "delete own note" on public.project_notes for delete to authenticated using (user_id = (select auth.uid()));

insert into public.allowed_emails (email) values ('dkoumanis@quento.eu'), ('skalogeras@quento.eu') on conflict do nothing;
