'use client'

import { useState, useSyncExternalStore, ViewTransition } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { AllBroadcastsLink, BroadcastPanel } from './BroadcastPanel'
import { CalendarView } from './CalendarView'
import { AllCodesLink, CodePanel } from './CodePanel'
import { ListView } from './ListView'
import { eventState, groupEvents, inMonth, sortGames } from './schedule'
import { ScheduleFilters } from './ScheduleFilters'
import { ViewIcon } from './ScheduleUI'
import { addMonths, dayDiff, isYmd, monthOf, todayKst } from '@/lib/date'
import { readFavorites, watchFavorites } from '@/lib/favorites'
import type { Game, GameEvent, RedeemCode } from '@/lib/types'

// 달을 넘기는 방향으로 일정 영역을 민다 (애니메이션은 globals.css)
const SLIDE = { 'month-next': 'month-next', 'month-prev': 'month-prev', default: 'none' }
const arrow = 'inline-flex size-11 items-center justify-center rounded-full border border-line bg-surface text-lg font-bold hover:border-accent hover:text-accent'

type Data = { games: Game[]; events: GameEvent[]; codes: RedeemCode[]; first: string; isSample: boolean }
type Params = { [key: string]: string | undefined }

// 주소의 필터와 쿠키는 브라우저만 안다. 미리 그려 둔 화면에는 필터 없는 BoardView가 들어 있고, 열린 뒤 이것으로 바뀐다.
export function Board(data: Data) {
  const params = Object.fromEntries(useSearchParams())
  const [now] = useState(() => Date.now())
  const favorites = useSyncExternalStore(watchFavorites, readFavorites, () => '')
  return <BoardView {...data} now={now} params={params} favorites={favorites} />
}

