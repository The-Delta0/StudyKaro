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
