-- StudyKaro database schema
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- All reads and writes go through the StudyKaro server, so row-level security is switched on
-- with no public policies: nobody can touch these tables directly from a browser.

create extension if not exists pgcrypto;

create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  email text unique not null,
  name text,
  avatar_url text,
  banned boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists app_settings (
  key text primary key,
  value text not null
);

-- A "class" (space): everyone who joined through its invite link.
create table if not exists spaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text unique not null default encode(gen_random_bytes(5), 'hex'),
  invite_active boolean not null default true,
  drive_folder_id text,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists memberships (
  space_id uuid not null references spaces on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  role text not null default 'member' check (role in ('member', 'moderator')),
  joined_at timestamptz not null default now(),
  primary key (space_id, user_id)
);

-- Folders nest freely: English → SA2 → Chapter 1 …
create table if not exists folders (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces on delete cascade,
  parent_id uuid references folders on delete cascade,
  name text not null,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists folders_space_parent on folders (space_id, parent_id);

create table if not exists files (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid not null references folders on delete cascade,
  space_id uuid not null references spaces on delete cascade,
  uploader_id uuid references profiles on delete set null,
  name text not null,
  description text,
  kind text not null default 'other' check (kind in ('pdf', 'image', 'doc', 'link', 'other')),
  mime_type text,
  size_bytes bigint not null default 0,
  drive_file_id text,
  url text,
  status text not null default 'uploading' check (status in ('uploading', 'pending', 'approved', 'rejected')),
  ai_verdict jsonb,
  extracted_text text,
  votes int not null default 0,
  created_at timestamptz not null default now(),
  search tsvector generated always as (
    to_tsvector('english', coalesce(name, '') || ' ' || coalesce(description, '') || ' ' || coalesce(extracted_text, ''))
  ) stored
);
create index if not exists files_search_idx on files using gin (search);
create index if not exists files_folder_status on files (folder_id, status);
create index if not exists files_space_created on files (space_id, created_at desc);

create table if not exists votes (
  file_id uuid not null references files on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  primary key (file_id, user_id)
);

create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references files on delete cascade,
  user_id uuid references profiles on delete set null,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

-- "Anyone have Ch 3 notes?"
create table if not exists requests (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid not null references folders on delete cascade,
  user_id uuid references profiles on delete set null,
  body text not null check (char_length(body) between 1 and 500),
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists request_replies (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references requests on delete cascade,
  user_id uuid references profiles on delete set null,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists favourites (
  user_id uuid not null references profiles on delete cascade,
  folder_id uuid not null references folders on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, folder_id)
);

create table if not exists file_views (
  user_id uuid not null references profiles on delete cascade,
  file_id uuid not null references files on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, file_id)
);

-- Keep files.votes in sync with the votes table.
create or replace function sync_vote_count() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    update files set votes = votes + 1 where id = new.file_id;
  elsif tg_op = 'DELETE' then
    update files set votes = greatest(votes - 1, 0) where id = old.file_id;
  end if;
  return null;
end $$;
drop trigger if exists votes_count on votes;
create trigger votes_count after insert or delete on votes for each row execute function sync_vote_count();

-- Lock every table to the server.
alter table profiles enable row level security;
alter table app_settings enable row level security;
alter table spaces enable row level security;
alter table memberships enable row level security;
alter table folders enable row level security;
alter table files enable row level security;
alter table votes enable row level security;
alter table comments enable row level security;
alter table requests enable row level security;
alter table request_replies enable row level security;
alter table favourites enable row level security;
alter table file_views enable row level security;

-- Newer Supabase projects don't grant table access to the server role automatically.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

alter table spaces add column if not exists grade int;
alter table spaces add column if not exists is_public boolean not null default false;
alter table profiles add column if not exists grade int;
create unique index if not exists spaces_grade_unique on spaces (grade) where grade is not null;

-- Your existing 9F becomes Grade 9, keeping all its folders and files.
update spaces set name = 'Grade 9', grade = 9, is_public = true
where name = '9F' and not exists (select 1 from spaces where grade = 9);

-- Create any grade that doesn't exist yet.
insert into spaces (name, grade, is_public)
select 'Grade ' || g, g, true from generate_series(9, 12) as g
where not exists (select 1 from spaces s where s.grade = g);

-- ---------- Classes: KG 1 (grade -1), KG 2 (grade 0), Class 1 … Class 12 ----------
update spaces set name = 'Class ' || grade where grade between 1 and 12 and name ~ '^Grade [0-9]+$';
insert into spaces (name, grade, is_public)
select case when g = -1 then 'KG 1' when g = 0 then 'KG 2' else 'Class ' || g end, g, true
from generate_series(-1, 12) as g
where not exists (select 1 from spaces s where s.grade = g);

-- ---------- People: student / teacher / admin, and a plan for later ----------
alter table profiles add column if not exists role text not null default 'student';
alter table profiles drop constraint if exists profiles_role_check;
alter table profiles add constraint profiles_role_check check (role in ('student', 'teacher'));
alter table profiles add column if not exists plan text not null default 'free';
alter table profiles add column if not exists teacher_request text;
alter table profiles add column if not exists teacher_requested_at timestamptz;
alter table profiles add column if not exists on_leaderboard boolean not null default true;

-- ---------- Folders: subject → (optional section, e.g. Term 1) → chapter ----------
alter table folders add column if not exists kind text;
alter table folders add column if not exists position int;
alter table folders add column if not exists premium boolean not null default false;
update folders set kind = 'inbox' where kind is null and parent_id is null and name = 'Unsorted';
update folders set kind = 'subject' where kind is null and parent_id is null;
update folders f set kind = case
  when exists (select 1 from folders c where c.parent_id = f.id) then 'section'
  when f.name ~* '^(sa|fa|pt|term|sem|semester|half[- ]?yearly|annual|final|mid[- ]?term|periodic test|unit test)[ -]*[0-9ivx]*$' then 'section'
  else 'chapter' end
where kind is null and parent_id is not null;
alter table folders drop constraint if exists folders_kind_check;
alter table folders add constraint folders_kind_check check (kind in ('subject', 'section', 'chapter', 'inbox'));

-- ---------- Materials ----------
alter table files drop constraint if exists files_kind_check;
alter table files add constraint files_kind_check check (kind in ('pdf', 'image', 'doc', 'link', 'video', 'slides', 'other'));
alter table files add column if not exists material_type text;
update files set material_type = case when kind = 'pdf' then 'pdf' else 'notes' end where material_type is null;
alter table files alter column material_type set default 'notes';
alter table files alter column material_type set not null;
alter table files drop constraint if exists files_material_type_check;
alter table files add constraint files_material_type_check check (material_type in ('notes', 'pdf', 'video', 'slides', 'worksheet', 'practice', 'test'));
alter table files add column if not exists position int;

-- ---------- Quizzes: practice sets and tests ----------
create table if not exists quizzes (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces on delete cascade,
  folder_id uuid not null references folders on delete cascade,
  title text not null,
  kind text not null default 'practice' check (kind in ('practice', 'test')),
  source text not null default 'teacher' check (source in ('teacher', 'ai')),
  status text not null default 'draft' check (status in ('draft', 'published', 'personal')),
  time_limit_min int,
  questions jsonb not null default '[]',
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists quizzes_folder on quizzes (folder_id, status);

create table if not exists quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references quizzes on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  score numeric not null default 0,
  total int not null default 0,
  answers jsonb not null default '[]',
  started_at timestamptz not null default now(),
  finished_at timestamptz not null default now()
);
create index if not exists attempts_user on quiz_attempts (user_id, finished_at desc);
create index if not exists attempts_quiz on quiz_attempts (quiz_id);

-- ---------- Progress, bookmarks, streaks, AI usage ----------
create table if not exists completions (
  user_id uuid not null references profiles on delete cascade,
  file_id uuid not null references files on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, file_id)
);
create table if not exists bookmarks (
  user_id uuid not null references profiles on delete cascade,
  file_id uuid not null references files on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, file_id)
);
create table if not exists study_days (
  user_id uuid not null references profiles on delete cascade,
  day date not null,
  primary key (user_id, day)
);
create table if not exists ai_usage (
  user_id uuid not null references profiles on delete cascade,
  kind text not null,
  day date not null,
  count int not null default 0,
  primary key (user_id, kind, day)
);

