-- 관리자 화면(/admin) 권한. 사이트는 publishable 키만 쓰고, 로그인한 사람이 admins에 있을 때만 RLS가 쓰기를 허용한다.
-- 관리자 추가: Authentication → Users에서 사용자를 만든 뒤
--   insert into admins (user_id) select id from auth.users where email = '<이메일>';

create table if not exists admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table admins enable row level security;

drop policy if exists "read own admin row" on admins;
create policy "read own admin row" on admins for select to authenticated using (user_id = (select auth.uid()));

-- 관리자가 손댄 일정은 수집 당시 제목을 남긴다. 값이 있으면 수집기가 그 일정을 덮어쓰지 않는다.
alter table events add column if not exists collected_title text;

drop policy if exists "admin write events" on events;
create policy "admin write events" on events for all to authenticated
  using (exists (select 1 from admins where user_id = (select auth.uid())))
  with check (exists (select 1 from admins where user_id = (select auth.uid())));

drop policy if exists "admin write games" on games;
create policy "admin write games" on games for all to authenticated
  using (exists (select 1 from admins where user_id = (select auth.uid())))
  with check (exists (select 1 from admins where user_id = (select auth.uid())));

drop policy if exists "admin read sources" on sources;
create policy "admin read sources" on sources for select to authenticated
  using (exists (select 1 from admins where user_id = (select auth.uid())));

drop policy if exists "admin read crawl_runs" on crawl_runs;
create policy "admin read crawl_runs" on crawl_runs for select to authenticated
  using (exists (select 1 from admins where user_id = (select auth.uid())));

-- 삭제 권한은 주지 않는다. 일정은 숨기고, 게임은 비활성으로 둔다.
grant select on admins, sources, crawl_runs to authenticated;
grant insert, update on events, games to authenticated;
-- truncate는 RLS를 거치지 않으므로 API 역할에서 뺀다 (Supabase 기본 권한에 들어 있음)
revoke truncate on all tables in schema public from anon, authenticated;
grant all on admins to service_role;
