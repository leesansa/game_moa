-- 리딤코드(쿠폰) 목록. 일정과 달리 만료일을 알 수 없는 코드가 많아 events와 따로 둔다.
-- 수집할 때마다 last_seen_at을 갱신하고, 출처 목록에서 사라진 코드는 지우지 않고 is_active를 끈다.
create table if not exists redeem_codes (
  id            bigint generated always as identity primary key,
  game_id       bigint not null references games (id) on delete cascade,
  code          text not null,
  rewards       text not null default '',           -- 출처에 적힌 보상 (영어, 비어 있을 수 있음)
  is_active     boolean not null default true,
  first_seen_at timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  unique (game_id, code)
);

-- 읽기는 누구나 쓸 수 있는 코드만, 쓰기는 수집기(secret 키)만
alter table redeem_codes enable row level security;
drop policy if exists "public read active codes" on redeem_codes;
create policy "public read active codes" on redeem_codes for select using (is_active);

revoke all on redeem_codes from anon, authenticated;
grant select on redeem_codes to anon, authenticated;
grant all on redeem_codes to service_role;
grant usage, select on all sequences in schema public to service_role;

-- 수집 소스. 새로 설치할 때는 게임이 아직 없어 아무것도 넣지 않고, 같은 내용을 seed.sql이 넣는다.
insert into sources (game_id, kind, url, parser_key)
select g.id, 'site', 'https://hoyo-codes.seria.moe/codes?game=' || v.game, 'hoyo_codes'
from (values ('genshin', 'genshin'), ('hsr', 'hkrpg'), ('zzz', 'nap')) as v(slug, game)
join games g on g.slug = v.slug
on conflict (game_id, url) do nothing;
