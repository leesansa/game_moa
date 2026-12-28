import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byDeadline, pickCodes, redeemUrl, rewardText } from './codes.ts'

test('보상 표기를 읽기 쉽게 바꾸고, 아는 재화만 한국어로 옮긴다', () => {
  assert.equal(rewardText("Primogem*60;Mora*10,000;Hero's Wit*3"), "원석 ×60 · 모라 ×10,000 · Hero's Wit ×3")
  assert.equal(rewardText('Polychrome*60;Denny*6666'), '폴리크롬 ×60 · 데니 ×6,666')
  assert.equal(rewardText('Rimecurrant Ice Cream;Mint Jelly'), 'Rimecurrant Ice Cream · Mint Jelly')
  assert.equal(rewardText('"Energy-Replenishing Meal"*1'), 'Energy-Replenishing Meal ×1')
})

test('문장으로 적힌 보상은 그대로 두고, 비어 있으면 빈 글을 돌려준다', () => {
  assert.equal(rewardText('60 stellar jade and one fuel'), '60 stellar jade and one fuel')
  assert.equal(rewardText(''), '')
})

test('공식 교환 페이지 주소에 코드를 넣고, 모르는 게임은 null이다', () => {
  assert.equal(redeemUrl('zzz', 'ZZZ34SUN'), 'https://zenless.hoyoverse.com/redemption?code=ZZZ34SUN')
  assert.equal(redeemUrl('nikke', 'A'), null)
})

test('옆 칸에는 마감이 가까운 코드를 먼저, 나머지는 게임마다 돌아가며 고르고, 만료된 코드는 뺀다', () => {
  const now = Date.parse('2026-12-28T00:00:00Z')
  const c = (id: number, game_id: number, expires_at: string | null = null) => ({ id, game_id, expires_at })
  const codes = [c(1, 1), c(2, 1), c(3, 1), c(4, 2, '2026-12-27T00:00:00Z'), c(5, 2, '2026-12-29T00:00:00Z'), c(6, 3)]
  assert.deepEqual(pickCodes(codes, [1, 2, 3], now, 4).map((x) => x.id), [5, 1, 6, 2])
  assert.deepEqual(pickCodes(codes, [2], now, 4).map((x) => x.id), [5])
})

test('마감 임박순은 만료일이 빠른 순서이고, 만료일을 모르는 코드는 원래 순서대로 뒤에 둔다', () => {
  const c = (id: number, expires_at: string | null) => ({ id, game_id: 1, expires_at })
  const codes = [c(1, null), c(2, '2027-01-05T00:00:00Z'), c(3, null), c(4, '2026-12-31T23:59:00+09:00')]
  assert.deepEqual(byDeadline(codes).map((x) => x.id), [4, 2, 1, 3])
})
