import type { CSSProperties } from 'react'
import { addDays, dayDiff, md, mdhm } from '@/lib/date'
import type { Game, GameEvent } from '@/lib/types'
import { calendarPreview, eventState, placement } from './schedule'
import { EmptyState, EventStatus, GameDot, SourceLink, TypeBadge } from './ScheduleUI'

type Props = { from: string; days: number; today: string; now: number; games: Game[]; events: GameEvent[] }

// 제목 열은 기간 길이와 무관하다. 날짜 영역에는 텍스트 없는 기간 막대만 그린다.
export function CalendarView({ from, days, today, now, games, events }: Props) {
  const dates = Array.from({ length: days }, (_, i) => addDays(from, i))
  const todayIndex = dayDiff(from, today)
  const lanes = games.map(game => ({ game, items: events.filter(e => e.game_id === game.id && placement(e, from, days)) })).filter(lane => lane.items.length)
  if (!lanes.length) return <EmptyState>선택한 조건에 맞는 일정이 없습니다.<br />기간이나 게임·종류 필터를 바꿔 보세요.</EmptyState>

  const row = (event: GameEvent, color: string) => {
    const position = placement(event, from, days)
    if (!position) return null
    const state = eventState(event, now)
    return (
      <li key={event.id} className="grid grid-cols-[9.5rem_minmax(0,1fr)] md:grid-cols-[16rem_minmax(0,1fr)] border-t border-line/65">
        <div className={`sticky left-0 z-10 border-r border-line px-3 py-2.5 md:px-4 ${state.kind === 'ended' ? 'bg-soft text-muted' : state.urgent ? 'bg-alert-soft' : 'bg-surface'}`}>
          <h4 className="text-[13px] leading-5 font-semibold break-words [overflow-wrap:anywhere]">{event.title}</h4>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <TypeBadge type={event.type} />
            {position.point && <span className="text-[10px] text-muted">◇ 하루 일정</span>}
            <EventStatus event={event} now={now} />
            <SourceLink event={event} />
          </div>
          <p className="mt-1 text-[10px] leading-4 tabular-nums text-muted">{mdhm(event.start_at)} — {mdhm(event.end_at)}</p>
        </div>
        <div role="img" aria-label={`${position.point ? '하루 일정' : '기간'}: ${mdhm(event.start_at)}부터 ${mdhm(event.end_at)}까지${state.kind === 'ended' ? ', 종료' : ''}`} className={`relative flex items-center ${state.kind === 'ended' ? 'bg-soft/50' : 'bg-surface'}`}>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid grid-cols-[repeat(var(--days),minmax(0,1fr))]">
            {dates.map((date, i) => <span key={date} className={`${i % 7 === 0 ? 'border-l border-line' : ''} ${date === today ? 'bg-today' : ''}`} />)}
          </div>
          <div aria-hidden="true" className="relative grid w-full grid-cols-[repeat(var(--days),minmax(0,1fr))] items-center">
            <span
              style={{ '--start': position.start + 1, '--end': position.end + 2, '--game': color } as CSSProperties}
              className={`col-start-[var(--start)] col-end-[var(--end)] mx-0.5 border border-ink/40 ${position.point ? 'mx-auto size-2.5 rotate-45 bg-[var(--game)]' : `h-3 bg-[var(--game)] ${position.continuesBefore ? 'border-l-0' : 'rounded-l-full'} ${position.continuesAfter ? 'border-r-0' : 'rounded-r-full'}`} ${state.kind === 'ended' ? 'opacity-35' : ''}`}
            />
          </div>
        </div>
      </li>
    )
  }

  return (
    <section aria-labelledby="calendar-heading">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 id="calendar-heading" className="text-base font-bold">게임별 일정</h2>
        <p className="ml-auto text-[11px] text-muted">종료 임박 먼저 · 게임별 3개부터 표시</p>
      </div>
      <div role="region" aria-label="5주 일정표, 좁은 화면에서는 좌우로 스크롤" tabIndex={0} className="overflow-x-auto rounded-xl border border-line outline-offset-4 focus-visible:outline-2 focus-visible:outline-accent">
        <div className="min-w-[840px]" style={{ '--days': days } as CSSProperties}>
          <div className="grid grid-cols-[9.5rem_minmax(0,1fr)] md:grid-cols-[16rem_minmax(0,1fr)] bg-soft">
            <div className="sticky left-0 z-20 flex items-center justify-between border-r border-line bg-soft px-3 text-xs md:px-4 font-semibold text-muted">
              <span>일정 / 남은 시간</span><span className="text-[10px] max-md:hidden">한국 시간</span>
            </div>
            <div className="grid grid-cols-[repeat(var(--days),minmax(0,1fr))]">
              {Array.from({ length: Math.ceil(days / 7) }, (_, w) => (
                <div key={w} className="col-span-7 border-l border-line px-2 pt-3 pb-2 text-[11px] font-semibold tabular-nums text-muted">{md(dates[w * 7])} <span className="font-normal">시작 주</span></div>
              ))}
              {dates.map((date, i) => <div key={date} aria-current={date === today ? 'date' : undefined} className={`pb-2 text-center font-mono text-[10px] ${date === today ? 'bg-accent font-bold text-paper' : 'text-muted'} ${i % 7 === 0 ? 'border-l border-line' : ''}`}>
                <span className={date === today ? '' : i % 7 >= 5 ? 'underline decoration-dotted underline-offset-4' : ''}>{Number(date.slice(8))}</span>
              </div>)}
            </div>
          </div>
          {lanes.map(({ game, items }) => {
            const { visible, hidden } = calendarPreview(items, now)
            const active = items.filter(e => eventState(e, now).kind === 'ongoing').length
            return (
              <section key={game.id} aria-labelledby={`game-${game.id}`} className="border-t border-line">
                <div className="relative border-b-0 bg-soft/70">
                  <div className="sticky left-0 flex w-fit max-w-[calc(100vw-3rem)] items-center gap-2 px-4 py-3">
                    <GameDot color={game.color} />
                    <h3 id={`game-${game.id}`} className="text-sm font-bold">{game.name}</h3>
                    <span className="text-[11px] text-muted">{items.length}개{active > 0 ? ` · 진행 중 ${active}` : ''}</span>
                  </div>
                </div>
                <ul>{visible.map(e => row(e, game.color))}</ul>
                {!!hidden.length && <details className="group border-t border-line bg-surface">
                  <summary className="sticky left-0 flex min-h-10 w-[9.5rem] md:w-64 cursor-pointer list-none items-center gap-2 px-3 text-xs font-medium text-accent md:px-4 [&::-webkit-details-marker]:hidden">
                    <span aria-hidden="true" className="transition-transform group-open:rotate-90 motion-reduce:transition-none">▸</span>
                    <span className="group-open:hidden">일정 {hidden.length}개 더 보기</span><span className="hidden group-open:inline">추가 일정 접기</span>
                    <span className="sr-only"> · {game.name}</span>
                  </summary>
                  <ul>{hidden.map(e => row(e, game.color))}</ul>
                </details>}
              </section>
            )
          })}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-muted">
        <span>◇ 하루 일정</span><span>옅은 막대: 종료</span>
        {todayIndex >= 0 && todayIndex < days && <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 border border-accent bg-today" />오늘 {md(today)}</span>}
        <span className="ml-auto md:hidden">기간표는 좌우로 밀어 볼 수 있어요 →</span>
      </div>
    </section>
  )
}
