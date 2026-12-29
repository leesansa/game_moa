import type { Extracted } from './types.ts'

const DAY = 864e5

// 공식 방송을 모으는 게임. 다른 게임의 공지에서 나온 방송은 저장하지 않는다.
// 바꾸면 web/src/lib/broadcasts.ts의 같은 목록도 고친다.
const BROADCAST_GAMES = ['genshin', 'hsr', 'zzz', 'endfield', 'wuwa', 'nikke', 'arknights']
export const wanted = (type: Extracted['type'], slug?: string) => type !== 'broadcast' || !slug || BROADCAST_GAMES.includes(slug)

// 기획서 6장 7단계: 모두 통과하면 자동 게시(published), 하나라도 어기면 draft로 숨김
export function check(e: Extracted, publishedAt: string): { publish: boolean; reason?: string } {
  const s = Date.parse(e.start_at)
  const end = Date.parse(e.end_at)
  const pub = Date.parse(publishedAt)
  if (Number.isNaN(s) || Number.isNaN(end)) return { publish: false, reason: '날짜 형식 오류' }
  if (end < s) return { publish: false, reason: '종료가 시작보다 빠름' }
  if (end - s > 90 * DAY) return { publish: false, reason: '기간 90일 초과' }
  if (s < pub - 30 * DAY || end > pub + 120 * DAY) return { publish: false, reason: '게시일과 동떨어진 날짜' }
  if (e.start_after_update) return { publish: false, reason: '시작 시각 미확정(업데이트 후)' }
  if (e.confidence < 0.8) return { publish: false, reason: `신뢰도 ${e.confidence}` }
  return { publish: true }
}

// "업데이트 후 ~" 일정의 시작을 같은 날 끝나는 점검 종료 시각으로 채운다.
// 업데이트 날짜가 공지에 없으면(추출이 게시일을 넣음) 게시 전날~7일 뒤에 끝나는 점검을 쓴다.
export function resolveAfterUpdate(items: Extracted[], maintenances: { end_at: string }[], publishedAt: string): Extracted[] {
  const pub = Date.parse(publishedAt)
  const near = maintenances.find((x) => Date.parse(x.end_at) > pub - DAY && Date.parse(x.end_at) < pub + 7 * DAY)
  return items.map((e) => {
    if (!e.start_after_update) return e
    const day = e.start_at.slice(0, 10)
    const m = maintenances.find((x) => kstDay(x.end_at) === day)
      ?? (Math.abs(Date.parse(e.start_at) - pub) < 1.5 * DAY ? near : undefined)
    if (m) return { ...e, start_at: new Date(m.end_at).toISOString(), start_after_update: false }
    // 점검 시각은 몰라도 날짜가 공지에 있으면 그날 0시(KST)로 둔다. 사이트는 0시를 날짜만 표시한다.
    return e.update_day_known ? { ...e, start_at: `${day}T00:00:00+09:00`, start_after_update: false } : e
  })
}

const kstDay = (iso: string) => new Date(Date.parse(iso) + 9 * 36e5).toISOString().slice(0, 10)
