-- 공지에 방송 예고가 올라오지 않는 게임은 공식 유튜브 채널의 예약 생방송을 읽는다.
-- 수집기에 youtube 파서가 배포된 뒤에 실행한다. YOUTUBE_API_KEY가 없으면 수집기가 이 소스를 건너뛴다.
insert into sources (game_id, kind, url, parser_key)
select g.id, 'youtube', 'https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=' || v.playlist, 'youtube'
from (values
  ('wuwa',      'UUKuq0c-RXYaulECSuu5hFug'), -- @WW_KR_Official
  ('nikke',     'UUzoVPjV8FF2om0Zj3XRPwVw'), -- @nikkekr
  ('arknights', 'UUnnbUv4urnbWgb_lgGUfeBw'), -- @Arknights_KR_Official
  ('endfield',  'UUIf9gYpmmIJV7flBhUhuqYQ')  -- @arknightsendfieldKR
) as v(slug, playlist)
join games g on g.slug = v.slug
on conflict (game_id, url) do nothing;
