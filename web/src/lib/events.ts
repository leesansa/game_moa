import { cacheLife, cacheTag } from 'next/cache'
import { createClient } from '@supabase/supabase-js'
import { PAST_DAYS } from './broadcasts'
import { addDays, kstMidnight } from './date'
import { sampleCodes, sampleData } from './sample'
import type { Game, GameEvent, RedeemCode } from './types'

// from ~ to(KST, 양 끝 포함)와 기간이 겹치는 published 일정과 게임 목록.
// 수집기는 캐시를 지우지 않으므로, 새로 모은 일정은 cacheLife('hours')로 캐시가 갱신될 때(최대 약 1시간 뒤) 보인다.
// 관리자 화면에서 저장하면 updateTag('events')로 바로 반영된다.
export async function getBoardData(from: string, to: string): Promise<{ games: Game[]; events: GameEvent[] }> {
  'use cache'
  cacheLife('hours')
  cacheTag('events')

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  // shortcut: Supabase 키가 없으면 화면 확인용 예시 데이터를 쓴다. 배포 환경에는 키를 꼭 넣는다.
  if (!url || !key) return sampleData(from)

  const sb = createClient(url, key, { auth: { persistSession: false } })
  const [games, events] = await Promise.all([
    sb.from('games').select('id, slug, name, color, icon_url').order('sort'),
    sb
      .from('events')
      .select('id, game_id, type, title, start_at, end_at, source_url, image_url')
      .lt('start_at', kstMidnight(addDays(to, 1)))
      .gte('end_at', kstMidnight(from))
      .order('start_at'),
  ])
  if (games.error) throw new Error(`games 조회 실패: ${games.error.message}`)
  if (events.error) throw new Error(`events 조회 실패: ${events.error.message}`)
  return { games: games.data, events: events.data }
}

// 앞으로 할 방송과 최근에 끝난 방송, 게임 목록. today(KST)는 캐시 열쇠라 날짜가 바뀌면 새로 읽는다.
export async function getBroadcasts(today: string): Promise<{ games: Game[]; events: GameEvent[] }> {
  'use cache'
  cacheLife('hours')
  cacheTag('events')

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    const { games, events } = sampleData(today)
    return { games, events: events.filter((e) => e.type === 'broadcast') }
  }

  const sb = createClient(url, key, { auth: { persistSession: false } })
  const [games, events] = await Promise.all([
    sb.from('games').select('id, slug, name, color, icon_url').order('sort'),
    sb
      .from('events')
      .select('id, game_id, type, title, start_at, end_at, source_url, image_url')
      .eq('type', 'broadcast')
      .gte('end_at', kstMidnight(addDays(today, -PAST_DAYS)))
      .order('start_at'),
  ])
  if (games.error) throw new Error(`games 조회 실패: ${games.error.message}`)
  if (events.error) throw new Error(`방송 조회 실패: ${events.error.message}`)
  return { games: games.data, events: events.data }
}

// 지금 쓸 수 있는 리딤코드(게시했고 만료되지 않은 것만 RLS가 보여 준다)와 게임 목록. 새로 확인한 코드부터.
// 관리자 화면에서 저장하면 updateTag('codes')로 바로 반영된다.
export async function getCodes(): Promise<{ games: Game[]; codes: RedeemCode[] }> {
  'use cache'
  cacheLife('hours')
  cacheTag('codes')

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return sampleCodes()

  const sb = createClient(url, key, { auth: { persistSession: false } })
  const [games, codes] = await Promise.all([
    sb.from('games').select('id, slug, name, color, icon_url').order('sort'),
    sb.from('redeem_codes').select('id, game_id, code, rewards, source_url, expires_at, first_seen_at, last_seen_at').order('first_seen_at', { ascending: false }).order('id'),
  ])
  if (games.error) throw new Error(`games 조회 실패: ${games.error.message}`)
  if (codes.error) throw new Error(`redeem_codes 조회 실패: ${codes.error.message}`)
  return { games: games.data, codes: codes.data }
}
