import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { setTimeout as sleep } from 'node:timers/promises'
import { ApiError, GoogleGenAI, type ContentListUnion } from '@google/genai'
import { z } from 'zod'
import { fetchImage } from './image.ts'
import { EVENT_TYPES, type EventType, type Extracted } from './types.ts'

// 1단계: 제목으로 일정이 들어 있을 만한 공지만 고른다 (기획서 6장 5단계)
// 영어 낱말은 영어로 공지하는 Steam(림버스 컴퍼니)용
const INCLUDE = /픽업|워프|기원|조달|모집|업데이트|점검|이벤트|방송|쿠폰|교환 ?코드|버전|튜닝|뽑기|시즌|헤드헌팅|update|maintenance|event|extraction|livestream|broadcast|coupon|season/i
const EXCLUDE = /오류|피싱|주의|호환성|당첨|발표|정책|약관|개인정보|보상 지급|상점|문제점|개선사항|설문|런처|known issue|survey|compensation|improvement/i
export const isScheduleTitle = (title: string) => INCLUDE.test(title) && !EXCLUDE.test(title)

const typeFromTitle = (title: string): EventType =>
  /점검|maintenance/i.test(title) ? 'maintenance'
  : /픽업|워프|기원|조달|모집|튜닝|뽑기|헤드헌팅|extraction/i.test(title) ? 'banner'
  : /방송|스페셜 프로그램|livestream|broadcast/i.test(title) ? 'broadcast'
  : /쿠폰|교환 ?코드|coupon/i.test(title) ? 'coupon'
  : /업데이트|버전|update/i.test(title) ? 'update'
  : 'event'

