# 게임 모아

주요 서브컬쳐 게임(한국 서버)의 업데이트·픽업·이벤트·점검·방송 일정을 공식 채널에서 매일 모아 한 달력에 보여 주는 개인 포트폴리오 프로젝트입니다.

## 폴더

| 폴더 | 내용 |
| --- | --- |
| `web/` | Next.js(App Router, TypeScript, Tailwind) 사이트 |
| `supabase/` | DB 스키마(`migrations/`)와 게임 목록·예시 일정(`seed.sql`) |
| `collector/` | 공식 채널을 수집해 일정을 추출·저장하는 스크립트 (GitHub Actions로 실행) |

## 실행

```bash
cd web
npm install
npm run dev      # http://localhost:3000
npm test         # 날짜 계산 테스트
```

`web/.env.local`에 Supabase 값을 넣으면 DB에서 읽고, 없으면 예시 데이터로 화면만 보여 줍니다(`web/.env.example` 참고).

## Supabase 준비

1. Supabase에서 새 프로젝트를 만든다.
2. SQL Editor에서 `supabase/migrations/`의 `0001_init.sql`, `0002_grants.sql`, `0003_admin.sql`과 `supabase/seed.sql`을 차례로 실행한다.
3. Project Settings → API의 URL과 publishable key를 `web/.env.local`에 넣는다.

## 수집기

```bash
cd collector
npm install
npm run dry      # DB 없이 최근 공지에서 일정을 뽑아 출력만 함 (게임 하나만: npm run dry 니케)
npm start        # DB의 sources를 돌며 수집 → 추출 → 저장 → 오래된 데이터 삭제
npm test         # 분류·추출·검증 테스트
```

한 번 실행할 때의 흐름:

1. `sources`에서 돌 차례(`interval_min` 경과)인 소스를 고른다.
2. 공지 목록을 받아, 처음 보거나 수정된 글만 본문을 가져와 `raw_posts`에 저장한다 (요청 사이 1.5초).
3. 제목 키워드로 일정 공지만 고른다.
4. LLM이 본문에서 일정을 JSON으로 뽑는다. `ANTHROPIC_API_KEY`가 있으면 Claude Haiku(`claude-haiku-5-5`), 없고 `GEMINI_API_KEY`가 있으면 Gemini(기본 `gemini-3.5-flash-lite`, 무료 등급 가능)를 쓴다. 둘 다 없거나 호출이 실패(무료 한도 초과 등)하면 "날짜 ~ 날짜" 규칙으로 뽑는다.
5. "업데이트 후 ~" 시작은 같은 날 점검 종료 시각으로 채운다. 점검 시각을 모르고 날짜만 있으면 그날 0시로 두고, 사이트는 날짜만 보여 준다.
6. 검증(신뢰도 0.8 이상, 기간 90일 이하, 게시일 근처 날짜)을 통과하면 `published`, 아니면 `draft`로 저장한다.
7. 기간이 지난 데이터를 지운다 (일정 90일, 원문·실행 기록 30일).

GitHub Actions(`.github/workflows/collect.yml`)가 3시간마다 실행하며, 저장소 Settings → Secrets에 `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY` 또는 `GEMINI_API_KEY`(, 선택 `DISCORD_WEBHOOK_URL`)를 넣어야 한다. 같은 소스가 3번 연속 실패하면 디스코드로 알린다.

현재 소스 (`supabase/seed.sql`의 `sources`):

| 게임 | 소스 | 파서 |
| --- | --- | --- |
| 원신, 붕괴: 스타레일, 젠레스 존 제로 | HoYoLAB 공지 | `hoyolab` |
| 명조: 워더링 웨이브 | 공식 홈페이지 공지 (버전 업데이트 때만 올라옴) | `wuwa` |
| 블루 아카이브 | 넥슨 포럼 업데이트·점검 게시판 | `nexon` |
| 승리의 여신: 니케 | 공식 홈페이지 공지사항 | `nikke` |
| 우마무스메 | 다음 공식 카페 업데이트 게시판 | `daum_cafe` |
| 에픽세븐 | 스토브 공지·업데이트·이벤트 게시판 | `stove` |
| 명일방주, 트릭컬 리바이브 | 없음. 일정 공지가 네이버 카페·라운지에만 있는데, 네이버 약관이 자동 수집을 금지한다 | - |

게임을 더하려면 `collector/src/sites.ts`에 파서를 만들고 `sources`에 행을 넣는다.

## 관리자

`/admin`에서 일정을 고치거나 숨기고, 직접 추가하고, 게임 정보와 수집 상태를 본다.

1. Supabase의 Authentication → Users에서 관리자 계정을 만든다.
2. SQL Editor에서 `insert into admins (user_id) select id from auth.users where email = '<이메일>';`을 실행한다.

권한은 DB의 RLS가 정하므로 사이트에는 publishable 키만 있으면 된다. 관리자가 손댄 일정(`events.collected_title`이 있는 일정)과 숨긴 일정은 수집기가 덮어쓰지 않는다.

## 화면

- `/calendar` — 달력 보기(배너 캘린더, 게임별 줄)와 목록 보기(진행 중·예정)를 `?view=calendar|list`로 전환. 값이 없으면 데스크톱은 달력, 모바일은 목록.
- 게임·종류 필터는 `?games=`, `?types=`, 주 이동은 `?from=YYYY-MM-DD`.

달력 구조는 [game_servise2](https://github.com/leesansa/game_servise2)의 `Calendar.tsx`를 Tailwind로 옮긴 것입니다.

> 비공식 팬 사이트입니다. 각 게임의 권리는 해당 게임사에 있습니다.
