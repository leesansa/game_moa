<h1 align="center">게임 모아</h1>

<h3 align="center">게임사 공지를 매일 읽어 픽업 · 이벤트 · 점검 일정을 뽑아내고, 한 달력에 모아 보여 주는 서비스</h3>

<p align="center">
  <a href="https://game-moa.fridgeo.workers.dev">서비스 바로가기 (game-moa.fridgeo.workers.dev)</a>
  <br>
  2026.11.28 ~ 12.20 개발, 개인 프로젝트 · 지금도 배포해 운영 중
</p>

---

## 어떤 서비스인가요?

서브컬쳐 게임을 여러 개 하면 픽업이 언제 끝나는지 보려고 게임마다 공지를 찾아다녀야 합니다. 공지는 길고, 날짜를 적는 방식도 게임사마다 다릅니다.
게임 모아는 **공식 채널의 공지를 하루에 한 번 자동으로 읽고, 긴 글 속의 일정만 뽑아 DB에 쌓는** 서비스입니다. 사이트는 그 결과를 달력과 목록으로 보여 줍니다. 지금은 19개 게임을 다루고, 그중 14개는 자동으로 수집합니다 (실버 팰리스는 공식 채널 대신 비공식 팬 사이트의 일정표를 읽고, 벽람항로는 일본 서버 공지로 한국 일정을 예상합니다).

<p align="center">
  <img src="docs/images/calendar-desktop.jpg" width="640" alt="왼쪽에 특별 방송, 가운데에 게임별 일정 달력, 오른쪽에 리딤코드를 보여 주는 데스크톱 화면">
  <img src="docs/images/list-mobile.jpg" width="180" alt="특별 방송 · 리딤코드 전체보기 버튼과 종료가 가까운 순서의 일정을 보여 주는 휴대폰 목록 화면">
</p>

이 문서는 화면보다 **백엔드(수집기 · DB · 권한)와 일정을 뽑는 로직**을 중심으로 설명합니다.

> [!NOTE]
> 비공식 팬 사이트입니다. 각 게임의 권리는 해당 게임사에 있습니다. 공지 본문은 옮겨 싣지 않고 일정과 원문 링크만 보여 줍니다. 게임 아이콘과 달력 배너의 일러스트는 공식 앱 스토어, 공식 공지, 게임사의 공식 유튜브 · X에 있는 이미지 주소를 불러와 보여 주며, 저작권은 각 게임사에 있습니다. 권리자가 요청하면 내립니다.

### 운영과 홍보

만들고 끝낸 프로젝트가 아니라, **실제로 배포해 이용자를 받고 있는 서비스**입니다.

- **배포:** 공개 화면(달력 · 방송 · 리딤코드)은 Cloudflare Workers, 관리자 화면은 Vercel, DB는 Supabase에 올렸습니다. 공개 화면은 GitHub Actions가 1시간마다 새로 만들어 올리고, 수집기는 GitHub Actions에서 매일 09:00(KST)에 돕니다.
- **홍보:** 서브컬쳐 게임 이용자가 모이는 곳에 직접 알렸습니다. 아카라이브, 미믹, 디스코드, 디시인사이드에 서비스를 소개하는 글을 올렸고, 게임 유튜버를 통해서도 소개했습니다.
- **접속 규모:** 요청이 가장 몰린 때는 2026년 12월 24일 오전 8:00~8:05(KST)로, 5분 동안 CDN 요청 361건을 모두 정상(2XX)으로 응답했습니다. 12월 24일 기준 최근 12시간 동안의 요청은 약 5,600건이고, 그동안 서버 함수의 오류와 타임아웃은 0%였습니다. (공개 화면을 Vercel에서 운영하던 때의 Vercel Observability 기준. 페이지 하나를 열 때 요청이 여러 건 생기므로 요청 수가 곧 방문자 수는 아닙니다.)
- **운영:** 공지 형식이 바뀌어 수집이 빠지거나 일정이 잘못 뽑히면 관리자 화면에서 고치고, 파서와 규칙을 고쳐 다시 배포합니다.

---

## 기술 스택

| 구분 | 사용한 기술 |
| --- | --- |
| **언어** | <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript"> <img src="https://img.shields.io/badge/SQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="SQL"> |
| **수집기** | <img src="https://img.shields.io/badge/Node.js_24-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js 24"> <img src="https://img.shields.io/badge/Gemini_API-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Gemini API"> <img src="https://img.shields.io/badge/Zod-408AFF?style=for-the-badge&logo=zod&logoColor=white" alt="Zod"> |
| **DB · 인증** | <img src="https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase"> <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL"> |
| **사이트** | <img src="https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16"> <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS"> |
| **자동화 · 배포** | <img src="https://img.shields.io/badge/GitHub_Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" alt="GitHub Actions"> <img src="https://img.shields.io/badge/Cloudflare_Workers-F38020?style=for-the-badge&logo=cloudflare&logoColor=white" alt="Cloudflare Workers"> <img src="https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel"> |
| **AI 도구** | <img src="https://img.shields.io/badge/Claude-D97757?style=for-the-badge&logo=claude&logoColor=white" alt="Claude"> <img src="https://img.shields.io/badge/GPT_(Codex)-412991?style=for-the-badge" alt="GPT (Codex)"> |

