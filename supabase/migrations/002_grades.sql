-- StudyKaro update: open grades 9–12.
-- Paste into Supabase → SQL Editor → Run. Safe to run more than once.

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
