-- StudyKaro update: learning portal (KG 1 – Class 12).
-- Paste into Supabase → SQL Editor → Run. Safe to run more than once.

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
