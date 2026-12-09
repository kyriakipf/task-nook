-- A private "general" sticky note per person, and live updates between teammates.
create table public.general_notes (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  text       text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.general_notes enable row level security;
revoke all on public.general_notes from anon;
create policy "own general note" on public.general_notes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create trigger general_notes_set_updated_at before update on public.general_notes for each row execute function public.set_updated_at();

alter publication supabase_realtime add table public.projects, public.project_members, public.domains, public.tasks, public.subtasks, public.project_notes, public.profiles;
