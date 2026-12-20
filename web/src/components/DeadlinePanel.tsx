import { mdhm } from '@/lib/date'
import type { Game, GameEvent } from '@/lib/types'
import { EventStatus, GameIcon, SourceLink, TypeBadge } from './ScheduleUI'

// events: 상단 필터로 고른 진행 중인 일정 (종료 빠른 순)
export function DeadlinePanel({ games, events, now }: { games: Game[]; events: GameEvent[]; now: number }) {
  const gameOf = new Map(games.map(game => [game.id, game]))
  return (
    <aside aria-labelledby="deadline-heading" className="hidden overflow-hidden rounded-2xl border border-line bg-surface xl:sticky xl:top-6 xl:block">
      <h2 id="deadline-heading" className="border-b border-line p-4 text-lg font-bold">마감 가까운 일정</h2>
      {events.length ? <ul className="divide-y divide-line">{events.slice(0, 5).map(event => {
        const game = gameOf.get(event.game_id)
        return <li key={event.id} className="flex gap-3 p-4">
          {game && <GameIcon game={game} className="size-9" />}
          <div className="min-w-0 flex-1">
            <EventStatus event={event} now={now} />
            <h3 className="mt-1 text-sm leading-5 font-semibold [overflow-wrap:anywhere]">{event.title}</h3>
            <p className="mt-1 text-xs tabular-nums text-muted">{mdhm(event.end_at)} 종료</p>
            <div className="mt-1 flex items-center justify-between"><TypeBadge type={event.type} /><SourceLink event={event} /></div>
          </div>
        </li>
      })}</ul> : <p className="p-4 text-sm leading-6 text-muted">고른 조건에 맞는 진행 중인 일정이 없습니다.</p>}
    </aside>
  )
}