// "+08:00" 같은 시간대 오프셋 (예: Asia/Shanghai)
export const offsetOf = (timeZone: string, at = new Date()) => {
  const name = new Intl.DateTimeFormat('en', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')!.value // 'GMT+08:00' 또는 'GMT'
  return name === 'GMT' ? '+00:00' : name.slice(3)
}

// 본문의 "2026/12/16 11:00(KST)", "12월 22일(화) 오전 10시 59분", "12/17(목) 12:00"을 "2026-12-16T11:00:00+09:00"으로 바꾼다.
// 공지마다 표기와 시간대가 섞여 있고 LLM이 이를 자주 틀려서 코드로 확정한다.
// 시간대 표기가 없으면 "~" 뒤쪽 시각의 표기를, 그것도 없으면 서버 시간을 따른다. 연도가 없으면 게시일에 가장 가까운 해를 쓴다.
const LABEL = String.raw`(?:\s*\(?\s*(KST|한국 ?시간|UTC\+\d{1,2}|서버 ?시간)(?: ?기준)?\s*\)?)?`
// 영어 요일 "(Thu)"와 "10:00 AM"은 Steam 공지(림버스 컴퍼니) 표기
const DATE = String.raw`(?:(\d{4})(?:\s*년\s*|[/.\-])|(?<![\d.]))(\d{1,2})(?:\s*월\s*|[/.\-])(\d{1,2})(?:\s*일|\.)?\s*(?:\(\s*(?:[월화수목금토일]|(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\.?)\s*\))?`
const TIME = String.raw`(오전|새벽|오후|낮)?\s*(\d{1,2})(?:\s*시(?:\s*(\d{1,2})\s*분)?|:(\d{2})(?::\d{2})?)(?!\d)(?:\s*([AaPp])\.?[Mm]\.?(?![A-Za-z]))?`
// "06:59 점검 전까지 (한국 시간)"처럼 시각과 떨어져 적힌 표기. 표의 다른 칸이나 다른 시각의 표기를 빌려 오지 않게 숫자·줄바꿈·| 앞에서 멈춘다.
const FAR_LABEL = /^[^\n|()\d]{1,25}\(\s*(KST|한국 ?시간)(?: ?기준)?\s*\)/
// 날짜 없이 "~ 오후 3시"만 있으면 앞 시각과 같은 날
const STAMP = new RegExp(`(?:${DATE}\\s*|(?<=[~～]\\s*))${TIME}${LABEL}`, 'g')

// Steam(림버스 컴퍼니) 공지의 영어 표기를 위 형식으로 먼저 바꾼다.
// "Dec. 24th, 2026" → 2026/12/24, "26. 12. 24" → 2026/12/24, "10:00 AM through 12:00 PM on Dec. 24th" → "12/24 10:00 AM ~ 12/24 12:00 PM"
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const EN_DATE = String.raw`\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:uary|ruary|ch|il|e|y|ust|t|tember|ober|ember)?\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?!:)(?:,?\s*(\d{4})\b)?,?`
const EN_TIME = String.raw`\d{1,2}:\d{2}(?:\s*[AaPp]\.?[Mm]\.?(?![A-Za-z]))?`
export const fromEnglish = (body: string) =>
  body
    .replace(new RegExp(EN_DATE, 'g'), (_, mon: string, d: string, y?: string) => `${y ? `${y}/` : ''}${MONTHS.indexOf(mon.toLowerCase()) + 1}/${d}`)
    .replace(/(?<![\d./\w])(2\d)\/(1[0-2]|0?[1-9])\/(\d{1,2})(?![\d/])/g, '20$1/$2/$3') // 26/12/24 → 2026/12/24
    .replace(/(?<![\d.\w])(2\d)\.\s+(1[0-2]|0?[1-9])\.\s+(\d{1,2})(?![\d.:])/g, (_, y: string, mo: string, d: string) => `20${y}/${mo}/${d}`)
    .replace(new RegExp(`(?:\\bfrom\\s+)?(${EN_TIME})\\s+(?:through|to|until|-|~)\\s+(${EN_TIME})\\s+on\\s+((?:\\d{4}/)?\\d{1,2}/\\d{1,2})`, 'gi'), '$3 $1 ~ $3 $2')
    .replace(new RegExp(`(${EN_TIME})\\s+(?:through|to|until)\\s+(?=(?:\\d{4}/)?\\d{1,2}/\\d{1,2}|\\d{1,2}:\\d{2})`, 'gi'), '$1 ~ ')

export const normalizeTimes = (raw: string, serverOffset: string, publishedAt: string) => {
  const body = fromEnglish(raw)
  const pub = Date.parse(publishedAt)
  const pad = (s: string | number) => String(s).padStart(2, '0')
  let day = ''
  let prevEnd = -1
  const found = [...body.matchAll(STAMP)].flatMap((m) => {
    const [all, y, mo, d, ampm, h, min1, min2, ap, label] = m
    const gap = body.slice(prevEnd, m.index)
    prevEnd = m.index + all.length
    if (mo) {
      const year = y ?? [-1, 0, 1].map((n) => new Date(pub).getUTCFullYear() + n)
        .reduce((p, c) => (Math.abs(Date.UTC(c, +mo - 1, +d) - pub) < Math.abs(Date.UTC(p, +mo - 1, +d) - pub) ? c : p))
      day = `${year}-${pad(mo)}-${pad(d)}`
    } else if (!/^\s*[~～]\s*$/.test(gap)) return []
    const pm = ampm === '오후' || ampm === '낮' || /p/i.test(ap ?? '')
    const hour = pm ? (+h % 12) + 12 : ampm || ap ? +h % 12 : +h
    if (hour > 23 || Number.isNaN(Date.parse(day))) return []
    return [{ at: m.index, end: prevEnd, text: `${day}T${pad(hour)}:${min1 ? pad(min1) : min2 ?? '00'}:00`, label: label ?? body.slice(prevEnd).match(FAR_LABEL)?.[1] ?? '' }]
  })
  let out = ''
  let pos = 0
  found.forEach((f, i) => {
    const next = found[i + 1]
    const label = f.label || (next && /^\s*(?:[~～]|부터)\s*$/.test(body.slice(f.end, next.at)) ? next.label : '')
    const tz = /KST|한국/.test(label) ? '+09:00' : label.startsWith('UTC') ? `+${pad(label.slice(4))}:00` : serverOffset
    out += body.slice(pos, f.at) + f.text + tz
    pos = f.end
  })
  return out + body.slice(pos)
}

// 공지마다 「별빛」 이벤트 / 별빛 이벤트 설명 / 별빛으로 달리 적어 같은 일정이 중복되지 않게 제목을 맞춘다
export const cleanTitle = (t: string) => t.replace(/[「」『』]|\[복각\]\s*/g, '').replace(/\s*이벤트(\s*설명)?\s*$/, '').trim() || t

// 2단계 (API 키가 없을 때): "시각 ~ 시각" 형태만 찾는다.
// 신뢰도를 낮게 줘서 사람이 확인하기 전에는 게시되지 않게 한다.
const ISO = String.raw`(\d{4}-\d\d-\d\dT\d\d:\d\d:00\+\d\d:\d\d)`
const RANGE = new RegExp(`${ISO}[^~\n]{0,20}~\\s*${ISO}`, 'g')

export function extractByRules(title: string, body: string, serverOffset: string, publishedAt: string): Extracted[] {
  return [...normalizeTimes(body, serverOffset, publishedAt).matchAll(RANGE)].map(([, start_at, end_at]) => ({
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
      image: z.number().int().nullable(),
      confidence: z.number(),
    }),
  ),
})