-- Counts one AI use; returns null once today's limit is reached.
create or replace function bump_ai_usage(p_user uuid, p_kind text, p_day date, p_limit int) returns int
language plpgsql as $$
declare n int;
begin
  insert into ai_usage (user_id, kind, day, count) values (p_user, p_kind, p_day, 1)
  on conflict (user_id, kind, day) do update set count = ai_usage.count + 1 where ai_usage.count < p_limit
  returning count into n;
  return n;
end $$;

-- Class leaderboard: 10 points × best score on each quiz, plus 2 per material finished.
create or replace function class_leaderboard(p_space uuid, p_since timestamptz) returns table (user_id uuid, points int)
language sql stable as $$
  select x.user_id, round(sum(x.p))::int as points from (
    select a.user_id, max(a.score / nullif(a.total, 0)) * 10 as p
    from quiz_attempts a join quizzes z on z.id = a.quiz_id
    where z.space_id = p_space and a.finished_at >= p_since
    group by a.user_id, a.quiz_id
    union all
    select c.user_id, 2 from completions c join files f on f.id = c.file_id
    where f.space_id = p_space and c.completed_at >= p_since
  ) x
  join profiles pr on pr.id = x.user_id and pr.on_leaderboard and not pr.banned
  group by x.user_id order by points desc limit 50;
