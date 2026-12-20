import { kstDate, mdhm } from '@/lib/date'
import type { Game, GameEvent } from '@/lib/types'
import { eventState, groupEvents } from './schedule'
import { EmptyState, EventStatus, GameDot, SourceLink, TypeBadge } from './ScheduleUI'

// 요청 시각을 공유해 달력과 목록의 마감 판단을 일치시킨다.
export function ListView({ games, events, now }: { games: Game[]; events: GameEvent[]; now: number }) {
  const gameOf = new Map(games.map(g => [g.id, g]))
  const { ongoing, upcoming, ended } = groupEvents(events, now)

  const item = (event: GameEvent) => {
    const game = gameOf.get(event.game_id)
    const state = eventState(event, now)
    const point = kstDate(event.start_at) === kstDate(event.end_at)
    return (
      <li key={event.id} className={`relative px-4 py-4 sm:px-5 ${state.kind === 'ended' ? 'bg-soft/50 text-muted' : state.urgent ? 'bg-alert-soft' : 'bg-surface'} first:rounded-t-xl last:rounded-b-xl`}>
        {state.urgent && <span aria-hidden="true" className="absolute inset-y-4 left-0 w-0.5 rounded-r bg-alert" />}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          {game && <GameDot color={game.color} />}
          <span>{game?.name ?? '게임'}</span>
          <TypeBadge type={event.type} />
          {point && <span className="text-[11px]">◇ 하루 일정</span>}
          <span className="ml-auto max-sm:w-full max-sm:pt-1"><EventStatus event={event} now={now} /></span>
        </div>
        <div className="mt-2 flex items-end gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] leading-6 font-semibold break-words [overflow-wrap:anywhere] sm:text-base">{event.title}</h3>
            <p className="mt-1 text-xs leading-5 tabular-nums text-muted">{mdhm(event.start_at)} <span className="mx-1 text-muted">—</span> {mdhm(event.end_at)}</p>
          </div>
          <SourceLink event={event} />
        </div>
      </li>
    )
  }

  if (!events.length) return <EmptyState>선택한 조건에 맞는 일정이 없습니다.<br />기간이나 게임·종류 필터를 바꿔 보세요.</EmptyState>

  return (
    <div className="space-y-8">
      <section aria-labelledby="ongoing-heading">
        <div className="mb-3 flex items-baseline gap-2">
          <h2 id="ongoing-heading" className="text-base font-bold">진행 중 <span className="ml-1 font-mono text-accent">{ongoing.length}</span></h2>
          <span className="ml-auto text-xs text-muted">종료 빠른 순</span>
        </div>
        {ongoing.length ? <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">{ongoing.map(item)}</ul> : <EmptyState>진행 중인 일정이 없습니다.</EmptyState>}
      </section>
      <section aria-labelledby="upcoming-heading">
        <div className="mb-3 flex items-baseline gap-2">
          <h2 id="upcoming-heading" className="text-base font-bold">예정 <span className="ml-1 font-mono text-muted">{upcoming.length}</span></h2>
          <span className="ml-auto text-xs text-muted">시작 빠른 순</span>
        </div>
        {upcoming.length ? <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">{upcoming.map(item)}</ul> : <EmptyState>예정된 일정이 없습니다.</EmptyState>}
      </section>
      {!!ended.length && (
        <details className="group rounded-xl border border-line bg-soft/50">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-sm text-muted [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="transition-transform group-open:rotate-90 motion-reduce:transition-none">▸</span>
            지난 일정 <span className="font-mono">{ended.length}</span><span className="ml-auto text-xs">펼쳐 보기</span>
          </summary>
          <ul className="divide-y divide-line border-t border-line">{ended.map(item)}</ul>
        </details>
      )}
    </div>
  )
}
