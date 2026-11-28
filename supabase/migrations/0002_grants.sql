-- Data API 역할에 테이블 권한 부여.
-- 새 Supabase 프로젝트는 public 스키마의 새 테이블을 API 역할에 자동으로 열지 않아서,
-- 권한이 없으면 RLS 이전 단계에서 "permission denied for table"이 난다.

grant usage on schema public to anon, authenticated, service_role;

-- 사이트(publishable 키): 읽기만. 실제로 보이는 행은 0001의 RLS 정책이 다시 거른다.
grant select on games, events to anon, authenticated;

-- 수집기(secret 키): 전부. identity 컬럼 때문에 시퀀스 권한도 필요하다.
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
