import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { EventType, Extracted, Post, Source } from './types.ts'

// 쓰기는 service_role 키로만 한다 (RLS를 우회하는 키라 GitHub Secrets에만 둔다).
export function connect(): SupabaseClient {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY가 필요합니다 (DB 없이 확인하려면 --dry-run)')
  return createClient(url, key, { auth: { persistSession: false } })
}

const must = <T>(r: { data: T; error: { message: string } | null }, what: string): T => {
  if (r.error) throw new Error(`${what}: ${r.error.message}`)
  return r.data
}

// 켜져 있는 게임의 소스 전부. 주기는 cron이 정한다 (마지막 성공 시각으로 거르면 cron이 어제보다 일찍 돈 날을 건너뛴다)
export async function activeSources(db: SupabaseClient): Promise<Source[]> {
  const rows = must(
    await db
      .from('sources')
      .select('id, game_id, kind, url, parser_key, fail_count, games!inner(name, slug, timezone, is_active)')
      .eq('games.is_active', true)
      .order('id'), // 점검 공지 소스를 먼저 등록해 두면 뒤 소스의 "점검 후 ~" 시작을 채울 수 있다
    'sources 조회',
  ) as unknown as (Source & { games: { name: string; slug: string; timezone: string } })[]
  return rows.map((s) => ({ ...s, game_name: s.games.name, slug: s.games.slug, timezone: s.games.timezone }))
}

export async function startRun(db: SupabaseClient, sourceId: number) {
  return must(await db.from('crawl_runs').insert({ source_id: sourceId }).select('id').single(), 'crawl_runs 기록')!.id as number
}

export async function finishRun(db: SupabaseClient, runId: number, r: { ok: boolean; new_posts?: number; error?: string }) {
  must(await db.from('crawl_runs').update({ ...r, finished_at: new Date().toISOString() }).eq('id', runId), 'crawl_runs 갱신')
}

// 연속 실패 횟수를 돌려준다. 수집은 하루 한 번 하나씩 돌므로 읽어 온 fail_count에 더해도 된다.
export async function markSource(db: SupabaseClient, s: Source, ok: boolean): Promise<number> {
  const fails = ok ? 0 : s.fail_count + 1
  const row = ok ? { last_success_at: new Date().toISOString(), fail_count: 0 } : { fail_count: fails }
  must(await db.from('sources').update(row).eq('id', s.id), 'sources 갱신')
  return fails
}

// 새 글이거나 수정된 글을 저장하고 id를 돌려준다 (수정 여부는 seenPosts의 해시로 먼저 확인)
export async function saveRawPost(db: SupabaseClient, sourceId: number, p: Post, body: string, hash: string, status: 'pending' | 'skipped') {
  const row = { source_id: sourceId, external_id: p.external_id, title: p.title, body, url: p.url, published_at: p.published_at, content_hash: hash, fetched_at: new Date().toISOString(), extract_status: status }
  return must(await db.from('raw_posts').upsert(row, { onConflict: 'source_id,external_id' }).select('id').single(), 'raw_posts 저장')!.id as number
}

export async function setExtractStatus(db: SupabaseClient, id: number, status: 'done' | 'failed') {
  must(await db.from('raw_posts').update({ extract_status: status }).eq('id', id), 'raw_posts 상태')
}

// 이 소스에서 이미 본 글의 해시 (글 번호 → 해시).
// 끝까지 처리한 글만 본 것으로 친다. 실패(failed)나 수집이 도중에 끊겨 남은 pending은 다시 처리한다.
export async function seenPosts(db: SupabaseClient, sourceId: number) {
  const rows = must(await db.from('raw_posts').select('external_id, content_hash').in('extract_status', ['done', 'skipped']).eq('source_id', sourceId), 'raw_posts 조회')!
  return new Map(rows.map((r) => [r.external_id as string, r.content_hash as string]))
}

// 이 공지에서 전에 뽑은 일정. 공지를 다시 읽을 때 LLM이 같은 제목을 쓰게 한다 (관리자가 고친 일정은 수집 당시 제목).
export async function knownEvents(db: SupabaseClient, rawPostId: number) {
  const rows = must(await db.from('events').select('type, title, collected_title').eq('raw_post_id', rawPostId).order('id'), 'events 조회')!
  return rows.map((r) => ({ type: r.type as EventType, title: (r.collected_title ?? r.title) as string }))
}

// 짧은 제목의 낱말이 모두 긴 제목에 들어 있는지 ("기원: 극야의 첫 여명"과 "극야의 첫 여명 캐릭터 기원"처럼 어순이 달라도 같다)
export const sameTitle = (a: string, b: string) => {
  const [x, y] = [a, b].map((t): string[] => t.match(/[\p{L}\p{N}]+/gu) ?? []).sort((p, q) => p.join('').length - q.join('').length)
  return x.join('').length >= 4 && x.every((w) => (/\d|^[IVX]+$/.test(w) ? y.includes(w) : y.join('').includes(w))) // 1차와 11차, I과 II는 다르다
}

