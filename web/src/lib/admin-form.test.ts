import { test } from 'node:test'
import assert from 'node:assert/strict'
import { kstInput, parseEvent, parseGame } from './admin-form.ts'

const ev = { game_id: '3', type: 'banner', title: ' 픽업 ', start_at: '2026-12-20T11:00', end_at: '2026-12-21T03:59', source_url: '' }
const err = (r: { ok: boolean; error?: string }) => r.error ?? ''

test('일정 입력은 한국 시간으로 저장하고 다시 같은 값으로 보인다', () => {
  const r = parseEvent(ev)
  assert.ok(r.ok)
  assert.deepEqual([r.value.title, r.value.start_at, r.value.source_url], ['픽업', '2026-12-20T11:00:00+09:00', null])
  assert.equal(kstInput('2026-12-20T02:00:00+00:00'), '2026-12-20T11:00')
})

test('잘못된 일정 입력을 거른다', () => {
  assert.match(err(parseEvent({ ...ev, end_at: '2026-12-19T00:00' })), /빠릅니다/)
  assert.match(err(parseEvent({ ...ev, type: 'toString' })), /종류/)
  assert.match(err(parseEvent({ ...ev, source_url: 'javascript:alert(1)' })), /원문/)
  assert.match(err(parseEvent({ ...ev, start_at: '2026-13-40T00:00' })), /시각/)
  assert.match(err(parseEvent({ ...ev, start_at: '2026-02-31T00:00' })), /시각/)
  assert.match(err(parseEvent({ ...ev, title: ' ' })), /제목/)
  assert.equal(parseEvent({ ...ev, image_url: 'https://i.ytimg.com/vi/x/hqdefault.jpg' }).ok, true)
  for (const image_url of ['http://i.ytimg.com/a.jpg', 'https://i.ytimg.com.evil.com/a.jpg', 'x']) assert.match(err(parseEvent({ ...ev, image_url })), /그림/)
})

test('게임 입력을 검사한다', () => {
  const g = { slug: 'new-game', name: '새 게임', publisher: '회사', color: '#12ab9F', sort: '', timezone: 'Asia/Seoul', is_active: 'on' }
  assert.equal(parseGame(g).ok, true)
  assert.match(err(parseGame({ ...g, color: 'red;}' })), /색/)
  assert.match(err(parseGame({ ...g, slug: 'New Game' })), /주소/)
  assert.match(err(parseGame({ ...g, timezone: 'x' })), /시간대/)
})
