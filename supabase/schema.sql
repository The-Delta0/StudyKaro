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
