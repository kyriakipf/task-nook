-- Every person gets one private "Personal" project that only they can see.
alter table public.projects add column is_personal boolean not null default false;
create unique index projects_one_personal_per_user on public.projects (user_id) where is_personal;

create function public.guard_personal_members()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.projects p where p.id = new.project_id and p.is_personal and p.user_id <> new.user_id) then
    raise exception 'A personal space can only have its owner as a member' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_personal_members() from public, anon, authenticated;
create trigger members_guard_personal before insert on public.project_members for each row execute function public.guard_personal_members();

create function public.create_personal_space(uid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare pid uuid;
begin
  if exists (select 1 from public.projects where user_id = uid and is_personal) then return; end if;
  insert into public.projects (user_id, name, is_personal) values (uid, 'Personal', true) returning id into pid;
  insert into public.domains (project_id, name) values (pid, 'My tasks');
end;
$$;
revoke all on function public.create_personal_space(uuid) from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), initcap(split_part(new.email, '@', 1))))
  on conflict (id) do nothing;
  perform public.create_personal_space(new.id);
  return new;
end;
$$;

select public.create_personal_space(id) from auth.users;

drop policy "creator edits project" on public.projects;
drop policy "creator deletes project" on public.projects;
drop policy "create own project" on public.projects;
create policy "create own project" on public.projects for insert to authenticated
  with check (user_id = (select auth.uid()) and not is_personal);
create policy "creator edits project" on public.projects for update to authenticated
  using (user_id = (select auth.uid()) and not is_personal)
  with check (user_id = (select auth.uid()) and not is_personal);
create policy "creator deletes project" on public.projects for delete to authenticated
  using (user_id = (select auth.uid()) and not is_personal);