export function BoardView({ games, events, codes, first, isSample, now, params, favorites }: Data & { now: number; params: Params; favorites: string }) {
  const list = (value = '') => value.split(',').filter(Boolean)
  const today = todayKst(now)
  const fromParam = isYmd(params.from) ? params.from : undefined
  const asked = monthOf(fromParam ?? today)
  const from = asked < first ? first : asked
  const days = dayDiff(from, addMonths(from, 1))
  const view = (['calendar', 'list'] as const).find(value => value === params.view)
  const sort = params.sort === 'name' ? 'name' : undefined // 기본은 마감순
  const pickedTypes = list(params.types)
  // 주소에 게임이 없으면 지난번에 고른 관심 게임을 쓴다
  const pickedGames = list(params.games || favorites).filter(slug => games.some(game => game.slug === slug))
  const shownGames = pickedGames.length ? games.filter(game => pickedGames.includes(game.slug)) : games
  const shownIds = new Set(shownGames.map(game => game.id))
  const picked = (event: GameEvent) => shownIds.has(event.game_id) && (!pickedTypes.length || pickedTypes.includes(event.type))
  const shown = inMonth(events, from).filter(picked)
  // 다른 달을 보고 있어도 '진행 중'과 '24시간 내 종료'는 오늘 기준으로 보여 준다
  const { ongoing } = groupEvents(events.filter(picked), now)
  const { upcoming } = groupEvents(shown, now)
  const urgent = ongoing.filter(event => eventState(event, now).urgent)
  const todayText = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'long' }).format(now)

  const href = (patch: Record<string, string | undefined>) => {
    const query = new URLSearchParams()
    const next = { from: fromParam, view, sort, games: pickedGames.join(','), types: pickedTypes.join(','), ...patch }
    for (const [key, value] of Object.entries(next)) if (value) query.set(key, value)
    const s = query.toString()
    return s ? `/calendar?${s}` : '/calendar'
  }
  const tabs = (current: string, className = '') => <nav aria-label="일정 보기 방식" className={`inline-flex rounded-full border border-line bg-surface p-1 ${className}`}>
    {(['calendar', 'list'] as const).map(value => <Link key={value} scroll={false} href={href({ view: value })} aria-current={current === value ? 'page' : undefined} className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold transition-colors motion-reduce:transition-none ${current === value ? 'bg-accent text-paper' : 'text-muted hover:text-ink'}`}>
      <ViewIcon list={value === 'list'} />{value === 'calendar' ? '달력' : '목록'}
    </Link>)}
  </nav>
  const sortLinks = <nav aria-label="게임 정렬" className="ml-auto inline-flex rounded-full border border-line bg-surface p-1">
    {([[undefined, '마감순'], ['name', '이름순']] as const).map(([value, label]) => <Link key={label} scroll={false} href={href({ sort: value })} aria-current={sort === value ? 'true' : undefined} className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold transition-colors motion-reduce:transition-none ${sort === value ? 'bg-accent text-paper' : 'text-muted hover:text-ink'}`}>{label}</Link>)}
  </nav>

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-linear-to-r from-[#3b2a94] to-[#6a53de] px-5 py-6 text-white sm:px-8 sm:py-8">
        <div>
          <p className="text-base font-semibold text-white/85 sm:text-lg">오늘</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">{todayText}</h1>
          <p className="mt-2 text-sm text-white/85 sm:text-base">서브컬쳐 게임 일정 모아보기 · 한국 시간 기준</p>
        </div>
        <dl className="grid w-full grid-cols-3 gap-2 text-center sm:w-auto sm:gap-3">
          {([['진행 중', ongoing.length], ['24시간 내 종료', urgent.length], [`${Number(from.slice(5, 7))}월 예정`, upcoming.length]] as const).map(([name, count]) => <div key={name} className="rounded-xl bg-white/15 px-2 py-3 sm:min-w-32 sm:px-4">
            <dt className="text-[13px] font-semibold sm:text-sm">{name}</dt><dd className="mt-1 text-3xl font-extrabold tabular-nums">{count}</dd>
          </div>)}
        </dl>
      </div>
      {isSample && <p role="note" className="mb-4 rounded-lg border border-line bg-soft px-3 py-2 text-xs leading-5 text-muted">예시 데이터가 표시되고 있습니다. 실제 일정은 데이터 연결 후 제공됩니다.</p>}

      {/* 넓은 화면에서는 달력 양옆의 방송 · 리딤코드 칸에 같은 버튼이 있다 */}
      <div className="mb-5 grid gap-3 max-xl:sm:grid-cols-2 min-[90rem]:hidden">
        <AllBroadcastsLink />
        <AllCodesLink className="xl:hidden" />
      </div>

      <div className="mb-6 space-y-5">
        <ScheduleFilters games={games} pickedGames={pickedGames} pickedTypes={pickedTypes} href={href} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <div className="flex items-center gap-2">
            {from > first
              ? <Link scroll={false} href={href({ from: addMonths(from, -1) })} transitionTypes={['month-prev']} aria-label="이전 달" className={arrow}>←</Link>
              : <span aria-hidden="true" className={`${arrow} pointer-events-none opacity-40`}>←</span>}
            <Link scroll={false} href={href({ from: undefined })} transitionTypes={from === monthOf(today) ? undefined : [from < today ? 'month-next' : 'month-prev']} className="inline-flex min-h-11 items-center rounded-full bg-accent px-6 text-base font-bold text-paper hover:opacity-90">오늘</Link>
            <Link scroll={false} href={href({ from: addMonths(from, 1) })} transitionTypes={['month-next']} aria-label="다음 달" className={arrow}>→</Link>
          </div>
          <p className="text-xl font-bold tabular-nums sm:flex-1 sm:text-2xl">{from.slice(0, 4)}년 {Number(from.slice(5, 7))}월</p>
          {view ? tabs(view) : <>{tabs('calendar', 'max-md:hidden')}{tabs('list', 'md:hidden')}</>}
        </div>
      </div>

      <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1fr)_300px] min-[90rem]:grid-cols-[250px_minmax(0,1fr)_280px] min-[90rem]:gap-6">
        <BroadcastPanel games={shownGames} events={events} now={now} />
        <ViewTransition key={from} name="month" share={SLIDE} default="none">
        <div className="min-w-0">
          {view !== 'list' && <div className={view ? '' : 'max-md:hidden'}><CalendarView from={from} days={days} today={today} now={now} games={sortGames(shownGames, shown, now, sort === 'name')} events={shown} sortLinks={sortLinks} /></div>}
          {view !== 'calendar' && <div className={view ? '' : 'md:hidden'}><ListView games={shownGames} events={shown} now={now} /></div>}
        </div>
        </ViewTransition>
        <CodePanel games={shownGames} codes={codes} now={now} />
      </div>
    </div>
  )
}
