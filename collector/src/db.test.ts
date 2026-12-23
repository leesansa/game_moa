import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
import { saveEvent } from './db.ts'

test('읽은 뒤 관리자가 고친 일정은 덮어쓰지 않고 기록만 함', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  const row = { id: 7, version: 3, status: 'published', collected_title: null, image_url: null, title: '픽업' }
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
