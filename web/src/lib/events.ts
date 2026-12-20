import { cacheLife, cacheTag } from 'next/cache'
import { createClient } from '@supabase/supabase-js'
import { addDays, kstMidnight } from './date'
import { sampleData } from './sample'
import type { Game, GameEvent } from './types'

// from ~ to(KST, 양 끝 포함)와 기간이 겹치는 published 일정과 게임 목록.
// 수집기가 새 일정을 올리면 revalidateTag('events')로 캐시를 지운다.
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
