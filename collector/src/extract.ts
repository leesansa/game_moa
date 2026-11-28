import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { z } from 'zod'
import { EVENT_TYPES, type EventType, type Extracted } from './types.ts'

// 1단계: 제목으로 일정이 들어 있을 만한 공지만 고른다 (기획서 6장 5단계)
const INCLUDE = /픽업|워프|기원|조달|모집|업데이트|점검|이벤트|방송|쿠폰|교환 ?코드|버전/
const EXCLUDE = /오류|피싱|주의|호환성|당첨|발표|정책|약관|개인정보|보상 지급|상점/
export const isScheduleTitle = (title: string) => INCLUDE.test(title) && !EXCLUDE.test(title)

const typeFromTitle = (title: string): EventType =>
  /점검/.test(title) ? 'maintenance'
  : /픽업|워프|기원|조달|모집/.test(title) ? 'banner'
  : /방송/.test(title) ? 'broadcast'
  : /쿠폰|교환 ?코드/.test(title) ? 'coupon'
  : /업데이트|버전/.test(title) ? 'update'
  : 'event'

// "+08:00" 같은 시간대 오프셋 (예: Asia/Shanghai)
export const offsetOf = (timeZone: string, at = new Date()) => {
  const name = new Intl.DateTimeFormat('en', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')!.value // 'GMT+08:00' 또는 'GMT'
  return name === 'GMT' ? '+00:00' : name.slice(3)
}

// 2단계 (API 키가 없을 때): "2026/11/11 12:00 ~ 2026/12/22 15:00" 형태만 찾는다.
// 신뢰도를 낮게 줘서 사람이 확인하기 전에는 게시되지 않게 한다.
const DT = String.raw`(\d{4})[/.\-](\d{1,2})[/.\-](\d{1,2})\.?\s*(\d{1,2}):(\d{2})`
const RANGE = new RegExp(`${DT}[^~\n]{0,20}~\\s*${DT}`, 'g')

export function extractByRules(title: string, body: string, serverOffset: string): Extracted[] {
  const iso = (y: string, m: string, d: string, h: string, mi: string) =>
    `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T${h.padStart(2, '0')}:${mi}:00${serverOffset}`
  const out: Extracted[] = []
  for (const m of body.matchAll(RANGE)) {
    const [, y1, m1, d1, h1, i1, y2, m2, d2, h2, i2] = m
    // 범위 바로 뒤에 "(한국 시간)"이 붙어 있으면 서버 시간이 아니라 KST
    const tz = /^\s*\(?\s*한국 시간/.test(body.slice(m.index + m[0].length, m.index + m[0].length + 12)) ? '+09:00' : serverOffset
    out.push({
      type: typeFromTitle(title),
      title: title.slice(0, 60),
      start_at: iso(y1, m1, d1, h1, i1).replace(serverOffset, tz),
      end_at: iso(y2, m2, d2, h2, i2).replace(serverOffset, tz),
      start_after_update: false,
      confidence: 0.6,
    })
  }
  return out
}

// 2단계 (기본): Claude가 본문을 읽고 일정 배열을 JSON으로 돌려준다.
const Schema = z.object({
  events: z.array(
    z.object({
      type: z.enum(EVENT_TYPES),
      title: z.string(),
      start_at: z.string(),
      end_at: z.string(),
      start_after_update: z.boolean(),
      confidence: z.number(),
    }),
  ),
})

const SYSTEM = `너는 한국어 게임 공지에서 게임 안 일정을 뽑아 JSON으로 정리한다.

규칙:
- 시작과 종료가 있는 게임 안 일정만 뽑는다: 버전 업데이트(update), 픽업·워프·기원(banner), 게임 내 이벤트(event), 점검(maintenance), 공식 방송(broadcast), 쿠폰 사용 기간(coupon).
- 공지 하나에 일정이 여러 개면 모두 뽑는다. 같은 기간의 캐릭터 픽업과 무기 픽업처럼 짝지어진 것은 각각 따로 뽑는다.
- title은 한국어 30자 이내로, 사이트 달력에 그대로 보일 이름이다. 예: "에이언즈★아하 캐릭터 이벤트 워프".
- start_at, end_at은 시간대 오프셋을 붙인 ISO 8601이다 (예: 2026-12-22T15:00:00+08:00). 공지의 "서버 시간"은 사용자가 알려 준 서버 시간대로 해석한다.
- 시작이 "업데이트 후", "점검 후"처럼 정확한 시각이 없으면 그 업데이트 날짜의 00:00(서버 시간)을 넣고 start_after_update를 true로 한다.
- 연도가 없으면 공지 게시일 기준으로 가장 가까운 해를 쓴다.
- confidence는 0~1이다. 날짜와 시각이 본문에 그대로 적혀 있으면 0.9 이상, 추측이 들어가면 0.7 이하로 한다.
- 일정이 없으면 events를 빈 배열로 둔다. 본문에 없는 일정을 지어내지 않는다.`

let client: Anthropic | undefined

export async function extractByClaude(input: {
  game: string
  title: string
  body: string
  publishedAt: string
  serverOffset: string
}): Promise<Extracted[]> {
  client ??= new Anthropic()
  const res = await client.messages.parse({
    model: 'claude-haiku-5-5',
    max_tokens: 8000,
    system: SYSTEM,
    output_config: { effort: 'low', format: zodOutputFormat(Schema) },
    messages: [
      {
        role: 'user',
        content: `게임: ${input.game}\n서버 시간대: UTC${input.serverOffset}\n게시일: ${input.publishedAt}\n제목: ${input.title}\n\n본문:\n${input.body}`,
      },
    ],
  })
  if (res.stop_reason === 'refusal') throw new Error(`추출 거절: ${res.stop_details?.category ?? '사유 없음'}`)
  if (res.stop_reason === 'max_tokens') throw new Error('추출 결과가 max_tokens에서 잘림')
  if (!res.parsed_output) throw new Error('추출 결과 JSON 파싱 실패')
  return res.parsed_output.events
}