수집기는 프레임워크 없이 Node.js로 돌립니다. Node 24가 TypeScript 파일을 바로 실행하고 테스트 도구도 내장하고 있어서, 빌드 과정이 따로 없습니다.
AI 도구는 설계 정리와 코드 작성 · 검토(Claude), 달력 · 목록 화면 디자인(GPT)에 사용했습니다.

---

## 구조 흐름


```mermaid
flowchart LR
  CRON[GitHub Actions<br/>매일 09:00 KST]
  SRC[14개 게임<br/>HoYoLAB · 넥슨 포럼 · 스토브 · Steam<br/>니케 · 명조 · 엔드필드 홈페이지 · 다음 카페<br/>실버 팰리스 팬 사이트 일정표 · 벽람항로 일본 홈페이지]

  subgraph COL[수집기 collector]
    PARSE[소스별 파서<br/>목록 · 본문을 한 형태로]
    TIME[시각 변환<br/>KST · UTC+8 → ISO 8601]
    LLM[Gemini<br/>본문 → 일정 JSON]
    CHECK[검증]
  end

  DB[(Supabase Postgres<br/>raw_posts · events)]
  WEB[Next.js 사이트<br/>1시간마다 갱신]
  ADMIN[관리자 화면]

  CRON --> PARSE
  SRC --> PARSE --> TIME --> LLM --> CHECK
  CHECK -- 통과: published --> DB
  CHECK -- 불확실: draft --> DB
  DB -- published만 --> WEB
  DB <-- 로그인 + RLS --> ADMIN
```

수집기와 사이트는 서로 부르지 않고 **DB만 함께 씁니다.** 수집이 멈춰도 사이트는 쌓인 일정을 계속 보여 주고, 사이트를 고쳐 배포해도 수집에는 영향이 없습니다.

---

## 수집기가 한 번 도는 과정

[`collector/src/main.ts`](collector/src/main.ts)가 아래 순서로 실행합니다.

1. **채널 고르기**: 켜져 있는 게임의 공식 채널을 모두 고릅니다.
2. **새 글 찾기**: 목록에서 제목과 수정 표시의 해시를 비교해, 처음 보거나 바뀐 글만 남깁니다.
3. **일정 공지 고르기**: 제목 키워드로 거릅니다. 일정이 아닌 글은 본문을 요청하지 않습니다.
4. **시각 변환**: 본문의 날짜 표기를 시간대가 붙은 ISO 8601로 바꿉니다.
5. **일정 추출**: LLM이 본문을 읽고 정해진 JSON으로 돌려줍니다. 실패하면 정규식 규칙으로 뽑습니다.
6. **시작 시각 채우기**: "점검 후 ~"로 시작하는 일정은 그날 점검이 끝나는 시각으로 채웁니다.
7. **검증**: 통과하면 바로 게시하고, 불확실하면 숨겨 둡니다.
8. **그림 고르기**: 공지 속 그림에서 달력 배너로 쓸 만한 것을 고릅니다.
9. **저장과 정리**: 이미 있는 일정이면 고치고, 보관 기간이 지난 데이터는 지웁니다.

채널 하나가 실패해도 나머지는 계속 수집하고, 실패한 채널과 글은 다음 날 다시 시도합니다. 같은 채널이 3번 연속 실패하면 디스코드로 알릴 수 있습니다(웹훅을 등록했을 때).

### 단계마다 쓴 기술

웹 프레임워크나 크롤링 라이브러리 없이, TypeScript와 Node.js 24의 내장 기능을 중심으로 만들었습니다.

| 단계 | 기술 | 하는 일 |
| --- | --- | --- |
| **실행** | GitHub Actions | 매일 09:00(KST)에 서버 없이 수집기를 실행 |
| **공지 가져오기** | Node.js 내장 `fetch` | 공식 채널의 JSON 주소나 HTML을 읽음 |
| **새 글 찾기** | Node.js 내장 `crypto` (SHA-256) | 제목과 수정 표시의 해시를 비교해 새 글과 바뀐 글만 처리 |
| **본문 정리** | 직접 만든 파서, 정규식 | 채널마다 다른 형식을 하나로 맞추고 날짜를 ISO 8601로 변환 |
| **일정 추출** | Gemini API (`@google/genai`) | 긴 공지에서 일정을 뽑고, 그림으로 된 공지의 글자도 읽음 |
| **결과 검사** | Zod, 직접 만든 검증 규칙 | AI 응답의 형식을 검사하고, 본문에 없는 날짜를 쓴 일정은 숨김 |
| **저장** | Supabase (PostgreSQL) | 공지 원문, 일정, 실행 기록을 저장 |
| **테스트** | Node.js 내장 테스트 | 모두 통과해야 수집을 시작 |

---

## 핵심 로직

실제 코드에서 중요한 부분만 잘라 왔고, `// …`는 생략한 부분입니다.

### 1. 채널마다 다른 공지를 한 형태로

[`collector/src/sites.ts`](collector/src/sites.ts) · [`hoyolab.ts`](collector/src/hoyolab.ts): 채널마다 응답 모양이 전부 다릅니다. 파서는 **목록과 본문, 두 함수만** 맞추면 되고, 그 뒤의 과정은 모든 게임이 같습니다.

