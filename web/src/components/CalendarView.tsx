import type { CSSProperties, ReactNode } from 'react'
import Image from 'next/image'
import { addDays, dayDiff, kstDate, kstMidnight, md, mdhm, weekday } from '@/lib/date'
import { showable } from '@/lib/image-hosts'
import { TYPE_LABEL, type Game, type GameEvent } from '@/lib/types'
import { calendarPreview, eventState, placement } from './schedule'
import { EmptyState, GameIcon } from './ScheduleUI'

type Props = { from: string; days: number; today: string; now: number; games: Game[]; events: GameEvent[]; sortLinks: ReactNode }

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일']
const COLS = 'md:grid md:grid-cols-[7.5rem_minmax(0,1fr)]'
const TRACK = 'grid-cols-[repeat(var(--days),minmax(0,1fr))]'

// 일정마다 공지 일러스트를 깐 기간 배너. 일러스트가 없으면 게임 색 위에 게임 아이콘을 둔다. 짧은 일정은 배너 옆에 글자를 둔다.
// 768px보다 좁으면 날짜 칸 없이 배너를 전체 폭 목록으로 보여 준다.
export function CalendarView({ from, days, today, now, games, events, sortLinks }: Props) {
  const dates = Array.from({ length: days }, (_, i) => addDays(from, i))
  const first = weekday(from)
  const hasToday = dates.includes(today)
  const nowAt = dayDiff(from, today) + (now - Date.parse(kstMidnight(today))) / 864e5
  const lanes = games.map(game => ({ game, items: events.filter(e => e.game_id === game.id && placement(e, from, days)) })).filter(lane => lane.items.length)
  if (!lanes.length) return <EmptyState>선택한 조건에 맞는 일정이 없습니다.<br />기간이나 게임·종류 필터를 바꿔 보세요.</EmptyState>

  const banner = (event: GameEvent, game: Game) => {
    const p = placement(event, from, days)
    if (!p) return null
    const state = eventState(event, now)
    const length = p.end - p.start + 1
    const short = length < 8
    const narrow = length < 14 // 글자와 아이콘을 나란히 둘 폭이 안 되는 배너
    const left = short && p.end > days * 0.6
    const oneDay = kstDate(event.start_at) === kstDate(event.end_at)
    const illustrated = showable(event.image_url)
    const content = <>
      <span aria-hidden="true" className={`absolute inset-0 overflow-hidden bg-[linear-gradient(120deg,var(--game),#1b1533)] ${p.continuesBefore ? 'rounded-l-sm' : 'rounded-l-xl'} ${p.continuesAfter ? 'rounded-r-sm' : 'rounded-r-xl'} ${state.urgent ? 'ring-2 ring-alert' : ''}`}>
        {illustrated
          ? <Image src={event.image_url!} alt="" fill sizes={`(max-width: 767px) 100vw, ${Math.max(160, length * 30)}px`} className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" />
          : <GameIcon game={game} className={`absolute! top-2 right-2 size-10 ${short ? 'md:inset-0 md:m-auto md:aspect-square md:h-auto md:max-w-4/5' : narrow ? 'md:hidden' : ''}`} />}
        <span className={`absolute inset-0 bg-linear-to-t from-black/90 via-black/60 to-transparent ${short ? 'md:hidden' : ''}`} />
      </span>
      <span className={`absolute inset-x-0 bottom-0 flex flex-col items-start gap-1.5 p-3 text-white ${illustrated ? '' : narrow ? 'max-md:pr-14' : 'pr-14'} ${short ? `md:inset-y-0 md:w-64 md:justify-center md:gap-1 md:p-0 md:text-ink ${left ? 'md:right-full md:left-auto md:mr-3 md:items-end md:text-right' : 'md:right-auto md:left-full md:ml-3'}` : ''}`}>
        <span className="flex flex-wrap items-center gap-1.5 text-xs leading-none font-semibold">
          <span className={`rounded-full px-2 py-1 ${state.urgent ? 'bg-alert text-paper' : state.kind === 'ongoing' ? 'bg-accent text-paper' : `border border-white/60 ${short ? 'md:border-line' : ''}`}`}>{state.label}</span>
          {/* 폭이 15rem보다 좁은 배너에는 종료 시각만 적어 글자가 배너 밖으로 넘치지 않게 한다 */}
          <span className="whitespace-nowrap tabular-nums">{oneDay ? mdhm(event.start_at) : <><span className={short ? '' : '@max-[15rem]:hidden'}>{mdhm(event.start_at)} </span>– {mdhm(event.end_at)}</>}</span>
          <span className={short ? 'md:hidden' : '@max-[15rem]:hidden'}>{TYPE_LABEL[event.type]}</span>
        </span>
        <span className="line-clamp-2 text-[15px] leading-5 font-bold [overflow-wrap:anywhere]">{event.title}</span>
      </span>
    </>
    const box = `group @container relative block h-28 rounded-xl md:col-start-[var(--start)] md:col-end-[var(--end)] ${short ? 'md:h-16' : ''} ${state.kind === 'ended' ? 'opacity-70 grayscale-[.7]' : ''}`
    const style = { '--start': p.start + 1, '--end': p.end + 2, '--game': game.color } as CSSProperties
    return (
      <li key={event.id} className={`md:grid ${TRACK}`}>
        {event.source_url
          ? <a href={event.source_url} target="_blank" rel="noreferrer" title={`${event.title} · 원문 보기`} className={box} style={style}>{content}<span className="sr-only"> 원문 (새 탭)</span></a>
          : <div title={event.title} className={box} style={style}>{content}</div>}
      </li>
    )
  }

  return (
    <section aria-labelledby="calendar-heading" style={{ '--days': days } as CSSProperties}>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 id="calendar-heading" className="text-lg font-bold">게임별 일정</h2>
        <p className="text-sm text-muted">배너를 누르면 출처 글이 열립니다.</p>
        {sortLinks}
      </div>
      <div className="overflow-clip rounded-2xl border border-line bg-surface">
        <div className={`sticky top-0 z-20 hidden border-b border-line bg-surface ${COLS}`}>
          <span className="self-center px-4 text-xs font-semibold text-muted">한국 시간</span>
          <div className={`grid ${TRACK}`}>
            {dates.map((date, i) => <div key={date} aria-current={date === today ? 'date' : undefined} className={`flex flex-col items-center gap-0.5 py-2 text-xs tabular-nums ${(first + i) % 7 === 0 ? 'border-l border-line' : ''} ${(first + i) % 7 === 6 ? 'text-alert' : (first + i) % 7 === 5 ? 'text-accent' : 'text-ink'}`}>
              <span className="text-[10px] font-semibold whitespace-nowrap">{WEEKDAYS[(first + i) % 7]}</span>
              <span className={`grid h-6 w-full max-w-6 place-items-center rounded-full font-bold ${date === today ? 'bg-accent text-paper' : ''}`}>{Number(date.slice(8))}<span className="sr-only">일{date === today ? ' 오늘' : ''}</span></span>
            </div>)}
          </div>
        </div>
        <div className="relative">
          <div aria-hidden="true" className={`pointer-events-none absolute inset-y-0 right-0 left-[7.5rem] hidden md:grid ${TRACK}`}>
            {dates.map((date, i) => <span key={date} className={`${(first + i) % 7 === 0 ? 'border-l border-line' : ''} ${(first + i) % 7 >= 5 ? 'bg-soft/60' : ''}`} />)}
            {hasToday && <span className="absolute inset-y-0 left-[var(--now)] w-0.5 bg-accent" style={{ '--now': `${(nowAt / days) * 100}%` } as CSSProperties} />}
          </div>
          {lanes.map(({ game, items }) => {
            const { visible, hidden } = calendarPreview(items, now)
            const active = items.filter(e => eventState(e, now).kind === 'ongoing').length
            return (
              <section key={game.id} aria-labelledby={`game-${game.id}`} className={`relative border-t border-line first-of-type:border-t-0 ${COLS}`}>
                <div className="border-line bg-surface md:border-r">
                  <div className="flex items-center gap-3 px-3 pt-4 md:sticky md:top-14 md:flex-col md:gap-2 md:pb-4 md:text-center">
                    <GameIcon game={game} className="size-11 md:size-14" />
                    <div>
                      <h3 id={`game-${game.id}`} className="text-sm leading-5 font-bold break-keep">{game.name}</h3>
                      <p className="mt-0.5 text-xs whitespace-nowrap text-muted">진행 {active} · 전체 {items.length}</p>
                    </div>
                  </div>
                </div>
                <div className="min-w-0 p-3 md:px-0">
                  <ul className="space-y-2">{visible.map(e => banner(e, game))}</ul>
                  {!!hidden.length && <details className="group/more mt-2">
                    <summary className="mx-auto flex min-h-10 w-fit cursor-pointer list-none items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-accent hover:border-accent [&::-webkit-details-marker]:hidden">
                      <span className="group-open/more:hidden">일정 {hidden.length}개 더 보기</span><span className="hidden group-open/more:inline">접기</span>
                      <span className="sr-only"> · {game.name}</span>
                    </summary>
                    <ul className="mt-2 space-y-2">{hidden.map(e => banner(e, game))}</ul>
                  </details>}
                </div>
              </section>
            )
          })}
        </div>
      </div>
      {hasToday && <p className="mt-3 text-xs text-muted max-md:hidden">보라색 세로선이 지금({md(today)})입니다.</p>}
    </section>
  )
}
