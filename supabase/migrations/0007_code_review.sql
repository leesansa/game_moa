-- 자동으로 수집할 수 없는 게임의 리딤코드. Claude Duet이 찾은 후보를 관리자가 붙여 넣고(draft), 확인한 것만 게시한다.
-- API로 수집한 코드는 기본값 published라 지금처럼 바로 보인다. 수집기는 status를 건드리지 않아 관리자가 숨긴 코드는 숨은 채로 남는다.
alter table redeem_codes add column if not exists status     event_status not null default 'published';
alter table redeem_codes add column if not exists source_url text;        -- 후보를 찾은 글 (API로 수집한 코드는 비어 있음)
alter table redeem_codes add column if not exists expires_at timestamptz; -- 모르면 비워 둔다

drop policy if exists "public read active codes" on redeem_codes;
create policy "public read active codes" on redeem_codes for select
  using (is_active and status = 'published' and (expires_at is null or expires_at > now()));

drop policy if exists "admin write codes" on redeem_codes;
create policy "admin write codes" on redeem_codes for all to authenticated
  using (exists (select 1 from admins where user_id = (select auth.uid())))
  with check (exists (select 1 from admins where user_id = (select auth.uid())));
-- 삭제 권한은 주지 않는다. 거절한 코드를 남겨 두어야 다음에 또 후보로 올라오지 않는다.
grant insert, update on redeem_codes to authenticated;
