import type { Extracted } from './types.ts'

const DAY = 864e5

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
    const m = maintenances.find((x) => x.end_at.slice(0, 10) === day || sameDay(x.end_at, e.start_at))
      ?? (Math.abs(Date.parse(e.start_at) - pub) < 1.5 * DAY ? near : undefined)
    return m ? { ...e, start_at: new Date(m.end_at).toISOString(), start_after_update: false } : e
  })
}

const sameDay = (a: string, b: string) =>
  new Date(a).toISOString().slice(0, 10) === new Date(b).toISOString().slice(0, 10)
