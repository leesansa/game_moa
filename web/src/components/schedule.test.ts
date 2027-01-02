import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Game, GameEvent } from '../lib/types.ts'
import { eventState, groupEvents, calendarPreview, placement, sortGames, inMonth } from './schedule.ts'

const now = Date.parse('2026-12-20T03:00:00Z')
const event = (id: number, start: number, end: number): GameEvent => ({
  id, game_id: 1, type: 'event', title: `일정 ${id}`,
  start_at: new Date(now + start * 36e5).toISOString(),
  end_at: new Date(now + end * 36e5).toISOString(), source_url: null, image_url: null,
})

test('종료 시각과 24시간 경계에서 정확히 분류한다', () => {
  assert.equal(eventState(event(1, -2, 24), now).urgent, true)
  assert.equal(eventState(event(1, -2, 24.01), now).urgent, false)
  assert.equal(eventState(event(1, -2, 0), now).kind, 'ended')
  assert.equal(eventState(event(1, 1, 2), now).urgent, false)
})

test('진행 중은 종료순, 예정은 시작순, 지난 일정은 최근 종료순이다', () => {
  const result = groupEvents([
    event(1, -1, 20), event(2, -2, 5), event(3, 8, 10),
    event(4, 2, 3), event(5, -10, -5), event(6, -2, -1),
  ], now)
  assert.deepEqual(result.ongoing.map(e => e.id), [2, 1])
  assert.deepEqual(result.upcoming.map(e => e.id), [4, 3])
  assert.deepEqual(result.ended.map(e => e.id), [6, 5])
})

test('20개 이상 일정에서도 마감 임박은 모두 펼치고 모든 일정을 보존한다', () => {
  const events = Array.from({ length: 25 }, (_, i) => event(i, -1, i + 1))
  const { visible, hidden } = calendarPreview(events, now)
  assert.equal(visible.length, 24)
  assert.equal(hidden.length, 1)
  assert.deepEqual(new Set([...visible, ...hidden].map(e => e.id)), new Set(events.map(e => e.id)))
  assert.deepEqual(calendarPreview([event(1, 1, 30)], now).hidden, [])
  const busy = [...Array.from({ length: 8 }, (_, i) => event(i, -1, 50 + i)), { ...event(9, 60, 64), type: 'maintenance' as const }]
  assert.equal(calendarPreview(busy, now).visible[0].id, 9) // 예정된 점검은 접지 않는다
})

test('기간 밖 일정은 제외하고 양 끝은 자르며 한국 시간 하루 일정을 구별한다', () => {
  const e = { ...event(1, 0, 1), start_at: '2026-12-19T16:00:00Z', end_at: '2026-12-20T05:00:00Z' }
  assert.deepEqual(placement(e, '2026-12-20', 35), { start: 0, end: 0, continuesBefore: false, continuesAfter: false })
  assert.equal(placement(e, '2026-12-21', 35), null)
  const span = { ...e, start_at: '2026-12-01T00:00:00Z', end_at: '2027-02-01T00:00:00Z' }
  assert.deepEqual(placement(span, '2026-12-20', 35), { start: 0, end: 34, continuesBefore: true, continuesAfter: true })
})

test('게임은 마감이 가까운 순서가 기본이고 이름순으로도 정렬한다', () => {
  const games = ['하', '나', '가', '다'].map((name, i): Game => ({ id: i + 1, slug: name, name, color: '#000', icon_url: null }))
  const of = (game_id: number, start: number, end: number) => ({ ...event(game_id, start, end), game_id })
  // 1: 진행 중 30시간, 2: 예정만, 3: 진행 중 5시간, 4: 지난 일정만
  const events = [of(1, -1, 30), of(2, 1, 2), of(3, -1, 90), of(3, -1, 5), of(4, -9, -1)]
  assert.deepEqual(sortGames(games, events, now, false).map(g => g.id), [3, 1, 2, 4])
  assert.deepEqual(sortGames(games, events, now, true).map(g => g.name), ['가', '나', '다', '하'])
})

test('그 달과 하루라도 겹치는 일정만 고른다 (한국 시간 기준)', () => {
  const at = (id: number, start_at: string, end_at: string) => ({ id, start_at, end_at }) as GameEvent
  const events = [
    at(1, '2026-12-01T00:00:00+09:00', '2026-12-31T23:59:59+09:00'),
    at(2, '2026-12-20T00:00:00+09:00', '2027-01-01T04:59:00+09:00'),
    at(3, '2027-01-31T23:00:00+09:00', '2027-02-10T00:00:00+09:00'),
    at(4, '2027-02-01T00:00:00+09:00', '2027-02-10T00:00:00+09:00'),
    at(5, '2026-12-01T00:00:00+09:00', '2027-03-01T00:00:00+09:00'),
  ]
  assert.deepEqual(inMonth(events, '2027-01-01').map(e => e.id), [2, 3, 5])
})
