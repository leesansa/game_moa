-- 게임 목록과 화면 확인용 예시 일정.
-- 0001_init.sql 다음에 실행한다. 예시 일정은 제목에 (예시)가 붙어 있고, 수집기가 돌기 시작하면 지운다:
--   delete from events where title like '%(예시)%';

insert into games (slug, name, publisher, color, sort) values
  ('genshin',     '원신',              'HoYoverse',      '#3b82f6', 1),
  ('hsr',         '붕괴: 스타레일',     'HoYoverse',      '#8b5cf6', 2),
  ('zzz',         '젠레스 존 제로',     'HoYoverse',      '#f59e0b', 3),
  ('wuwa',        '명조: 워더링 웨이브', 'Kuro Games',     '#14b8a6', 4),
  ('bluearchive', '블루 아카이브',      '넥슨',           '#0ea5e9', 5),
  ('nikke',       '승리의 여신: 니케',  'Level Infinite', '#ef4444', 6),
  ('arknights',   '명일방주',           'Yostar',         '#64748b', 7),
  ('umamusume',   '우마무스메',         '카카오게임즈',    '#22c55e', 8),
  ('trickcal',    '트릭컬 리바이브',    '에피드게임즈',     '#ec4899', 9),
  ('epicseven',   '에픽세븐',           '스마일게이트',    '#f97316', 10),
  ('silverpalace', '실버 팰리스',       'Elementa Games', '#94a3b8', 11),
  ('endfield',    '명일방주: 엔드필드', 'GRYPHLINE',      '#eab308', 12),
  ('limbus',      '림버스 컴퍼니',      'Project Moon',   '#b91c1c', 13),
  ('nte',         '이환',               'Hotta Studio',   '#a855f7', 14),
  ('azurpromilia', '아주르 프로밀리아', '넥슨',           '#06b6d4', 15),
  ('reverse1999', '리버스: 1999',       'HaoPlay',        '#a16207', 16),
  ('stellasora',  '스텔라 소라',        'Yostar',         '#84cc16', 17),
  ('gf2',         '소녀전선2: 망명',    'HaoPlay',        '#be185d', 18),
  ('azurlane',    '벽람항로',            'XD',             '#0369a1', 19)
on conflict (slug) do nothing;

