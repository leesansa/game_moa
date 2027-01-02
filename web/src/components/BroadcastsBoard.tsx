'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { BROADCAST_GAMES, PAST_DAYS, splitBroadcasts } from '@/lib/broadcasts'
import type { Game, GameEvent } from '@/lib/types'
import { BroadcastRow } from './BroadcastPanel'
import { GameFilters } from './GameFilters'
import { EmptyState } from './ScheduleUI'

type Data = { games: Game[]; events: GameEvent[] }

// 주소의 필터는 브라우저만 안다. 미리 그려 둔 화면에는 필터 없는 BroadcastsView가 들어 있고, 열린 뒤 이것으로 바뀐다.
export function Broadcasts(data: Data) {
  const asking = useSearchParams().get('games') ?? ''
  const [now] = useState(() => Date.now())
  return <BroadcastsView {...data} now={now} asking={asking} />
}

export function BroadcastsView({ games, events, now, asking }: Data & { now: number; asking: string }) {
  const ready = games.filter((game) => events.some((e) => e.game_id === game.id))
  // 주소의 게임 중 방송이 있는 것만 쓴다. 하나도 없으면 모두 보여 준다
  const asked = asking.split(',')
  const picked = ready.filter((game) => asked.includes(game.slug)).map((game) => game.slug)
  const gameOf = new Map((picked.length ? ready.filter((game) => picked.includes(game.slug)) : ready).map((game) => [game.id, game]))
  const { open, ended } = splitBroadcasts(events.filter((e) => gameOf.has(e.game_id)), now)
  return (
    <>
      <GameFilters games={ready} pending={games.filter((game) => BROADCAST_GAMES.includes(game.slug) && !ready.includes(game))} picked={picked} pendingText="아직 확인된 방송 일정이 없는 게임입니다. 일정이 확인되면 추가합니다." href={(slugs) => (slugs.length ? `/broadcasts?games=${slugs.join(',')}` : '/broadcasts')} />
      {([['예정 · 진행 중', open, '예정된 방송이 없습니다.'], [`지난 방송 (최근 ${PAST_DAYS}일)`, ended, '']] as const).map(([title, list, empty]) => (list.length || empty) && (
        <section key={title} aria-label={title} className="mt-6">
          <h2 className="mb-3 text-xl font-bold">{title} {!!list.length && <span className="text-sm font-semibold text-muted">{list.length}개</span>}</h2>
          {list.length
            ? <ul className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3 [&>li]:rounded-2xl [&>li]:border [&>li]:border-line [&>li]:bg-surface">{list.map((event) => <BroadcastRow key={event.id} event={event} game={gameOf.get(event.game_id)!} now={now} />)}</ul>
            : <EmptyState>{empty}</EmptyState>}
        </section>
      ))}
    </>
  )
}
