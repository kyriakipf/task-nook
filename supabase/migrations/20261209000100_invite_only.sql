-- Task Nook is a private app: only emails on this list can ever have an account.
-- The check runs inside the database, so it also stops direct calls to the Auth API,
-- whatever the project's "Allow new users to sign up" setting says.

create table public.allowed_emails (
  email text primary key check (email = lower(btrim(email)))
);

-- Row Level Security with no policies: nobody can read or change this list through the API.
alter table public.allowed_emails enable row level security;
revoke all on public.allowed_emails from anon, authenticated;

create function public.block_unlisted_signups()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.allowed_emails a where a.email = lower(btrim(new.email))) then
    raise exception 'Sign-ups are disabled' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.block_unlisted_signups() from public, anon, authenticated;

create trigger block_unlisted_signups
  before insert on auth.users
  for each row execute function public.block_unlisted_signups();

insert into public.allowed_emails (email) values ('kyriaki.pf@gmail.com');
