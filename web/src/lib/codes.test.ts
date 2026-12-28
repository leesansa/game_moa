import { test } from 'node:test'
import assert from 'node:assert/strict'
import { redeemUrl, rewardText } from './codes.ts'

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