-- 공식 앱 아이콘 (Google Play)
update games g set icon_url = 'https://play-lh.googleusercontent.com/' || v.path from (values
  ('genshin', 'YQqyKaXX-63krqsfIzUEJWUWLINxcb5tbS6QVySdxbS7eZV7YB2dUjUvX27xA0TIGtfxQ5v-tQjwlT5tTB-O'),
  ('hsr', 'aWrGocSA7hEuk1qAPe7L4T57LvLKrwwH26cK2_LOqxRQMQX7j3uHYojC-EKWgYEV2PdrmE0ahqvvhLhXrAGk6Q'),
  ('zzz', 'N8j-t_IXvDvqFzN3U_19OJPIyAHHgljwVa7TMyCYpdRXRykalU3HKq9u9oPnzDXEkUOX1yyuX16yuWNDrUC_Uw'),
  ('wuwa', 'S4HjezIFmL17FpPu7Z8VzxZvFMABYUjfLkcrDSEKxpjCYIL3tWLQK76_16SDOTiZlVHm_KeoMawvC7BPcyW_'),
  ('bluearchive', 'vlVAv0UGD-knTIap84gJDkKZlnZjzhgYdAU3W6mRVkzIjc-rxtRcy5EHud3Om2haqzqW9-73AjYnYiuSluy39S4'),
  ('nikke', 'JK5mejs0bVT_9613gCxNfCjRw_m3JiQ4wC8B8Kt471yu7ThFQazVkCLTfPZ81hnenft7ilaE-qSwVGpQT6sEFcY'),
  ('arknights', 'fhgbWvrtqYEYlJiRI2Bk-__-4p2dx4VPVI-LZZ0Dz7sUWnw5EIu3g8Pitr6qmLRzI8yog8PJvFnm97GA0jg'),
  ('umamusume', 'pcsb/AEecphZE6hNH3OkdUZPQrlS0ALxePp2HlLcU6is-bJ8tO1Ch5lFADSwJinE2nZByYG0Mo7CTjYs3U0_f6lYDJf0-OEXPYu1OLWsP'),
  ('trickcal', 'OCiuBv70Dnuw9wcGet3EtTUF2nEkS1vhYYkvOahe9-MmKg6EhxGkf-9ZVxnWIJXflQSmfOIjTcaSbwJSJyuzHA'),
  ('epicseven', 'wL6DsSkRWI0TxT2ikzBXGvpp1w1L1IXqV5LlUUhhuVS3angPMPksWTzlDmwrcuX3Pd7Ei63kvv55Q5JyvM9_GME'),
  ('silverpalace', 'MtgEUppacG78tdQOmd8BfkKCNmK0XsMjO1BNU-cD4hfbbBU1vnfK0Iqieblr8n6eHoG4Ipmls4pUrL1_rQFxYw'),
  ('endfield', 'l6FVNa293RykBWy88TqEhUakIcGSC8bRygSnKOBgztln48JX-WzMWnrBAETrKZsxDNC4HhwCsvfle_UI7rBE'),
  ('limbus', 'mnqUeIK2w48bqiVf9w3h-6w0SuHrwx1Xh5DFhHHjgcu9x29qGIzs4EO9QeWtmZ42YzPOC29uU2Q73h25Nz9PCQ'),
  ('nte', 'TGl3DdDbi4hty6ooOhEvv_2s5tkpGLbL6derP8y5hK-_Bw--Ve375b08ba9HHQ9ueRpoQ9oye1T_T24BJriLUmw'),
  ('azurpromilia', '3RQcMLdaNzl3OpgQPr3cnwwbFeVyZq_iE3bmh7cs9f9YUZnl07MtWxCcKAsfRhrt47DFFAl1IQvyp2CRYIyN1cY'),
  ('reverse1999', 'EVu4ax1GxxSB2Adpbj9Lhu2D2Mnhwkt1hFlCHh0drUzaK-ChepMedhKEGxkokM9V3TmJXPnEGYLGzkzKgb_n'),
  ('stellasora', 'Z2nWaWU-7Crm6a8aWpBTy3bn9_ZDPacFjstvaOR0Wnll1LNhOt3Vs2oHlpxjth4Cio-b_IUZwTaNoOQPYjxnZA'),
  ('gf2', 'N0Cq4MZ9VszB5TH_Wq229R62IuSVn1LfWwB3uhdjb0J_fsRn2hfHWc8XOEH7kAUs7Hg4SB2HLl_LEOj17YkwNQ'),
  ('azurlane', 'HEN0N4GW0BaO9tK11cyQWKSve8Muefp0Z35WgsTcr9LseY6QmEjI3S9Emse_AmNYScSIqAhvHR8O3Teyj7gOQ1Y')
) as v(slug, path) where g.slug = v.slug and g.icon_url is null;

-- 오늘 기준 상대 날짜라 언제 실행해도 달력에 보인다.
insert into events (game_id, type, title, start_at, end_at, status, source_url)
select g.id, e.type::event_type, e.title, now() + e.s, now() + e.e, 'published', null
from (values
  ('genshin',     'banner',      '한정 픽업 기원 (예시)',  interval '-5 days', interval '9 days'),
  ('genshin',     'event',       '시즌 이벤트 (예시)',     interval '-2 days', interval '12 days'),
  ('hsr',         'maintenance', '버전 업데이트 점검 (예시)', interval '4 days', interval '4 days 5 hours'),
  ('hsr',         'banner',      '캐릭터 이벤트 워프 (예시)', interval '4 days', interval '25 days'),
  ('wuwa',        'update',      '3.8 업데이트 (예시)',    interval '-10 days', interval '30 days'),
  ('wuwa',        'broadcast',   '특별 방송 (예시)',       interval '1 day',   interval '1 day 1 hour'),
  ('bluearchive', 'event',       '스토리 이벤트 (예시)',   interval '-8 days', interval '3 hours'),
  ('nikke',       'banner',      '픽업 모집 (예시)',       interval '2 days',  interval '16 days')
) as e(slug, type, title, s, e)
join games g on g.slug = e.slug;

-- HoYoverse 공지의 "서버 시간"은 아시아 서버 기준 UTC+8
update games set timezone = 'Asia/Shanghai' where slug in ('genshin', 'hsr', 'zzz', 'silverpalace', 'endfield', 'nte');