// 이미 있는 일정이면 고치고 version을 올림, 없으면 새로 추가.
// 같은 일정 = 같은 게임·종류에서 제목(점검은 공지마다 제목이 달라 시작 시각)이 같고, 같은 공지에서 왔거나 기간이 겹치는 것.
// 기간을 보지 않으면 "2배 캠페인 1차"처럼 반복되는 일정이 지난 회차를 덮어쓴다.
export async function saveEvent(
  db: SupabaseClient,
  e: Extracted & { game_id: number; raw_post_id: number; source_url: string; status: 'published' | 'draft' },
) {
  const iso = (t: string) => new Date(t).toISOString()
  const at = (t: string) => Date.parse(t)
  // 같은 일정일 수 있는 것: 같은 공지에서 왔거나 기간이 겹치는 일정
  const near = must(
    await db.from('events').select('id, version, status, collected_title, image_url, title, type, raw_post_id, start_at, end_at').eq('game_id', e.game_id)
      .or(`raw_post_id.eq.${e.raw_post_id},and(start_at.lte.${iso(e.end_at)},end_at.gte.${iso(e.start_at)})`).order('id'),
    'events 조회',
  )!
  const typed = near.filter((o) => o.type === e.type)
  const old = typed.find((o) => (e.type === 'maintenance' ? at(o.start_at) === at(e.start_at) : o.title === e.title))
    // 미리보기와 본 공지처럼 다른 공지가 같은 일정을 "종말의 환영", "종말의 환영•항법과 어둠"으로 달리 적으면 하나로 본다 (종료 시각이 같을 때만)
    ?? typed.find((o) => o.raw_post_id !== e.raw_post_id && at(o.end_at) === at(e.end_at) && sameTitle(o.title, e.title))
    // 날마다 다시 읽는 일정표(실버 팰리스)는 LLM이 같은 일정을 "붉은 장미 픽업", "붉은 장미 한정 픽업"처럼 달리 적을 수 있다.
    // 같은 공지에서 기간이 겹치고 제목이 비슷하면 같은 일정으로 본다.
    ?? typed.find((o) => o.raw_post_id === e.raw_post_id && at(o.start_at) <= at(e.end_at) && at(o.end_at) >= at(e.start_at) && sameTitle(o.title, e.title))
    // LLM이 같은 일정의 종류를 달리 매길 때도 있다 (Twitch 드롭스: 방송 → 이벤트). 같은 공지에서 기간이 똑같고 제목이 비슷하면 같은 일정이다.
    // 점검은 업데이트와 제목·기간이 비슷할 수 있어 뺀다.
    ?? near.find((o) => o.raw_post_id === e.raw_post_id && o.type !== 'maintenance' && e.type !== 'maintenance'
      && at(o.start_at) === at(e.start_at) && at(o.end_at) === at(e.end_at) && sameTitle(o.title, e.title))
  // 관리자가 손댄 일정은 덮어쓰지 않는다. 제목·종류·시각을 바꿨을 수 있어 수집 당시 제목으로도 찾는다.
  const edited = !old && near.some((o) => o.collected_title === e.title)
  if (edited || old?.collected_title || old?.status === 'rejected') return
  // 확실하지 않은 추출(draft)이 이미 게시한 일정을 숨기지 않게 한다
  if (old?.status === 'published' && e.status === 'draft') return
  const row = {
    game_id: e.game_id,
    raw_post_id: e.raw_post_id,
    source_url: e.source_url,
    type: old?.type ?? e.type, // 종류가 바뀌어 온 일정은 처음 종류를 지킨다
    title: e.title,
    start_at: e.start_at,
    end_at: e.end_at,
    // 여러 일정을 묶은 공지의 대표 그림은, 이미 있는 그림을 덮지 않는다
    image_url: e.image_url ?? old?.image_url ?? e.cover_url ?? null,
    confidence: e.confidence,
    status: e.status,
    updated_at: new Date().toISOString(),
  }
  if (old) {
    // 읽은 뒤에 관리자가 고쳤으면 version이 달라져 아무것도 바꾸지 않는다. 다시 시도하면 관리자 수정을 덮으므로 기록만 한다.
    const updated = must(await db.from('events').update({ ...row, version: old.version + 1 }).eq('id', old.id).eq('version', old.version).select('id'), 'events 수정')!
    if (!updated.length) console.warn(`  갱신된 행 없음 (그사이 바뀌었거나 지워짐): 일정 ${old.id} ${e.title}`)
  } else must(await db.from('events').insert(row), 'events 추가')
}

export async function recentMaintenances(db: SupabaseClient, gameId: number) {
  return must(
    await db
      .from('events')
      .select('end_at')
      .eq('game_id', gameId)
      .eq('type', 'maintenance')
      .eq('status', 'published')
      .gte('end_at', new Date(Date.now() - 60 * 864e5).toISOString()),
    'events 조회',
  ) as { end_at: string }[]
}

// 기획서 5장 보관 기간: events 종료 90일, raw_posts 45일, crawl_runs 30일
export async function deleteOld(db: SupabaseClient, now = Date.now()) {
  const ago = (d: number) => new Date(now - d * 864e5).toISOString()
  const n = async (q: PromiseLike<{ count: number | null; error: { message: string } | null }>, what: string) => {
    const r = await q
    if (r.error) throw new Error(`${what}: ${r.error.message}`)
    return r.count ?? 0
  }
  return (
    (await n(db.from('events').delete({ count: 'exact' }).lt('end_at', ago(90)), 'events 삭제')) +
    (await n(db.from('raw_posts').delete({ count: 'exact' }).lt('fetched_at', ago(45)), 'raw_posts 삭제')) +
    (await n(db.from('crawl_runs').delete({ count: 'exact' }).lt('started_at', ago(30)), 'crawl_runs 삭제'))
  )
}
