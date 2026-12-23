import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
import { saveEvent } from './db.ts'

test('읽은 뒤 관리자가 고친 일정은 덮어쓰지 않고 기록만 함', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  const row = { id: 7, version: 3, status: 'published', collected_title: null, image_url: null, type: 'banner', title: '픽업', raw_post_id: 1, start_at: '2026-12-23T00:00:00Z', end_at: '2026-12-30T00:00:00Z' }
  const run = async (current: number) => {
    const writes: { url: URL; body: { version: number } }[] = []
    const fetch = async (input: unknown, init?: RequestInit) => {
      const url = new URL(String(input))
      if ((init?.method ?? 'GET') === 'GET') return Response.json([row])
      writes.push({ url, body: JSON.parse(String(init!.body)) })
      return Response.json(url.searchParams.get('version') === `eq.${current}` ? [{ id: 7 }] : [])
    }
    const db = createClient('http://db.test', 'key', { global: { fetch: fetch as typeof globalThis.fetch } })
    const at = { start_at: '2026-12-23T00:00:00Z', end_at: '2026-12-30T00:00:00Z' }
    await saveEvent(db, { type: 'banner', title: '픽업', ...at, confidence: 1, start_after_update: false, game_id: 1, raw_post_id: 1, source_url: 'https://a.test', status: 'published' })
    return writes
  }
  const [write, ...rest] = await run(3)
  assert.equal(rest.length, 0)
  assert.equal(write.url.searchParams.get('id'), 'eq.7')
  assert.equal(write.body.version, 4)
  assert.equal(warn.mock.callCount(), 0)
  assert.equal((await run(4)).length, 1) // 다시 시도하지 않는다
  assert.equal(warn.mock.callCount(), 1)
})

test('저장된 일정과 같은 일정인지 한 번의 조회로 판단함', async () => {
  const at = { start_at: '2026-12-23T03:00:00+00:00', end_at: '2026-12-30T00:00:00+00:00' }
  const stored = { id: 7, version: 1, status: 'published', collected_title: null, image_url: null, type: 'banner', title: '붉은 장미 픽업', raw_post_id: 1, ...at }
  const run = async (old: object, e: object = {}) => {
    const calls: string[] = []
    const fetch = async (_: unknown, init?: RequestInit) => {
      calls.push(init?.method ?? 'GET')
      return Response.json(calls.length === 1 ? [{ ...stored, ...old }] : [{ id: 7 }])
    }
    const db = createClient('http://db.test', 'key', { global: { fetch: fetch as typeof globalThis.fetch } })
    await saveEvent(db, { type: 'banner', title: '붉은 장미 픽업', start_at: '2026-12-23T12:00:00+09:00', end_at: '2026-12-30T09:00:00+09:00', confidence: 1, start_after_update: false, game_id: 1, raw_post_id: 1, source_url: 'https://a.test', status: 'published', ...e })
    return calls.join(' ')
  }
  const later = { end_at: '2026-12-31T00:00:00+00:00' }
  assert.equal(await run({}), 'GET PATCH') // 제목이 같음
  assert.equal(await run({ ...later, type: 'event' }), 'GET POST') // 종류와 기간이 다름
  assert.equal(await run({ type: 'broadcast', title: 'Ver.1.0 공식 Twitch 드롭스' }, { type: 'event', title: 'Twitch 드롭스' }), 'GET PATCH') // 같은 공지·기간인데 종류만 달리 뽑힘
  assert.equal(await run({ type: 'broadcast', title: 'Ver.1.0 공식 Twitch 드롭스', raw_post_id: 2 }, { type: 'event', title: 'Twitch 드롭스' }), 'GET POST') // 다른 공지면 종류까지 같아야 함
  assert.equal(await run({ type: 'maintenance', title: '1.1 버전 업데이트 점검' }, { type: 'update', title: '1.1 버전 업데이트' }), 'GET POST') // 점검과 업데이트는 따로
  assert.equal(await run({ title: '푸른 장미 픽업' }), 'GET POST') // 기간이 같아도 다른 픽업
  assert.equal(await run({ ...later, title: '붉은 장미 한정 픽업' }), 'GET PATCH') // 같은 공지, 비슷한 제목, 겹치는 기간
  assert.equal(await run({ title: '붉은 장미 한정 픽업', start_at: '2026-11-01T00:00:00+00:00', end_at: '2026-11-08T00:00:00+00:00' }), 'GET POST') // 같은 공지라도 지난 회차
  assert.equal(await run({ raw_post_id: 2, title: '붉은 장미 한정 픽업' }), 'GET PATCH') // 다른 공지, 같은 종료
  assert.equal(await run({ raw_post_id: null, title: '붉은 장미 한정 픽업' }), 'GET PATCH') // 직접 넣은 일정, 같은 종료
  assert.equal(await run({ ...later, raw_post_id: 2, title: '붉은 장미 한정 픽업' }), 'GET POST') // 다른 공지, 다른 종료
  assert.equal(await run({ type: 'maintenance', title: '정기 점검' }, { type: 'maintenance', title: '서버 점검' }), 'GET PATCH') // 점검은 시작 시각으로 찾음
  assert.equal(await run({ status: 'rejected' }), 'GET') // 관리자가 숨김
  assert.equal(await run({ type: 'event', title: '새 이름', collected_title: '붉은 장미 픽업' }), 'GET') // 관리자가 제목과 종류를 고침
  assert.equal(await run({}, { status: 'draft' }), 'GET') // 게시한 일정을 숨기지 않음
})
