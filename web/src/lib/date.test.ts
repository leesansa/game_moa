// 실행: npm test  (Node 내장 테스트, TypeScript는 Node가 바로 실행)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { kstDate, dayDiff, addDays, addMonths, isYmd, monthOf, weekday, mdhm, remaining, todayKst } from './date.ts'

test('UTC 15:00 이후는 KST로 다음 날', () => {
  assert.equal(kstDate('2026-12-02T14:59:00Z'), '2026-12-02')
  assert.equal(kstDate('2026-12-02T15:00:00Z'), '2026-12-03')
  assert.equal(todayKst(Date.parse('2026-11-28T16:00:00Z')), '2026-11-29')
})

test('달 넘기기와 요일', () => {
  assert.equal(monthOf('2026-12-20'), '2026-12-01')
  assert.equal(addMonths('2026-12-01', 1), '2027-01-01')
  assert.equal(addMonths('2026-01-01', -1), '2025-12-01')
  assert.equal(dayDiff('2028-02-01', addMonths('2028-02-01', 1)), 29)
  assert.equal(isYmd('2026-12-01'), true)
  assert.equal(isYmd('0099-12-01'), false)
  assert.equal(weekday('2026-11-23'), 0) // 월요일
  assert.equal(weekday('2026-11-29'), 6) // 일요일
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
  assert.equal(remaining('2026-12-01T05:00:00Z', now), '5시간 남음')
  assert.equal(remaining('2026-12-02T00:00:00Z', now), '24시간 남음')
  assert.equal(remaining('2026-12-04T01:00:00Z', now), '3일 남음')
  assert.equal(remaining('2026-11-30T00:00:00Z', now), '종료')
})
