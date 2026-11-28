-- 게임 모아 초기 스키마 (기획서 5장 데이터 모델)
-- Supabase SQL Editor에 붙여 넣어 실행한다. 여러 번 실행해도 되도록 if not exists를 쓴다.

do $$ begin
  create type event_type as enum ('update', 'banner', 'event', 'maintenance', 'broadcast', 'coupon');
exception when duplicate_object then null; end $$;

do $$ begin
  create type event_status as enum ('draft', 'published', 'rejected');
exception when duplicate_object then null; end $$;

-- 게임 목록
create table if not exists games (
  id         bigint generated always as identity primary key,
  slug       text not null unique,            -- 주소용 영문 이름 (예: genshin)
  name       text not null,                   -- 한글 이름
  publisher  text not null,
  color      text not null,                   -- 달력 막대 색 (#rrggbb)
  timezone   text not null default 'Asia/Seoul',
  is_active  boolean not null default true,
  sort       integer not null default 0
);

-- 게임별 수집 채널
create table if not exists sources (
  id              bigint generated always as identity primary key,
  game_id         bigint not null references games (id) on delete cascade,
  kind            text not null check (kind in ('site', 'hoyolab', 'lounge', 'youtube', 'manual')),
  url             text not null,
  parser_key      text not null,              -- collector에서 쓸 파서 이름
  interval_min    integer not null default 1440,
  last_success_at timestamptz,
  fail_count      integer not null default 0,
  unique (game_id, url)
);

-- 수집한 원문
create table if not exists raw_posts (
  id             bigint generated always as identity primary key,
  source_id      bigint not null references sources (id) on delete cascade,
  external_id    text not null,
  title          text not null,
  body           text not null default '',
  url            text not null,
  published_at   timestamptz,
  content_hash   text not null,               -- SHA-256, 공지 수정 감지
  fetched_at     timestamptz not null default now(),
  extract_status text not null default 'pending' check (extract_status in ('pending', 'done', 'skipped', 'failed')),
  unique (source_id, external_id)
);

-- 사이트에 표시할 일정
create table if not exists events (
  id          bigint generated always as identity primary key,
  game_id     bigint not null references games (id) on delete cascade,
  raw_post_id bigint references raw_posts (id) on delete set null, -- 원문은 30일 뒤 삭제되므로 set null
  source_url  text,                           -- 원문이 지워져도 남는 출처 링크
  type        event_type not null,
  title       text not null,
  summary     text,
  start_at    timestamptz not null,
  end_at      timestamptz not null,
  confidence  real not null default 1,
  status      event_status not null default 'draft',
  version     integer not null default 1,
  updated_at  timestamptz not null default now(),
  check (end_at >= start_at)
);
create index if not exists events_range_idx on events (start_at, end_at) where status = 'published';

-- 수집 실행 기록
create table if not exists crawl_runs (
  id          bigint generated always as identity primary key,
  source_id   bigint references sources (id) on delete cascade,
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  ok          boolean,
  new_posts   integer not null default 0,
  deleted     integer not null default 0,
  error       text
);

-- RLS: 누구나 읽기는 games(활성)와 published 일정만. 쓰기는 service_role 키(수집기)만 가능.
alter table games      enable row level security;
alter table sources    enable row level security;
alter table raw_posts  enable row level security;
alter table events     enable row level security;
alter table crawl_runs enable row level security;

drop policy if exists "public read games" on games;
create policy "public read games" on games for select using (is_active);

drop policy if exists "public read published events" on events;
create policy "public read published events" on events for select using (status = 'published');