const SYSTEM = `너는 한국어 게임 공지에서 게임 안 일정을 뽑아 JSON으로 정리한다.

규칙:
- 시작과 종료가 있는 게임 안 일정만 뽑는다: 버전 업데이트(update), 픽업·워프·기원(banner), 게임 내 이벤트(event), 점검(maintenance), 공식 방송(broadcast), 쿠폰 사용 기간(coupon).
- 공지 하나에 일정이 여러 개면 모두 뽑는다. 같은 기간의 캐릭터 픽업과 무기 픽업처럼 짝지어진 것은 각각 따로 뽑는다.
- title은 한국어 30자 이내로, 사이트 달력에 그대로 보일 이름이다. 예: "에이언즈★아하 캐릭터 이벤트 워프". 공지가 영어나 일본어면 제목을 한국어로 옮기되 고유 이름은 공지 표기를 따른다.
- start_at, end_at은 시간대 오프셋을 붙인 ISO 8601이다 (예: 2026-12-22T15:00:00+08:00). 본문의 시각은 이미 이 형식으로 바꿔 두었으니 오프셋까지 그대로 옮긴다.
- 시작이 "업데이트 후", "점검 후"처럼 정확한 시각이 없으면 그 업데이트 날짜의 00:00(서버 시간)을 넣고 start_after_update를 true로 한다. 업데이트 날짜가 본문에 없으면 추측하지 말고 게시일의 00:00을 넣는다.
- 앞으로 있을 업데이트(update)나 공식 방송(broadcast)이 시각 없이 날짜만 공지됐으면 그날 00:00을 start_at, 그날 23:59를 end_at으로 넣고 start_after_update는 false로 한다. 일정이 바뀌었다는 공지면 바뀐 날짜만 뽑는다. 다른 일정의 기간에 "2026/12/23 4.8 버전 업데이트 후"처럼 앞으로 있을 버전 업데이트 날짜가 적혀 있으면 "4.8 버전 업데이트"도 그날 하루짜리 update로 함께 뽑는다.
- 새 버전을 소개하는 "특별 방송", "프리뷰 스페셜 프로그램", "생방송"은 broadcast다. 시작 시각만 있고 종료가 없으면 시작 2시간 뒤를 end_at으로 넣는다. 이미 끝난 방송의 다시 보기 안내나 리딤코드 만료 시각은 방송 일정으로 뽑지 않는다.
- 연도가 없으면 공지 게시일 기준으로 가장 가까운 해를 쓴다.
- 종료 시각이 없는 상시 콘텐츠, 유료 상품·패키지·코스튬의 판매와 재판매, 커뮤니티·SNS 이벤트, 오프라인 행사는 뽑지 않는다.
- 종료가 "버전 업데이트 점검 전", "3회 진행 후 종료"처럼 날짜 없이 적힌 일정은 뽑지 않는다. 다른 일정의 종료 시각을 빌려 쓰지 않는다.
- 보상 수령·우편 보관·교환 기간, 아이템 사용 기한, "○○ 종료" 예고도 따로 뽑지 않는다.
- 서버마다 시간이 다르면 한국 서버 일정만 뽑는다.
- 본문의 [그림 1], [그림 2]는 바로 앞 글에 딸린 그림이다. image에는 그 일정을 설명하는 항목(제목부터 다음 항목 제목 전까지)에 처음 나오는 그림 번호를 넣는다. 그 항목에 그림이 없으면 null로 한다.
- confidence는 0~1이다. 날짜와 시각이 본문에 그대로 적혀 있으면 0.9 이상, 추측이 들어가면 0.7 이하로 한다.
- 일정이 없으면 events를 빈 배열로 둔다. 본문에 없는 일정을 지어내지 않는다.`

// 보상 지급·우편 보관 기간은 프롬프트에서 빼라고 해도 모델이 가끔 뽑는다
const REWARD = /(보상|우편).*(지급|수령|보관|기간)/