$$;

alter table quizzes enable row level security;
alter table quiz_attempts enable row level security;
alter table completions enable row level security;
alter table bookmarks enable row level security;
alter table study_days enable row level security;
alter table ai_usage enable row level security;

grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;
notify pgrst, 'reload schema';

-- 004: site settings (teacher invite link)
create table if not exists app_settings (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);
alter table app_settings add column if not exists updated_at timestamptz not null default now();
alter table app_settings enable row level security;
insert into app_settings (key, value)
values ('teacher_invite', encode(gen_random_bytes(8), 'hex')), ('teacher_invite_active', 'true')
on conflict (key) do nothing;
grant all on app_settings to service_role;
notify pgrst, 'reload schema';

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

-- StudyKaro update: "My files", a private place where each person keeps and organises their own material.
-- Paste into Supabase → SQL Editor → Run. Safe to run more than once. Only adds new tables.

create table if not exists my_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  parent_id uuid references my_folders on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);
-- One name per place, so a double click can never make the same folder twice.
create unique index if not exists my_folders_name on my_folders (user_id, coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));
create index if not exists my_folders_parent on my_folders (parent_id);

create table if not exists my_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  folder_id uuid references my_folders on delete cascade,
  name text not null check (char_length(name) between 1 and 150),
  kind text not null default 'other' check (kind in ('pdf', 'image', 'doc', 'link', 'video', 'slides', 'other')),
  mime_type text,
  size_bytes bigint not null default 0,
  drive_file_id text unique,
  url text,
  status text not null default 'uploading' check (status in ('uploading', 'ready')),
  created_at timestamptz not null default now()
);
create index if not exists my_files_user on my_files (user_id, folder_id);
create index if not exists my_files_folder on my_files (folder_id);

alter table my_folders enable row level security;
alter table my_files enable row level security;
grant all on my_folders, my_files to service_role;
notify pgrst, 'reload schema';
