# 게임 모아

주요 서브컬쳐 게임(한국 서버)의 업데이트·픽업·이벤트·점검·방송 일정을 공식 채널에서 매일 모아 한 달력에 보여 주는 개인 포트폴리오 프로젝트입니다.

## 폴더

| 폴더 | 내용 |
| --- | --- |
| `web/` | Next.js(App Router, TypeScript, Tailwind) 사이트 |
| `supabase/` | DB 스키마(`migrations/`)와 게임 목록·예시 일정(`seed.sql`) |
| `collector/` | 매일 공식 채널을 수집하는 스크립트 (예정) |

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
2. SQL Editor에서 `supabase/migrations/0001_init.sql`, `supabase/seed.sql`을 차례로 실행한다.
3. Project Settings → API의 URL과 publishable key를 `web/.env.local`에 넣는다.

## 화면

- `/calendar` — 달력 보기(배너 캘린더, 게임별 줄)와 목록 보기(진행 중·예정)를 `?view=calendar|list`로 전환. 값이 없으면 데스크톱은 달력, 모바일은 목록.
- 게임·종류 필터는 `?games=`, `?types=`, 주 이동은 `?from=YYYY-MM-DD`.

달력 구조는 [game_servise2](https://github.com/leesansa/game_servise2)의 `Calendar.tsx`를 Tailwind로 옮긴 것입니다.

> 비공식 팬 사이트입니다. 각 게임의 권리는 해당 게임사에 있습니다.
