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