-- 수집 소스: HoYoLAB 공지(type=1)와 정보(type=3, 원신 기원·이벤트 안내가 여기 올라온다). gids 2 = 원신, 6 = 스타레일, 8 = 젠레스 존 제로
insert into sources (game_id, kind, url, parser_key)
select g.id, 'hoyolab',
       'https://bbs-api-os.hoyolab.com/community/post/wapi/getNewsList?gids=' || v.gid || '&page_size=' || v.size || '&type=' || v.type,
       'hoyolab'
from (values ('genshin', 2, 15, 1), ('hsr', 6, 15, 1), ('zzz', 8, 15, 1), ('genshin', 2, 20, 3), ('hsr', 6, 20, 3), ('zzz', 8, 20, 3)) as v(slug, gid, size, type)
join games g on g.slug = v.slug
order by v.type, v.gid
on conflict (game_id, url) do nothing;

-- 그 밖의 공식 채널. 점검 공지가 있는 소스를 먼저 넣는다 (뒤 소스의 "점검 후 ~" 시작을 채우는 데 쓴다).
-- 명일방주·트릭컬·리버스: 1999·이환은 일정 공지가 네이버에만 있고 네이버 약관이 자동 수집을 금지해서 넣지 않는다.
-- 스텔라 소라는 공식 사이트(요스타) 이용약관이 자동 수집을 금지해서 넣지 않는다.
-- 실버 팰리스는 공식 채널 대신 수집을 허용하는 비공식 팬 사이트(실버 팰리스 연구소)의 일정표를 읽는다.
-- 벽람항로는 한국 공지가 네이버 카페에만 있어, 2주 먼저 여는 일본 공식 공지로 한국 일정을 짐작한다.
insert into sources (game_id, kind, url, parser_key)
select g.id, 'site', v.url, v.parser_key
from (values
  (1, 'wuwa',        'wuwa',      'https://hw-media-cdn-mingchao.kurogame.com/akiwebsite/website2.0/json/G152/kr/ArticleMenu.json'),
  (2, 'bluearchive', 'nexon',     'https://forum.nexon.com/api/v1/board/1076/threads?alias=bluearchive&pageNo=1&paginationType=PAGING&pageSize=15&blockSize=5'),
  (3, 'nikke',       'nikke',     'https://nikke-kr.com/news.html'),
  (4, 'umamusume',   'daum_cafe', 'https://m.cafe.daum.net/umamusume-kor/ZBhu'),
  (5, 'epicseven',   'stove',     'https://api.onstove.com/cwms/v3.0/article_group/BOARD/995/article/list?sort_type_code=LATEST&page=1&size=15'),
  (6, 'epicseven',   'stove',     'https://api.onstove.com/cwms/v3.0/article_group/BOARD/997/article/list?sort_type_code=LATEST&page=1&size=15'),
  (7, 'epicseven',   'stove',     'https://api.onstove.com/cwms/v3.0/article_group/BOARD/1000/article/list?sort_type_code=LATEST&page=1&size=15'),
  (8, 'endfield',    'endfield',  'https://endfield.gryphline.com/ko-kr/news'),
  (9, 'azurpromilia', 'nexon',    'https://forum.nexon.com/api/v1/board/6808/threads?alias=azurpromilia&pageNo=1&paginationType=PAGING&pageSize=15&blockSize=5'),
  (10, 'limbus',      'steam',    'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=1973530&count=15&feeds=steam_community_announcements'),
  (11, 'silverpalace', 'silverpalacelab', 'https://silverpalacelab.com/md/ko/events.md'),
  (12, 'gf2',         'steam',    'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=3308670&count=15&feeds=steam_community_announcements'),
  (13, 'azurlane',    'azurlane', 'https://azurlane.jp/api/news/list?index=1&size=15&type=3')
) as v(ord, slug, parser_key, url)
join games g on g.slug = v.slug
order by v.ord
on conflict (game_id, url) do nothing;

-- 리딤코드: 비공식 공개 API hoyo-codes (https://github.com/seriaati/hoyo-codes)
insert into sources (game_id, kind, url, parser_key)
select g.id, 'site', 'https://hoyo-codes.seria.moe/codes?game=' || v.game, 'hoyo_codes'
from (values ('genshin', 'genshin'), ('hsr', 'hkrpg'), ('zzz', 'nap')) as v(slug, game)
join games g on g.slug = v.slug
on conflict (game_id, url) do nothing;
