import { dayDiff, kstDate, remaining, untilStart } from '../lib/date.ts'
import type { Game, GameEvent } from '../lib/types.ts'

export function eventState(event: GameEvent, now: number) {
  const end = Date.parse(event.end_at)
  if (end <= now) return { kind: 'ended', label: '종료', urgent: false } as const
  if (Date.parse(event.start_at) > now) return { kind: 'upcoming', label: untilStart(event.start_at, now), urgent: false } as const
  const urgent = end - now <= 864e5
  const label = urgent ? `${Math.ceil((end - now) / 36e5)}시간 남음` : remaining(event.end_at, now).text
  return { kind: 'ongoing', label, urgent } as const
}

export function groupEvents(events: GameEvent[], now: number) {
  return {
    ongoing: events.filter(e => eventState(e, now).kind === 'ongoing').sort((a, b) => Date.parse(a.end_at) - Date.parse(b.end_at)),
    upcoming: events.filter(e => eventState(e, now).kind === 'upcoming').sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at)),
    ended: events.filter(e => eventState(e, now).kind === 'ended').sort((a, b) => Date.parse(b.end_at) - Date.parse(a.end_at)),
  }
}

// 마감순: 진행 중인 일정이 가장 먼저 끝나는 게임부터, 진행 중인 일정이 없으면 예정이 빠른 게임부터
export function sortGames(games: Game[], events: GameEvent[], now: number, byName: boolean) {
  if (byName) return games.toSorted((a, b) => a.name.localeCompare(b.name, 'ko'))
  const keys = new Map(games.map(game => {
    const { ongoing, upcoming } = groupEvents(events.filter(e => e.game_id === game.id), now)
    return [game.id, [ongoing[0]?.end_at, upcoming[0]?.start_at].map(at => at ? Date.parse(at) : Number.MAX_VALUE)]
  }))
  return games.toSorted((a, b) => {
    const [x, y] = [keys.get(a.id)!, keys.get(b.id)!]
    return x[0] - y[0] || x[1] - y[1]
  })
}

export function calendarPreview(events: GameEvent[], now: number) {
  const { ongoing, upcoming, ended } = groupEvents(events, now)
  // 곧 끝나는 일정과 예정된 업데이트·점검은 접지 않는다
  const first = [...ongoing.filter(e => eventState(e, now).urgent), ...upcoming.filter(e => e.type === 'update' || e.type === 'maintenance')]
  const sorted = [...first, ...[...ongoing, ...upcoming, ...ended].filter(e => !first.includes(e))]
  const count = Math.max(3, first.length)
  return { visible: sorted.slice(0, count), hidden: sorted.slice(count) }
}

export function placement(event: GameEvent, from: string, days: number) {
  const first = kstDate(event.start_at)
  const last = kstDate(event.end_at)
  const start = dayDiff(from, first)
  const end = dayDiff(from, last)
  if (end < 0 || start >= days) return null
  return { start: Math.max(0, start), end: Math.min(days - 1, end), point: first === last,
    continuesBefore: start < 0, continuesAfter: end >= days }
}
