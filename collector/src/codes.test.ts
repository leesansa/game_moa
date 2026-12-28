import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
import { parseCodes, saveCodes } from './codes.ts'

test('쓸 수 있는 코드만 뽑고, 모양이 이상하거나 중복된 코드는 버린다', () => {
  const row = (code: string, status = 'OK') => ({ id: 1, code, status, game: 'nap', rewards: ' Polychrome*60;Denny*6,666 ' })
  assert.deepEqual(parseCodes({ codes: [row('ZZZ34SUN'), row('zzz34sun'), row('OLD1', 'NOT_OK'), row('<b>x</b>'), row('A B C D')] }), [
    { code: 'ZZZ34SUN', rewards: 'Polychrome*60;Denny*6,666' },
  ])
  assert.deepEqual(parseCodes({ codes: [{ code: 'NOREWARD', status: 'OK', rewards: null }] }), [{ code: 'NOREWARD', rewards: '' }])
})

test('응답 모양이 바뀌었거나 코드가 하나도 없으면 실패로 본다 (기존 코드를 모두 끄지 않게)', () => {
  assert.throws(() => parseCodes({ detail: 'error' }))
  assert.throws(() => parseCodes({ codes: [] }))
})

test('새 코드 수를 세고, 이번에 안 보인 코드만 끈다', async () => {
  const calls: { method: string; url: URL; body: unknown }[] = []
  const fetch = async (input: unknown, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    calls.push({ method, url: new URL(String(input)), body: init?.body ? JSON.parse(String(init.body)) : null })
    return method === 'GET' ? Response.json([{ code: 'OLDCODE' }]) : new Response(null, { status: 204 })
  }
  const db = createClient('http://db.test', 'key', { global: { fetch: fetch as typeof globalThis.fetch } })
  const at = '2026-12-28T00:00:00.000Z'
  assert.equal(await saveCodes(db, 3, [{ code: 'OLDCODE', rewards: '' }, { code: 'NEWCODE', rewards: 'x' }], at), 1)

  const [, upsert, off] = calls
  assert.equal(upsert.url.searchParams.get('on_conflict'), 'game_id,code')
  // first_seen_at을 보내지 않아야 처음 확인한 날짜가 유지된다
  assert.deepEqual(upsert.body, [
    { game_id: 3, code: 'OLDCODE', rewards: '', is_active: true, last_seen_at: at },
    { game_id: 3, code: 'NEWCODE', rewards: 'x', is_active: true, last_seen_at: at },
  ])
  assert.equal(off.method, 'PATCH')
  assert.deepEqual(off.body, { is_active: false })
  assert.equal(off.url.searchParams.get('game_id'), 'eq.3')
  assert.equal(off.url.searchParams.get('last_seen_at'), `lt.${at}`)
})
