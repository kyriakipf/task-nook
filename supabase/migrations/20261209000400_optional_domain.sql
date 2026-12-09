-- Tasks can live directly in a project; the domain is optional.
alter table public.tasks add column project_id uuid references public.projects (id) on delete cascade;
update public.tasks t set project_id = d.project_id from public.domains d where d.id = t.domain_id;
alter table public.tasks alter column project_id set not null;
alter table public.tasks alter column domain_id drop not null;
create index tasks_project_id_idx on public.tasks (project_id);

-- When a domain is set, the task's project always follows the domain.
create function public.sync_task_project()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.domain_id is not null then
    select d.project_id into new.project_id from public.domains d where d.id = new.domain_id;
  end if;
  if new.project_id is null then
    raise exception 'A task needs a project or a domain' using errcode = 'not_null_violation';
  end if;
  return new;
end;
$$;
revoke all on function public.sync_task_project() from public, anon, authenticated;
create trigger tasks_a_sync_project before insert or update of domain_id, project_id on public.tasks
  for each row execute function public.sync_task_project();

drop trigger tasks_enforce_assignee on public.tasks;
create or replace function public.enforce_assignee_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assignee_id is not null and not exists (
    select 1 from public.project_members m where m.project_id = new.project_id and m.user_id = new.assignee_id
  ) then
    raise exception 'The assignee must be a member of the project' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger tasks_enforce_assignee before insert or update of assignee_id, domain_id, project_id on public.tasks
  for each row execute function public.enforce_assignee_member();

create or replace function public.on_member_removed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.projects p where p.id = old.project_id and p.user_id = old.user_id) then
    raise exception 'The creator of a project cannot be removed from it' using errcode = 'check_violation';
  end if;
  update public.tasks t set assignee_id = null where t.assignee_id = old.user_id and t.project_id = old.project_id;
  return old;
end;
$$;

create or replace function public.project_of_task(tid uuid)
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select project_id from public.tasks where id = tid
$$;

drop policy "member tasks" on public.tasks;
create policy "member tasks" on public.tasks for all to authenticated
  using (public.is_member(project_id)) with check (public.is_member(project_id));