// 제목을 맞추고, 본문에 없는 시각을 쓴 일정은 신뢰도를 낮춰 자동 게시를 막는다 (모델이 매긴 신뢰도는 추측이어도 높다).
// 점검 종료는 "예상 소요 시간 5시간"으로 계산한 값이라 시작만 확인한다.
export const clean = (items: (Extracted & { image?: number | null })[], i: Pick<ExtractInput, 'title' | 'body' | 'serverOffset' | 'publishedAt'>): Extracted[] => {
  // 가벼운 모델은 가끔 제목의 글자를 깨뜨린다. 낱말의 절반 이상이 공지에 있어야 믿는다.
  // 외국어 공지(Steam 영어, 벽람항로 일본어)는 제목을 한국어로 옮기므로 이 검사를 하지 않는다.
  const source = (i.title + i.body).replace(/\s/g, '')
  // [그림:주소] 표시의 한글은 공지 글이 아니고, 소녀전선2는 영어 공지의 인형 이름만 한글로 바꿔 두므로 한글이 얼마나 되는지로 가른다.
  const letters = (i.title + i.body.replace(IMAGE, '')).match(/[A-Za-z가-힣ぁ-ヿ一-鿿]/g) ?? []
  const korean = letters.filter((c) => c >= '가').length > letters.length * 0.3
  const readable = (t: string) => {
    if (!korean) return true
    const words = t.match(/[\p{L}\p{N}]+/gu) ?? []
    return words.filter((w) => source.includes(w)).length * 2 >= Math.max(1, words.length)
  }
  const images = imagesOf(i.body)
  const text = normalizeTimes(i.body, i.serverOffset, i.publishedAt)
  const dayText = fromEnglish(i.body) // 날짜만 찾을 때는 시각을 ISO로 바꾸기 전 본문을 본다
  const inBody = new Set(Array.from(text.matchAll(new RegExp(ISO, 'g')), (m) => Date.parse(m[1])))
  // "12/16 12:00 ~ 버전 업데이트 점검 전"처럼 종료가 날짜가 아닌 시작 시각. 모델이 다른 일정의 종료를 붙여도 게시하지 않는다.
  const open = new Set(Array.from(text.matchAll(new RegExp(`${ISO}\\s*[~～]\\s*(?!\\s|${ISO})`, 'g')), (m) => Date.parse(m[1])))
  const ranges = new Set(Array.from(text.matchAll(RANGE), (m) => `${Date.parse(m[1])}~${Date.parse(m[2])}`))
  const borrowed = (e: Extracted) => {
    const [start, end] = [Date.parse(e.start_at), Date.parse(e.end_at)]
    if (e.type === 'maintenance' || !open.has(start)) return false // 점검 종료는 계산한 값이라 보지 않는다
    // 같은 시각에 시작하는 일정이 여럿일 수 있어, 제목 바로 뒤에 적힌 기간을 먼저 본다
    const at = text.indexOf(cleanTitle(e.title))
    const own = at < 0 ? null : text.slice(at).match(new RegExp(`${ISO}[^~～\n]{0,20}[~～]\\s*(${ISO})?`))
    return own && Date.parse(own[1]) === start ? Date.parse(own[2]) !== end : !ranges.has(`${start}~${end}`)
  }
  const has = (t: string) => inBody.has(Date.parse(t))
  return items.filter((e) => !REWARD.test(e.title)).map(({ image, ...e }) => {
    const [, mo, d] = e.start_at.slice(0, 10).split('-').map(Number)
    const day = `(?<!\\d)0?${mo}\\s*(?:월|/)\\s*0?${d}(?!\\d)`
    // "12/30(수)로 변경"처럼 날짜만 공지된 업데이트는 하루 일정으로 받는다
    const dayOnly = ['update', 'broadcast'].includes(e.type) && e.start_at.slice(0, 10) === e.end_at.slice(0, 10)
      && e.start_at.slice(11, 16) === '00:00' && e.end_at.slice(11, 16) === '23:59' && new RegExp(day).test(dayText)
    // 방송 공지에는 시작 시각만 있고 종료가 없는 것이 보통이다. 시작이 본문에 있으면 2시간짜리로 본다.
    const live = e.type === 'broadcast' && !dayOnly && has(e.start_at) && !has(e.end_at)
    const known = readable(e.title) && (live || !borrowed(e)) && (live || dayOnly || ((e.start_after_update || has(e.start_at)) && (e.type === 'maintenance' || has(e.end_at))))
    const update_day_known = e.start_after_update && new RegExp(`${day}[^\\n~]{0,40}후`).test(dayText)
    // 한국어 공지의 날짜는 한국 날짜다. 서버 시간대(+08:00)로 두면 달력에서 이틀에 걸친다
    const date = e.start_at.slice(0, 10)
    const span = dayOnly ? { start_at: `${date}T00:00:00+09:00`, end_at: `${date}T23:59:00+09:00`, start_after_update: false }
      : live ? { end_at: new Date(Date.parse(e.start_at) + 2 * 36e5).toISOString(), start_after_update: false } : {}
    return { ...e, ...span, title: cleanTitle(e.title), update_day_known, image_url: images[(image ?? 0) - 1] ?? null, confidence: known ? e.confidence : Math.min(e.confidence, 0.5) }
  })
}

