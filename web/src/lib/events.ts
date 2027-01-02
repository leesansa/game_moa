import { cacheLife, cacheTag } from 'next/cache'
import { createClient } from '@supabase/supabase-js'
import { PAST_DAYS } from './broadcasts'
import { addDays, addMonths, kstMidnight, monthOf, todayKst } from './date'
import { sampleCodes, sampleData } from './sample'
import type { Game, GameEvent, RedeemCode } from './types'

// 공개 화면은 모두 미리 그려 둔 화면(정적)으로 내보낸다. 방문할 때마다 서버가 그리면 Vercel 무료 CPU 한도(월 4시간)를 넘긴다.
// 그래서 아래 함수는 요청 정보를 받지 않고, 필터와 달 이동은 브라우저가 처리한다. at은 화면을 그린 시각이다.
// 수집기는 캐시를 지우지 않으므로, 새로 모은 일정은 cacheLife('hours')로 화면을 다시 그릴 때(최대 약 1시간 뒤) 보인다.
// 관리자 화면에서 저장하면 updateTag로 바로 반영된다.

// 달력에서 되돌아가 볼 수 있는 달 수
// shortcut: 일정을 화면에 모두 실어 보내므로 오래된 달은 뺀다. 더 옛날 달이 필요하면 달마다 정적 페이지를 따로 만든다.
const PAST_MONTHS = 2

// first(되돌아갈 수 있는 첫 달의 1일)부터 앞으로의 published 일정과 게임 목록
export async function getBoardData(): Promise<{ games: Game[]; events: GameEvent[]; first: string; at: number }> {
  'use cache'
  cacheLife('hours')
  cacheTag('events')

  const at = Date.now()
  const month = monthOf(todayKst(at))
  const first = addMonths(month, -PAST_MONTHS)
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  // shortcut: Supabase 키가 없으면 화면 확인용 예시 데이터를 쓴다. 배포 환경에는 키를 꼭 넣는다.
  if (!url || !key) return { ...sampleData(month), first, at }

  const sb = createClient(url, key, { auth: { persistSession: false } })
  const [games, events] = await Promise.all([
    sb.from('games').select('id, slug, name, color, icon_url').order('sort'),
    sb
      .from('events')
      .select('id, game_id, type, title, start_at, end_at, source_url, image_url')
      .gte('end_at', kstMidnight(first))
      .order('start_at'),
  ])
  if (games.error) throw new Error(`games 조회 실패: ${games.error.message}`)
  if (events.error) throw new Error(`events 조회 실패: ${events.error.message}`)
  return { games: games.data, events: events.data, first, at }
}

// 앞으로 할 방송과 최근에 끝난 방송, 게임 목록
export async function getBroadcasts(): Promise<{ games: Game[]; events: GameEvent[]; at: number }> {
  'use cache'
  cacheLife('hours')
  cacheTag('events')

  const at = Date.now()
  const today = todayKst(at)
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    const { games, events } = sampleData(today)
    return { games, events: events.filter((e) => e.type === 'broadcast'), at }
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
  return { games: games.data, events: events.data, at }
}

// 지금 쓸 수 있는 리딤코드(게시했고 만료되지 않은 것만 RLS가 보여 준다)와 게임 목록. 새로 확인한 코드부터.
// 관리자 화면에서 저장하면 updateTag('codes')로 바로 반영된다.
export async function getCodes(): Promise<{ games: Game[]; codes: RedeemCode[]; at: number }> {
  'use cache'
  cacheLife('hours')
  cacheTag('codes')

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return { ...sampleCodes(), at: Date.now() }

  const sb = createClient(url, key, { auth: { persistSession: false } })
  const [games, codes] = await Promise.all([
    sb.from('games').select('id, slug, name, color, icon_url').order('sort'),
    sb.from('redeem_codes').select('id, game_id, code, rewards, source_url, expires_at, first_seen_at, last_seen_at').order('first_seen_at', { ascending: false }).order('id'),
  ])
  if (games.error) throw new Error(`games 조회 실패: ${games.error.message}`)
  if (codes.error) throw new Error(`redeem_codes 조회 실패: ${codes.error.message}`)
  return { games: games.data, codes: codes.data, at: Date.now() }
}
