// 실행: npm test  (Node 내장 테스트, TypeScript는 Node가 바로 실행)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { kstDate, mondayOf, dayDiff, addDays, mdhm, remaining, todayKst } from './date.ts'

test('UTC 15:00 이후는 KST로 다음 날', () => {
  assert.equal(kstDate('2026-12-02T14:59:00Z'), '2026-12-02')
  assert.equal(kstDate('2026-12-02T15:00:00Z'), '2026-12-03')
  assert.equal(todayKst(Date.parse('2026-11-28T16:00:00Z')), '2026-11-29')
})

test('월요일 찾기', () => {
  assert.equal(mondayOf('2026-11-28'), '2026-11-23') // 토요일
  assert.equal(mondayOf('2026-11-23'), '2026-11-23') // 월요일
  assert.equal(mondayOf('2026-11-29'), '2026-11-23') // 일요일
})

test('날짜 차이와 더하기', () => {
  assert.equal(dayDiff('2026-11-23', '2026-12-28'), 35)
  assert.equal(addDays('2026-12-30', 3), '2027-01-02')
})

test('KST 표기', () => {
  assert.equal(mdhm('2026-12-03T02:00:00Z'), '12.03 11:00')
  assert.equal(mdhm('2026-12-02T15:00:00Z'), '12.03')
})

test('남은 시간', () => {
  const now = Date.parse('2026-12-01T00:00:00Z')
  assert.deepEqual(remaining('2026-12-01T05:00:00Z', now), { text: '5시간 남음', urgent: true })
  assert.deepEqual(remaining('2026-12-04T01:00:00Z', now), { text: '3일 남음', urgent: false })
  assert.equal(remaining('2026-11-30T00:00:00Z', now).text, '종료')
})
