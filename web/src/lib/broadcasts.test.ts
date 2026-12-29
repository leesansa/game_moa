import assert from 'node:assert/strict'
import { test } from 'node:test'
import { splitBroadcasts } from './broadcasts.ts'

test('방송은 다음 시각이 가까운 순서로, 지난 방송은 최근에 끝난 순서로 나눈다', () => {
  const e = (id: number, start_at: string, end_at: string) => ({ id, start_at, end_at })
  const events = [
    e(1, '2026-12-14T03:00:00Z', '2027-01-04T04:00:00Z'), // 오래 이어지는 드롭스
    e(2, '2026-12-30T11:30:00Z', '2026-12-30T14:59:59Z'), // 내일
    e(3, '2026-12-29T10:00:00Z', '2026-12-29T12:00:00Z'), // 지금 방송 중
    e(4, '2026-12-01T10:00:00Z', '2026-12-01T12:00:00Z'),
    e(5, '2026-12-20T10:00:00Z', '2026-12-29T11:00:00Z'), // 방금 끝남
  ]
  const { open, ended } = splitBroadcasts(events, Date.parse('2026-12-29T11:00:00Z'))
  assert.deepEqual(open.map((x) => x.id), [3, 2, 1])
  assert.deepEqual(ended.map((x) => x.id), [5, 4])
})
