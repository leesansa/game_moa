import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { setTimeout as sleep } from 'node:timers/promises'
import { ApiError, GoogleGenAI } from '@google/genai'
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

// 본문의 "2026/12/16 11:00(KST)"를 "2026-12-16T11:00:00+09:00"으로 바꾼다.
// 공지마다 KST·한국 시간·UTC+8·서버 시간이 섞여 있고 LLM이 이를 자주 틀려서 코드로 확정한다.
// 표기가 없으면 "~" 뒤쪽 시각의 표기를, 그것도 없으면 서버 시간을 따른다.
const LABEL = String.raw`\s*\(?\s*(KST|한국 시간|UTC\+\d{1,2}|서버 시간)\s*\)?`
const DT = String.raw`(\d{4})[/.\-](\d{1,2})[/.\-](\d{1,2})\.?\s*([01]?\d|2[0-3]):(\d{2})`
const STAMP = new RegExp(`${DT}(?:${LABEL})?(?=(?:\\s*~\\s*${DT.replace(/\((?!\?)/g, '(?:')}${LABEL})?)`, 'g')

export const normalizeTimes = (body: string, serverOffset: string) =>
  body.replace(STAMP, (_, y, m, d, h, mi, own, next) => {
    const label: string = own ?? next ?? ''
    const tz = /KST|한국/.test(label) ? '+09:00' : label.startsWith('UTC') ? `+${label.slice(4).padStart(2, '0')}:00` : serverOffset
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T${h.padStart(2, '0')}:${mi}:00${tz}`
  })

// 공지마다 「별빛」 이벤트 / 별빛 이벤트 설명 / 별빛으로 달리 적어 같은 일정이 중복되지 않게 제목을 맞춘다
export const cleanTitle = (t: string) => t.replace(/[「」『』]/g, '').replace(/\s*이벤트(\s*설명)?\s*$/, '').trim() || t

// 2단계 (API 키가 없을 때): "시각 ~ 시각" 형태만 찾는다.
// 신뢰도를 낮게 줘서 사람이 확인하기 전에는 게시되지 않게 한다.
const ISO = String.raw`(\d{4}-\d\d-\d\dT\d\d:\d\d:00\+\d\d:\d\d)`
const RANGE = new RegExp(`${ISO}[^~\n]{0,20}~\\s*${ISO}`, 'g')

export function extractByRules(title: string, body: string, serverOffset: string): Extracted[] {
  return [...normalizeTimes(body, serverOffset).matchAll(RANGE)].map(([, start_at, end_at]) => ({
    type: typeFromTitle(title),
    title: cleanTitle(title).slice(0, 60),
    start_at,
    end_at,
    start_after_update: false,
    confidence: 0.6,
  }))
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
- start_at, end_at은 시간대 오프셋을 붙인 ISO 8601이다 (예: 2026-12-22T15:00:00+08:00). 본문의 시각은 이미 이 형식으로 바꿔 두었으니 오프셋까지 그대로 옮긴다.
- 시작이 "업데이트 후", "점검 후"처럼 정확한 시각이 없으면 그 업데이트 날짜의 00:00(서버 시간)을 넣고 start_after_update를 true로 한다. 업데이트 날짜가 본문에 없으면 추측하지 말고 게시일의 00:00을 넣는다.
- 연도가 없으면 공지 게시일 기준으로 가장 가까운 해를 쓴다.
- confidence는 0~1이다. 날짜와 시각이 본문에 그대로 적혀 있으면 0.9 이상, 추측이 들어가면 0.7 이하로 한다.
- 일정이 없으면 events를 빈 배열로 둔다. 본문에 없는 일정을 지어내지 않는다.`

// 제목을 맞추고, 본문에 없는 시각을 쓴 일정은 신뢰도를 낮춰 자동 게시를 막는다 (모델이 매긴 신뢰도는 추측이어도 높다).
// 점검 종료는 "예상 소요 시간 5시간"으로 계산한 값이라 시작만 확인한다.
export const clean = (items: Extracted[], i: Pick<ExtractInput, 'body' | 'serverOffset'>): Extracted[] => {
  const inBody = new Set(Array.from(normalizeTimes(i.body, i.serverOffset).matchAll(new RegExp(ISO, 'g')), (m) => Date.parse(m[1])))
  const has = (t: string) => inBody.has(Date.parse(t))
  return items.map((e) => {
    const known = (e.start_after_update || has(e.start_at)) && (e.type === 'maintenance' || has(e.end_at))
    return { ...e, title: cleanTitle(e.title), confidence: known ? e.confidence : Math.min(e.confidence, 0.5) }
  })
}

export type ExtractInput = { game: string; title: string; body: string; publishedAt: string; serverOffset: string }

const userText = (i: ExtractInput) =>
  `게임: ${i.game}\n서버 시간대: UTC${i.serverOffset}\n게시일: ${i.publishedAt}\n제목: ${i.title}\n\n본문:\n${normalizeTimes(i.body, i.serverOffset)}`

let client: Anthropic | undefined

export async function extractByClaude(input: ExtractInput): Promise<Extracted[]> {
  client ??= new Anthropic()
  const res = await client.messages.parse({
    model: 'claude-haiku-5-5',
    max_tokens: 8000,
    system: SYSTEM,
    output_config: { effort: 'low', format: zodOutputFormat(Schema) },
    messages: [{ role: 'user', content: userText(input) }],
  })
  if (res.stop_reason === 'refusal') throw new Error(`추출 거절: ${res.stop_details?.category ?? '사유 없음'}`)
  if (res.stop_reason === 'max_tokens') throw new Error('추출 결과가 max_tokens에서 잘림')
  if (!res.parsed_output) throw new Error('추출 결과 JSON 파싱 실패')
  return clean(res.parsed_output.events, input)
}

// 2단계 (무료 대안): Gemini API. 무료 등급 한도는 자주 바뀌므로 실패하면 main에서 규칙 추출로 넘어간다.
// 모델은 GEMINI_MODEL로 바꿀 수 있다.
let gemini: GoogleGenAI | undefined

export async function extractByGemini(input: ExtractInput, retries = 2): Promise<Extracted[]> {
  gemini ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  const res = await gemini.models.generateContent({
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    contents: userText(input),
    config: {
      systemInstruction: SYSTEM,
      responseMimeType: 'application/json',
      responseJsonSchema: z.toJSONSchema(Schema),
      temperature: 0,
    },
  }).catch(async (err) => {
    // 5xx는 일시적인 혼잡이라 20초 뒤 다시 시도
    if (!(err instanceof ApiError) || err.status < 500 || retries === 0) throw err
    await sleep(20_000)
    return null
  })
  if (!res) return extractByGemini(input, retries - 1)
  if (!res.text) throw new Error(`Gemini 응답 없음: ${res.candidates?.[0]?.finishReason ?? '사유 없음'}`)
  // 스키마를 지정해도 한 번 더 검사한다 (모델 출력은 신뢰 경계 밖)
  return clean(Schema.parse(JSON.parse(res.text)).events, input)
}
