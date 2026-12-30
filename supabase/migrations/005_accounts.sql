-- StudyKaro update: admins, approval of new people, appearance settings, textbooks.
-- Paste into Supabase → SQL Editor → Run. Safe to run more than once. Existing people keep their access.

alter table profiles drop constraint if exists profiles_role_check;
alter table profiles add constraint profiles_role_check check (role in ('student', 'teacher', 'admin'));
alter table profiles add column if not exists approved boolean not null default true;
alter table profiles add column if not exists settings jsonb not null default '{}';

insert into app_settings (key, value) values ('require_approval', 'false') on conflict (key) do nothing;

-- When "approve new people" is on, a new account waits for an admin.
create or replace function set_new_profile_approval() returns trigger language plpgsql as $$
begin
  if exists (select 1 from app_settings where key = 'require_approval' and value = 'true') then
    new.approved := false;
  end if;
  return new;
end $$;
drop trigger if exists profiles_approval on profiles;
create trigger profiles_approval before insert on profiles for each row execute function set_new_profile_approval();

create table if not exists role_changes (
  id bigint generated always as identity primary key,
  changed_by uuid references profiles on delete set null,
  target uuid references profiles on delete set null,
  old_role text not null,
  new_role text not null,
  changed_at timestamptz not null default now()
);

-- One transaction: change a role, record it, and never remove the last admin.
-- p_env_admins: how many admins exist through the ADMIN_EMAILS setting.
create or replace function set_user_role(p_actor uuid, p_target uuid, p_role text, p_env_admins int) returns void
language plpgsql as $$
declare old text;
begin
  lock table profiles in share row exclusive mode;
  select role into old from profiles where id = p_target;
  if old is null then raise exception 'Person not found'; end if;
  if old = p_role then return; end if;
  if old = 'admin' and p_env_admins = 0 and (select count(*) from profiles where role = 'admin') <= 1 then
    raise exception 'You cannot remove the last admin';
  end if;
  update profiles set role = p_role, teacher_request = null, teacher_requested_at = null,
    approved = approved or p_role <> 'student' where id = p_target;
  insert into role_changes (changed_by, target, old_role, new_role) values (p_actor, p_target, old, p_role);
end $$;
revoke execute on function set_user_role(uuid, uuid, text, int) from public, anon, authenticated;

create table if not exists textbooks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  title text not null,
  chapters jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index if not exists textbooks_user on textbooks (user_id, created_at desc);

alter table role_changes enable row level security;
alter table textbooks enable row level security;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
notify pgrst, 'reload schema';
