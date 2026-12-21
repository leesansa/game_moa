-- 코드에서 쓰지 않는 컬럼을 지운다. 들어 있던 값도 함께 사라지므로 필요하면 먼저 백업한다.
-- events.summary: 수집기와 사이트 모두 읽거나 쓰지 않는다.
-- crawl_runs.deleted: 오래된 데이터 삭제 건수는 실행 기록에 남기지 않고 수집기 로그에만 찍는다.
-- 여러 번 실행해도 되도록 if exists를 쓴다.
alter table events     drop column if exists summary;
alter table crawl_runs drop column if exists deleted;