```ts
export type Parser = { list: (url: string) => Promise<Post[]>; body: (id: string) => Promise<string> }

const PARSERS: Record<string, Parser> = { hoyolab: { list: listPosts, body: postBody }, wuwa, nexon, stove, nikke, daum_cafe: daumCafe, endfield, steam, silverpalacelab }
```

| 게임 | 채널 | 파서 |
| --- | --- | --- |
| 원신, 붕괴: 스타레일, 젠레스 존 제로 | HoYoLAB 공지·정보 게시판 | `hoyolab` |
| 명조: 워더링 웨이브 | 공식 홈페이지 공지 | `wuwa` |
| 블루 아카이브, 아주르 프로밀리아 | 넥슨 포럼 공지 게시판 | `nexon` |
| 승리의 여신: 니케 | 공식 홈페이지 공지사항 | `nikke` |
| 우마무스메 | 다음 공식 카페 업데이트 게시판 | `daum_cafe` |
| 에픽세븐 | 스토브 공지 · 업데이트 · 이벤트 게시판 | `stove` |
| 명일방주: 엔드필드 | 공식 홈페이지 새소식 | `endfield` |
| 림버스 컴퍼니 | Steam 공식 뉴스 API (영어 공지, 그림 속 글자를 읽어 추출) | `steam` |
| 소녀전선2: 망명 | Steam 공식 뉴스 API (영어 공지, 확인한 인형·무기·이벤트 이름은 한국 서버 표기로 바꿈) | `steam` |
| 실버 팰리스 | 비공식 팬 사이트 [실버 팰리스 연구소](https://silverpalacelab.com/ko/events/)의 일정표 (마크다운 판) | `silverpalacelab` |
| 벽람항로 | 일본 공식 홈페이지의 점검 공지 (2주를 더해 한국 일정을 예상) | `azurlane` |
| 명조, 니케, 명일방주, 엔드필드의 공식 방송 | 공식 유튜브 채널의 예약 생방송 ([YouTube Data API](https://developers.google.com/youtube/v3)) | `youtube` |
| 명일방주(방송 제외), 트릭컬 리바이브, 이환, 리버스: 1999, 스텔라 소라 | 없음 (아래 [수집 범위](#기술적으로-고민한-점) 참고) | - |

### 2. 시각은 LLM에 맡기지 않고 코드로 확정

[`collector/src/extract.ts`](collector/src/extract.ts)의 `normalizeTimes`: 처음에는 LLM에게 날짜 해석까지 맡겼는데, `(KST)`라고 적힌 시각을 서버 시간(UTC+8)으로 읽어 **1시간씩 틀리는 일**이 있었습니다. 그래서 LLM에 넘기기 전에 본문의 시각을 코드로 먼저 바꿉니다.

| 공지에 적힌 시각 | 바꾼 결과 |
| --- | --- |
| `2026/12/16 11:00(KST)` | `2026-12-16T11:00:00+09:00` |
| `12월 22일(화) 오전 11시 ~ 오후 3시` | `2026-12-22T11:00:00+09:00 ~ 2026-12-22T15:00:00+09:00` |
| `12/17(목) 12:00 ~ 1/7(목) 11:59 (한국시간)` | `2026-12-17T12:00:00+09:00 ~ 2027-01-07T11:59:00+09:00` |
| `2026/12/11 04:00 (서버 시간)` | `2026-12-11T04:00:00+08:00` |

연도가 없으면 **공지 게시일에 가장 가까운 해**를 고르고, 시간대 표기가 범위 끝에만 있으면 시작에도 적용합니다.

```ts
const year = y ?? [-1, 0, 1].map((n) => new Date(pub).getUTCFullYear() + n)
  .reduce((p, c) => (Math.abs(Date.UTC(c, +mo - 1, +d) - pub) < Math.abs(Date.UTC(p, +mo - 1, +d) - pub) ? c : p))
// …
const label = f.label || (next && /^\s*(?:[~～]|부터)\s*$/.test(body.slice(f.end, next.at)) ? next.label : '')
const tz = /KST|한국/.test(label) ? '+09:00' : label.startsWith('UTC') ? `+${pad(label.slice(4))}:00` : serverOffset
```

### 3. LLM으로 일정 추출, 실패하면 규칙으로

[`collector/src/extract.ts`](collector/src/extract.ts) · [`main.ts`](collector/src/main.ts): 공지 하나에 픽업 · 이벤트 · 점검이 열 개 넘게 섞여 있어서, 일정을 나누고 이름을 붙이는 일은 LLM이 합니다. 응답 형식을 JSON 스키마로 지정하고, **돌아온 값을 Zod로 한 번 더 검사**합니다.

```ts
config: {
  systemInstruction: system,
  responseMimeType: 'application/json',
  responseJsonSchema: z.toJSONSchema(schema),
  temperature: 0,
},
// …
return schema.parse(JSON.parse(res.text))
```

서버가 혼잡할 때(5xx)는 20초 간격으로 두 번 더 시도합니다. 무료 한도를 넘는 등 끝내 실패하면 "시각 ~ 시각" 형태만 찾는 규칙으로 대신 뽑고, 이 결과는 신뢰도를 낮게 줘서 자동으로 게시하지 않습니다.

일정을 그림으로만 알리는 공지(원신 "이벤트 알림", 스타레일 "한눈에 보기")는 **그림 속 글자를 먼저 옮겨 적어 본문에 넣은 뒤** 같은 과정을 거칩니다. 그래서 아래의 날짜 확인도 똑같이 적용됩니다.

### 4. LLM이 지어낸 날짜 걸러내기

[`collector/src/extract.ts`](collector/src/extract.ts)의 `clean`: 프롬프트에 "추측하면 신뢰도를 낮추라"고 적어도, 본문에 없는 종료일에 0.8을 매긴 경우가 있었습니다. 모델이 매긴 점수를 믿는 대신, **결과의 시각이 본문에 실제로 있는지** 확인합니다.

```ts
const inBody = new Set(/* 본문에 있는 모든 시각 */)
const has = (t: string) => inBody.has(Date.parse(t))
return items.filter((e) => !REWARD.test(e.title)).map(({ image, ...e }) => {
  const known = readable(e.title) && !borrowed(e) && (dayOnly || ((e.start_after_update || has(e.start_at)) && (e.type === 'maintenance' || has(e.end_at))))
  // …
  return { ...e, ...span, title: cleanTitle(e.title), update_day_known, image_url: images[(image ?? 0) - 1] ?? null, confidence: known ? e.confidence : Math.min(e.confidence, 0.5) }
})
```

시각이 본문에 있어도 틀리는 경우가 있어 함께 확인합니다.

- `borrowed`: "12/16 12:00 ~ 버전 업데이트 점검 전"처럼 종료 날짜가 없는 일정에 LLM이 **다른 일정의 종료일을 빌려 붙인 경우**
- `readable`: LLM이 제목의 글자를 깨뜨린 경우(낱말의 절반 이상이 공지에 있어야 통과)
- `dayOnly`: "12/30(수)로 변경"처럼 날짜만 공지된 업데이트 · 방송은 하루짜리 일정으로 인정
- `live`: 방송 공지에는 보통 시작 시각만 있어, 시작이 본문에 있으면 2시간짜리 방송으로 인정

그다음 [`validate.ts`](collector/src/validate.ts)가 아래를 모두 확인합니다. 하나라도 어기면 `draft`로 숨기고 관리자 화면의 "확인 필요"에 올립니다.

- 종료가 시작보다 빠르지 않고, 기간이 90일 이하
- 시작은 게시일 30일 전 이후, 종료는 게시일 120일 뒤 이전
- 시작 날짜를 알고 있고, 신뢰도가 0.8 이상

### 5. "점검 후 ~"의 시작 시각 채우기

[`collector/src/validate.ts`](collector/src/validate.ts)의 `resolveAfterUpdate`: 픽업과 이벤트는 "12월 8일 점검 후 ~"처럼 시작하는 경우가 많습니다. 같은 게임에서 이미 찾은 점검 일정 가운데 **그날 끝나는 점검의 종료 시각**으로 시작을 채웁니다. 점검 시각을 모르면 그날 0시로 두고, 사이트는 날짜만 보여 줍니다.

```ts
const m = maintenances.find((x) => kstDay(x.end_at) === day)
  ?? (Math.abs(Date.parse(e.start_at) - pub) < 1.5 * DAY ? near : undefined)
if (m) return { ...e, start_at: new Date(m.end_at).toISOString(), start_after_update: false }
return e.update_day_known ? { ...e, start_at: `${day}T00:00:00+09:00`, start_after_update: false } : e
```

### 6. 같은 일정인지 판단하고, 사람이 고친 것은 지키기

[`collector/src/db.ts`](collector/src/db.ts)의 `saveEvent`: 공지가 수정되면 새로 넣지 않고 기존 일정을 고쳐야 합니다. 그런데 제목만 비교하면 "2배 캠페인 1차"처럼 **매달 반복되는 일정이 지난 회차를 덮어씁니다.** 그래서 제목이 같고, 같은 공지에서 왔거나 기간이 겹칠 때만 같은 일정으로 봅니다. 다른 공지가 어순이나 수식어만 바꿔 적은 일정은, 종류와 종료 시각이 같고 짧은 제목의 낱말이 모두 들어 있으면 하나로 합칩니다. 같은 공지를 다시 읽을 때는 전에 뽑은 제목을 LLM에 함께 보여 줘 같은 이름을 쓰게 하고, 기간이 똑같고 제목이 비슷하면 종류가 달라도 같은 일정으로 봅니다.

```ts
const near = must(
  await db.from('events').select(/* … */).eq('game_id', e.game_id)
    .or(`raw_post_id.eq.${e.raw_post_id},and(start_at.lte.${iso(e.end_at)},end_at.gte.${iso(e.start_at)})`).order('id'),
  'events 조회',
)!
// … near에서 같은 일정(old)을 찾는다
// 관리자가 손댄 일정은 덮어쓰지 않는다. 제목·종류·시각을 바꿨을 수 있어 수집 당시 제목으로도 찾는다.
const edited = !old && near.some((o) => o.collected_title === e.title)
if (edited || old?.collected_title || old?.status === 'rejected') return
```

관리자가 일정을 고치면 수집 당시 제목을 `collected_title`에 남깁니다. 이 값이 있는 일정과 숨긴 일정은 수집기가 건드리지 않습니다.

### 7. 달력 배너에 쓸 그림 고르기

[`collector/src/image.ts`](collector/src/image.ts): 달력은 일정마다 공지의 일러스트를 배너로 깝니다. 본문의 그림에 번호를 붙여 LLM에 넘기고 **일정에 맞는 번호만 고르게** 해서, 주소를 지어낼 수 없습니다. 고른 그림은 파일 앞부분만 받아 크기를 읽고, 아이콘이나 세로로 긴 안내 그림은 거릅니다.

```ts
export const fitsBanner = ([w, h]: [number, number]) => w >= 400 && h >= 180 && w / h >= 1.2 && w / h <= 4.5
```

공지에 쓸 그림이 없는 일정과 직접 넣은 일정은 공식 공지 → 공식 유튜브 → 공식 X 순서로 찾아 주소를 넣었습니다. 전용 그림을 못 찾은 일정에는 그 버전의 대표 그림을 씁니다. 그림 파일은 복사하지 않고 주소만 저장하며, 사이트는 [`image-hosts.ts`](web/src/lib/image-hosts.ts)에 적은 공식 서버의 그림만 보여 줍니다.

---

## DB 설계

스키마는 [`supabase/migrations`](supabase/migrations)에 있습니다. **원문(`raw_posts`)과 일정(`events`)을 나눠 저장**해서, 일정이 어느 공지에서 나왔는지 따라갈 수 있습니다.

```mermaid
erDiagram
  games ||--o{ sources : "수집 채널"
  games ||--o{ events : "일정"
  sources ||--o{ raw_posts : "수집한 공지"
  sources ||--o{ crawl_runs : "실행 기록"
  games ||--o{ redeem_codes : "리딤코드"
  raw_posts |o--o{ events : "뽑아낸 일정"
  events {
    event_type type
    text title
    timestamptz start_at
    timestamptz end_at
    real confidence
    event_status status
    text source_url
    text image_url
    text collected_title
  }
  raw_posts {
    text external_id
    text content_hash
    text extract_status
  }
```

| 테이블 | 역할 | 자동 삭제 |
| --- | --- | --- |
| `games` | 게임 이름, 색, 아이콘 주소, 서버 시간대 | 안 함 |
| `sources` | 채널 주소, 파서 이름, 마지막 성공 시각, 연속 실패 횟수 | 안 함 |
| `raw_posts` | 수집한 공지 원문과 해시 | 수집 45일 뒤 |
| `events` | 사이트에 보여 줄 일정 | 종료 90일 뒤 |
| `redeem_codes` | 리딤코드, 보상, 처음 · 마지막으로 확인한 시각 | 안 함 (출처에서 사라지면 숨김) |
| `crawl_runs` | 실행 결과와 오류 | 30일 뒤 |
| `admins` | 관리자로 등록된 계정 | 안 함 |

원문이 먼저 지워져도 일정에는 원문 링크가 남도록 `source_url`을 따로 저장하고, 외래 키는 `on delete set null`로 두었습니다.

### 권한은 화면이 아니라 DB에서 막기

[`supabase/migrations/0003_admin.sql`](supabase/migrations/0003_admin.sql): 사이트에는 공개해도 되는 publishable 키만 있습니다. 누가 무엇을 할 수 있는지는 **Postgres의 RLS(행 단위 보안)** 가 정하므로, 화면 코드에 실수가 있어도 DB가 막습니다.

```sql
create policy "public read published events" on events for select using (status = 'published');

create policy "admin write events" on events for all to authenticated
  using (exists (select 1 from admins where user_id = (select auth.uid())))
  with check (exists (select 1 from admins where user_id = (select auth.uid())));
```

| 누가 | 할 수 있는 일 |
| --- | --- |
| 방문자 | 게시된 일정, 쓸 수 있는 리딤코드, 켜져 있는 게임 읽기 |
| 로그인했지만 관리자가 아닌 사람 | 방문자와 같음 |
| 관리자 | 일정, 게임, 리딤코드 추가 · 수정, 수집 상태 보기 (삭제는 할 수 없음) |
| 수집기 (secret 키) | 전체. 키는 GitHub Secrets에만 둠 |

---

## 사이트와 관리자 화면

- **달력 · 목록** ([`/calendar`](https://game-moa.fridgeo.workers.dev/calendar)): 화면을 1시간마다 정적 파일로 만들어 Cloudflare에 올립니다. 방문할 때 서버가 그리지 않으므로 무료 한도에 걸리지 않습니다(특별 방송 · 리딤코드 화면도 같습니다). 필터와 달 이동은 브라우저가 처리하고, 지난 달은 두 달 전까지 볼 수 있습니다. 보기 방식, 달, 게임 정렬, 게임 · 종류 필터는 모두 주소(`?view=` `?from=` `?sort=` `?games=` `?types=`)에 담아서, 링크를 보내면 같은 화면이 열립니다. 고른 관심 게임은 쿠키로 기억해, 주소에 게임이 없으면 다음 방문에도 그대로 적용합니다.
  - **달력**은 한 달 단위로 보여 주고, 달을 넘기면 옆으로 미끄러지듯 바뀝니다. 게임은 마감이 가까운 순서가 기본이고 이름순으로 바꿀 수 있습니다.
  - **특별 방송**은 폭 1440px 이상인 화면에서 달력 왼쪽에 곧 시작하거나 끝날 방송부터 보여 줍니다. 그보다 좁으면 전체보기 버튼만 보여 줍니다.
  - **리딤코드**는 넓은 화면에서 달력 옆에 마감이 가까운 코드부터 보여 주고(만료일을 모르는 코드는 게임마다 돌아가며 고릅니다), 위에서 고른 관심 게임을 따릅니다. 좁은 화면에서는 전체보기 버튼만 보여 줍니다.
  - 화이트 모드와 다크 모드를 고를 수 있습니다.
- **특별 방송** (`/broadcasts`): 예정 · 진행 중인 공식 방송과 최근 30일 안에 끝난 방송을 보여 주고, 게임을 골라 볼 수 있습니다(`?games=genshin,hsr`). 일정 종류가 `방송`(broadcast)이고 게시한 것만 나옵니다.
  - 공식 방송은 원신, 스타레일, 젠레스 존 제로, 엔드필드, 명조, 니케, 명일방주만 모읍니다. 호요버스 게임 3개는 공식 공지에서, 나머지 4개는 공식 유튜브 채널의 예약 생방송에서 읽습니다.
- **리딤코드** (`/codes`): 지금 쓸 수 있는 코드를 만료일, 복사 버튼과 함께 보여 줍니다. 게임별과 마감 임박순(`?sort=deadline`)으로 볼 수 있고, 게임을 골라 볼 수 있습니다(`?games=genshin,hsr`). 지금 쓸 수 있는 코드가 없는 게임은 "추후 업데이트 예정"으로 따로 보여 줍니다. 원신, 스타레일, 젠레스 존 제로는 자동으로 수집합니다. 공식 공지에는 코드가 거의 실리지 않아, 코드가 살아 있는지 매일 확인하는 비공식 공개 API [hoyo-codes](https://github.com/seriaati/hoyo-codes)를 하루 한 번 읽습니다. LLM은 쓰지 않습니다.
  - 나머지 게임은 Claude Duet이 정리한 표를 관리자가 `/admin/codes`에 붙여 넣고, 출처를 확인한 코드만 게시합니다. 붙여 넣은 글은 칸마다 검사하고([`code-import.ts`](web/src/lib/code-import.ts)), 거절한 코드는 남겨 두어 다시 후보로 올라오지 않습니다. Duet에 보낼 지시문도 이 화면에서 복사합니다.
- **관리자** (`/admin`): 확인 필요 · 게시 중 · 숨김 일정을 고치고, 일정과 게임을 직접 추가하고, 채널별 수집 상태와 최근 오류를 봅니다. 저장한 내용은 공개 화면을 다음에 만들 때(최대 약 1시간 뒤) 보입니다.

모든 저장은 Server Action의 첫 줄에서 관리자인지 확인하고, 입력값을 검사한 뒤 DB에 씁니다([`actions.ts`](web/src/app/admin/actions.ts) · [`admin-form.ts`](web/src/lib/admin-form.ts)).

```ts
export async function saveEvent(prev: FormState, fd: FormData): Promise<FormState> {
  const sb = await requireAdmin()
  const values = fields(fd)
  // …
  const parsed = parseEvent(values)
  if (!parsed.ok) return fail(parsed.error)
  // …
  updateTag('events')
```

---

## 기술적으로 고민한 점

- **수집 범위와 예의:** 채널을 넣기 전에 robots.txt를 확인하고, 포털인 네이버와 다음은 약관도 읽었습니다. 네이버는 약관에서 허락 없는 자동 수집을 금지해서, 일정 공지가 네이버 카페 · 라운지에만 있는 **명일방주, 트릭컬, 이환, 리버스: 1999는 자동으로 수집하지 않고** 조사한 일정을 직접 넣습니다. 스텔라 소라도 공식 사이트에 공지 API가 있지만 요스타 이용약관이 자동 수집을 금지해서 직접 넣습니다. 실버 팰리스는 공식 공지를 읽을 채널이 없어, robots.txt로 AI 수집까지 허용한 비공식 팬 사이트의 일정표를 읽습니다. 공식 채널이 아니므로 다른 소스와 같은 검증을 거쳐야만 게시됩니다. 벽람항로도 한국 공지는 네이버 카페에만 있어, 약 2주 먼저 업데이트하는 일본 서버의 공식 공지를 읽습니다(이용약관에 자동 수집을 금지하는 조항이 없음을 확인). 실제 한국 일정과 며칠 다를 수 있어, 한국 공지가 나오면 관리자가 고칩니다. 다른 채널도 하루 한 번, 목록 한 페이지만 보고, 본문 요청 사이에는 1.5초를 쉽니다.
- **LLM을 믿는 범위:** LLM은 "무엇이 일정인가"만 정하고, 시각 해석 · 검증 · 게시 여부는 코드가 정합니다. 자동으로 게시되는 일정이라 틀린 것을 보여 주기보다 숨겨 두는 쪽을 골랐습니다.
- **추측이 번지지 않게:** 점검 종료 시각은 다른 일정의 시작을 채우는 데 쓰입니다. 추측한 점검 시각을 쓰면 여러 일정이 함께 틀리므로, 검증을 통과한 점검만 씁니다.
- **댓글 잘라내기:** 다음 카페는 글 페이지에 이용자 댓글이 함께 옵니다. 댓글의 날짜가 일정으로 뽑히지 않도록 본문 영역만 잘라서 넘깁니다.
- **비용:** GitHub Actions(공개 저장소), Supabase · Cloudflare · Vercel · Gemini의 무료 범위에서 돌도록 만들었습니다. 새 글만 LLM에 보내고, 분당 한도를 넘지 않게 호출 사이에 6초를 둡니다.

### 장애 기록: Vercel 한도 초과로 Cloudflare로 이전 (2027년 1월 2일)

- **문제:** 사이트의 모든 화면이 `402 DEPLOYMENT_DISABLED`로 막혔습니다. 마지막 배포는 성공했고 그 뒤로 바뀐 코드도 없어, 코드가 아니라 호스팅 계정 쪽을 확인했습니다.
- **원인:** Vercel 무료 요금제의 서버 CPU 한도(Fluid Active CPU, 월 4시간)를 넘겨 4시간 36분을 썼습니다. 달력 · 방송 · 리딤코드 화면은 데이터를 캐시했지만, 화면 일부는 방문할 때마다 서버가 다시 그리고 있었습니다. 게임 · 종류 · 달 필터마다 주소가 달라 조합이 많은데 검색 로봇에도 모두 열려 있었던 것도 사용량을 늘렸을 수 있습니다(로봇의 실제 비중은 확인하지 못했습니다).
- **선택:** 한도가 풀리기를 기다리면 약 4주 동안 사이트를 닫아야 했습니다. 리딤코드와 방송은 날짜가 지나면 쓸모가 없어, 정적 파일 요청이 무료이고 횟수 제한이 없는 Cloudflare Workers로 공개 화면을 옮겼습니다.
- **해결** ([#22](https://github.com/leesansa/game_moa/pull/22)):
  - 공개 화면을 정적 파일로 만들고, 필터 · 정렬 · 달 이동은 브라우저가 처리하게 바꿨습니다.
  - 공지 그림은 원본이 한 장에 최대 6.6MB이고 외부 사용을 막는 서버도 있어, 만들 때 줄여서 함께 올립니다.
  - 검색 로봇이 필터 주소를 돌지 않도록 `robots.txt`로 막았습니다.
  - 로그인과 저장에 서버가 필요한 관리자 화면은 Vercel에 남겼습니다.
- **결과:** 원인을 찾기 시작한 날 새 주소로 다시 열었습니다. Cloudflare는 완성된 파일만 보내므로 방문이 늘어도 서버 CPU를 쓰지 않습니다. Vercel용 빌드도 요청 1번에 쓰는 CPU가 크게 줄었습니다.

  | 화면 | 전 | 후 |
  | --- | --- | --- |
  | 달력 | 19ms | 2ms |
  | 리딤코드 | 11ms | 1ms |
  | 방송 | 10ms | 1ms |

  (예시 데이터로 로컬 서버에서 잰 값입니다. 실제 Vercel에서는 재지 못했습니다.)
- **감수한 점:** 사이트 주소가 바뀌었고, 관리자가 저장한 내용은 바로가 아니라 다음에 화면을 만들 때 보입니다. 지난 달은 두 달 전까지만 볼 수 있습니다. 관리자 화면은 Vercel의 중단이 풀릴 때까지 쓸 수 없습니다.
- **배운 점:** 무료 호스팅은 요청 수뿐 아니라 CPU 시간도 한도입니다. 방문자마다 내용이 같은 화면은 처음부터 정적으로 만들고, 사용량을 미리 살펴야 합니다.

### 아쉬운 점과 다음에 할 것

- GitHub Actions의 예약 실행은 정각을 보장하지 않아, 매일 수집은 09:00보다 몇 시간씩 늦게 시작하기도 하고, 1시간마다 하는 화면 갱신도 늦어질 수 있습니다.
- 직접 넣는 5개 게임(명일방주, 트릭컬, 이환, 리버스: 1999, 스텔라 소라)의 일정은 자동으로 갱신되지 않습니다.
- 대부분 공식 API가 아니라 홈페이지가 쓰는 주소를 읽으므로, 사이트가 개편되면 파서를 고쳐야 합니다.
- 점검 공지보다 이벤트 공지를 먼저 수집하면, 나중에 점검 시각을 알게 돼도 시작 시각을 다시 채우지 않습니다.
- 전에 뽑은 제목을 보여 줘도 LLM이 같은 일정을 전혀 다른 이름으로 적으면, 공지가 수정됐을 때 중복 일정이 생길 수 있습니다.
- 리딤코드는 만료일을 알 수 없고, 특정 지역에서만 되는 코드가 섞일 수 있습니다. 호요버스 게임 3개 말고는 관리자가 표를 붙여 넣어야 합니다.
- 마감 알림과 캘린더 구독(ICS)은 아직 만들지 않았습니다.

---

## 테스트

Node 내장 테스트를 돌립니다. 실제 공지에서 나온 표기를 그대로 사례로 씁니다.

- **수집기**: 제목 분류, 그림과 일정 잇기, 시각 변환, 지어낸 날짜 걸러내기, "점검 후" 채우기, 카페 본문 자르기, 같은 일정 판단과 관리자 수정 지키기, 리딤코드 거르기와 만료 처리
- **사이트**: 한국 시간 계산, 마감 임박 판단, 달력 막대 위치, 게임 정렬, 관리자 입력 검사, 허용한 그림 서버 확인, 리딤코드 보상 표기와 붙여 넣은 표 검사

수집 워크플로는 매번 타입 검사와 테스트를 먼저 통과해야 수집을 시작합니다([`collect.yml`](.github/workflows/collect.yml)).

---

## 폴더 구조

```text
├─ collector/src/
│  ├─ main.ts        한 번 실행할 때의 전체 흐름
│  ├─ hoyolab.ts     HoYoLAB 파서, 공통 요청 함수
│  ├─ sites.ts       그 밖의 채널 파서 9개
│  ├─ codes.ts       리딤코드 읽기와 저장
│  ├─ extract.ts     제목 분류, 시각 변환, LLM · 규칙 추출
│  ├─ image.ts       배너로 쓸 그림 고르기
│  ├─ validate.ts    게시 여부 판단, "점검 후" 시작 시각
│  └─ db.ts          조회 · 저장 · 오래된 데이터 삭제
├─ supabase/
│  ├─ migrations/    테이블, 권한(GRANT · RLS), 관리자
│  └─ seed.sql       게임 목록, 예시 일정, 수집 채널
├─ web/src/
│  ├─ app/calendar/  달력 · 목록
│  ├─ app/broadcasts/ 특별 방송
│  ├─ app/codes/     리딤코드
│  ├─ app/admin/     관리자 화면과 Server Actions
│  └─ lib/           DB 조회, 시간 계산, 입력 검사
└─ .github/workflows/collect.yml   매일 09:00(KST) 수집
```

---

## 로컬에서 실행

Node.js 24가 필요합니다.

**수집 로직만 보기** (DB 없이 실제 공지에서 뽑은 일정을 화면에 출력)

```bash
cd collector
npm install
npm run dry            # 모든 게임
npm run dry 니케       # 게임 하나만
npm run dry 리딤코드   # 리딤코드만
npm test
```

`collector/.env`에 `GEMINI_API_KEY`를 넣으면 LLM으로 뽑고, 없으면 정규식 규칙으로만 뽑습니다(`collector/.env.example` 참고). `ANTHROPIC_API_KEY`를 넣으면 Gemini 대신 Claude를 쓰도록 만들어 두었지만, 실제 키로 돌려 보지는 않았습니다.

**사이트**

```bash
cd web
npm install
npm run dev            # http://localhost:3000
npm test
```

`web/.env.local`에 Supabase 값이 없으면 예시 데이터로 달력을 보여 줍니다(`web/.env.example` 참고).

**DB까지 준비하기**

1. Supabase 프로젝트를 만들고 SQL Editor에서 `0001_init.sql` → `0002_grants.sql` → `0003_admin.sql` → `0004_images.sql` → `0005_drop_unused_columns.sql` → `0006_redeem_codes.sql` → `0007_code_review.sql` → `seed.sql` → `0008_youtube_sources.sql` 순서로 실행합니다. `seed.sql`은 예시 일정을 넣으므로 한 번만 실행합니다.
2. `web/.env.local`에는 URL과 publishable 키를, `collector/.env`에는 URL과 secret 키를 넣습니다.
3. 관리자는 Authentication → Users에서 계정을 만든 뒤 `insert into admins (user_id) select id from auth.users where email = '<이메일>';`로 등록합니다.
4. 자동 수집은 저장소 Secrets에 `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`(선택 `YOUTUBE_API_KEY`, `DISCORD_WEBHOOK_URL`)를 넣으면 시작됩니다.

**Cloudflare에 공개 화면 올리기**

달력, 방송, 리딤코드 화면은 정적 파일로 만들어 Cloudflare Workers에도 올립니다([`cloudflare.yml`](.github/workflows/cloudflare.yml)). 1시간마다, 그리고 `main`의 `web/`이 바뀔 때 새로 만듭니다. 공지 그림은 줄여서 함께 올립니다([`export-images.mjs`](web/scripts/export-images.mjs)). 관리자 화면은 서버가 필요해 올리지 않으며, 관리자가 저장한 내용은 다음에 만들 때 보입니다.

저장소 Secrets에 아래 값을 넣으면 시작되고, 하나라도 없으면 아무것도 올리지 않습니다.

- `CLOUDFLARE_API_TOKEN`: Cloudflare의 **Edit Cloudflare Workers** 템플릿으로 만든 API 토큰
- `CLOUDFLARE_ACCOUNT_ID`: Cloudflare 계정 ID
- `SUPABASE_PUBLISHABLE_KEY`: Supabase의 publishable 키(secret 키가 아님)
- `SUPABASE_URL`: 자동 수집에서 쓰는 값 그대로

새 게임을 더하려면 `sites.ts`에 파서를 만들고 `main.ts`의 `PARSERS`에 등록한 뒤, `sources`에 행을 넣습니다.