const IMAGE = /\[그림:(\S+?)\]/g
export const imagesOf = (body: string) => Array.from(body.matchAll(IMAGE), (m) => m[1])
// 긴 주소 대신 번호를 보여 준다 (토큰을 아끼고, 모델이 주소를 지어내지 못하게).
// 번호는 윗줄 끝에 붙인다. 따로 한 줄로 두면 모델이 아래 항목의 그림으로 읽는다.
export const numberImages = (body: string) => {
  let n = 0
  return body.replace(/\s*\[그림:\S+?\]/g, () => ` [그림 ${++n}]`).trim()
}

export type ExtractInput = { game: string; title: string; body: string; publishedAt: string; serverOffset: string; known?: { type: EventType; title: string }[] }

// 전에 뽑은 제목을 보여 줘, 다시 읽은 공지의 같은 일정이 다른 이름으로 또 저장되지 않게 한다
const knownText = (known: ExtractInput['known'] = []) =>
  known.length ? `\n\n이 공지에서 전에 뽑은 일정 (종류 | 제목):\n${known.map((k) => `- ${k.type} | ${k.title}`).join('\n')}\n본문에 있는 일정이 이 목록의 일정과 같으면 type과 title을 목록 그대로 쓴다. 목록에 같은 일정이 둘 이상이면 먼저 나온 것 하나만 쓴다. 본문에 없는 일정은 목록에 있어도 뽑지 않고, 목록에 없는 일정은 새로 뽑는다.` : ''

export const userText = (i: ExtractInput) =>
  `게임: ${i.game}\n서버 시간대: UTC${i.serverOffset}\n게시일: ${i.publishedAt}\n제목: ${i.title}${knownText(i.known)}\n\n본문:\n${normalizeTimes(numberImages(i.body), i.serverOffset, i.publishedAt)}`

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

async function askGemini<T>(system: string, contents: ContentListUnion, schema: z.ZodType<T>, retries = 2): Promise<T> {
  gemini ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  const res = await gemini.models.generateContent({
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    contents,
    config: {
      systemInstruction: system,
      responseMimeType: 'application/json',
      responseJsonSchema: z.toJSONSchema(schema),
      temperature: 0,
    },
  }).catch(async (err) => {
    // 5xx는 일시적인 혼잡이라 20초 뒤 다시 시도
    if (!(err instanceof ApiError) || err.status < 500 || retries === 0) throw err
    await sleep(20_000)
    return null
  })
  if (!res) return askGemini(system, contents, schema, retries - 1)
  if (!res.text) throw new Error(`Gemini 응답 없음: ${res.candidates?.[0]?.finishReason ?? '사유 없음'}`)
  // 스키마를 지정해도 한 번 더 검사한다 (모델 출력은 신뢰 경계 밖)
  return schema.parse(JSON.parse(res.text))
}

export const extractByGemini = async (input: ExtractInput) => clean((await askGemini(SYSTEM, userText(input), Schema)).events, input)

// 글이 거의 없이 그림으로만 일정을 알리는 공지 (원신 "이벤트 알림", 스타레일 "한눈에 보기" 등)
export const isImagePost = (body: string) => imagesOf(body).length > 0 && body.replace(IMAGE, '').trim().length < 400

const READ = `게임 공지 그림에 적힌 글자를 그대로 옮겨 적는다.
- 그림 순서대로, 그림마다 항목 제목과 기간을 한 줄에 하나씩 적는다.
- 날짜, 시각, "(한국 시간)", "(서버 시간)", "업데이트 후" 같은 표기는 한 글자도 바꾸거나 빼지 않는다.
- 그림에 없는 글자를 채우거나 추측하지 않는다. 글자가 없는 그림은 빈 문자열로 둔다.`

// 그림 속 글자를 그 그림 바로 앞에 넣어, 글 공지와 똑같이 추출하고 검증할 수 있게 한다.
// shortcut: 그림 읽기는 Gemini로만 한다. Claude로 추출해도 GEMINI_API_KEY가 없으면 그림은 건너뛴다.
export async function readImages(body: string): Promise<string> {
  let out = body
  for (const url of imagesOf(body).slice(0, 15)) {
    const image = await fetchImage(url)
    if (!image) continue
    await sleep(6000) // 무료 등급의 분당 한도
    const { text } = await askGemini(READ, [{ inlineData: image }], z.object({ text: z.string() }))
    if (text.trim()) out = out.replace(`[그림:${url}]`, (m) => `${text.trim()}\n${m}`)
  }
  return out
}
