import { Suspense, ViewTransition } from 'react'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { connection } from 'next/server'
import { CalendarView } from '@/components/CalendarView'
import { DeadlinePanel } from '@/components/DeadlinePanel'
import { ListView } from '@/components/ListView'
import { ScheduleFilters } from '@/components/ScheduleFilters'
import { ViewIcon } from '@/components/ScheduleUI'
import { ThemeToggle } from '@/components/ThemeToggle'
import { eventState, groupEvents, sortGames } from '@/components/schedule'
import { addDays, addMonths, dayDiff, isYmd, monthOf, requestTime, todayKst } from '@/lib/date'
import { getBoardData } from '@/lib/events'
import { FAVORITES, type GameEvent } from '@/lib/types'

// 달을 넘기는 방향으로 일정 영역을 민다 (애니메이션은 globals.css)
const SLIDE = { 'month-next': 'month-next', 'month-prev': 'month-prev', default: 'none' }
const arrow = 'inline-flex size-11 items-center justify-center rounded-full border border-line bg-surface text-lg font-bold hover:border-accent hover:text-accent'
type Params = { [key: string]: string | string[] | undefined }

export default function Page({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-8 lg:px-12">
      <a href="#schedule" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:z-50 focus:rounded focus:bg-surface focus:p-3">일정으로 건너뛰기</a>
      <header className="flex h-16 items-center justify-between border-b border-line sm:h-20">
        <Link href="/calendar" aria-label="게임 모아 일정 홈" className="flex items-center gap-3">
          <span aria-hidden="true" className="grid size-7 grid-cols-2 gap-1 text-accent"><span className="rounded-tl-lg bg-current" /><span className="rounded-tr-sm bg-current" /><span className="rounded-bl-sm bg-current" /><span className="rounded-br-lg border-2 border-current" /></span>
          <span className="text-xl font-extrabold tracking-tight">게임 모아<span className="ml-2 align-middle text-accent">.</span></span>
        </Link>
        <span className="flex items-center gap-2 text-sm font-medium text-muted"><span aria-hidden="true" className="h-4 w-px bg-line" />게임 일정표</span>
      </header>
      <main id="schedule" className="py-5 sm:py-8">
        <Suspense fallback={<div role="status" className="rounded-xl border border-line bg-surface px-6 py-20 text-sm text-muted">일정을 불러오는 중…</div>}>
          <Board searchParams={searchParams} />
        </Suspense>
      </main>
      <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line py-6 text-xs leading-5 text-muted">
        <div className="space-y-1">
          <p>게임 모아는 게임사와 관계없는 비공식 팬 사이트입니다. 게임 아이콘과 일러스트의 저작권은 각 게임사에 있습니다.</p>
          <p>일정은 변경될 수 있습니다. 정확한 내용은 원문을 확인해 주세요.</p>
        </div>
        <ThemeToggle />
      </footer>
    </div>
  )
}

async function Board({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams
  const one = (key: string) => typeof sp[key] === 'string' ? sp[key] as string : undefined
  const list = (key: string) => one(key)?.split(',').filter(Boolean) ?? []

  await connection()
  const now = requestTime()
  const today = todayKst(now)
  const fromParam = one('from')
  const from = monthOf(isYmd(fromParam) ? fromParam : today)
  const days = dayDiff(from, addMonths(from, 1))
  const to = addDays(from, days - 1)
  const view = (['calendar', 'list'] as const).find(value => value === one('view'))
  const sort = one('sort') === 'name' ? 'name' : undefined // 기본은 마감순
  const pickedTypes = list('types')
  // 다른 달을 보고 있어도 '진행 중'과 '마감 가까운 일정'은 오늘 기준으로 보여 준다. 이번 달 일정에는 오늘 것이 이미 들어 있다.
  const board = getBoardData(from, to)
  const [{ games, events }, current] = await Promise.all([board, from === monthOf(today) ? board : getBoardData(today, today)])
  // 주소에 게임이 없으면 지난번에 고른 관심 게임을 쓴다
  const favorites = one('games') || (await cookies()).get(FAVORITES)?.value || ''
  const pickedGames = favorites.split(',').filter(slug => games.some(game => game.slug === slug))
  const shownGames = pickedGames.length ? games.filter(game => pickedGames.includes(game.slug)) : games
  const shownIds = new Set(shownGames.map(game => game.id))
  const picked = (event: GameEvent) => shownIds.has(event.game_id) && (!pickedTypes.length || pickedTypes.includes(event.type))
  const shown = events.filter(picked)
  const { ongoing } = groupEvents(current.events.filter(picked), now)
  const { upcoming } = groupEvents(shown, now)
  const urgent = ongoing.filter(event => eventState(event, now).urgent)
  const isSample = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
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

      <div className="mb-6 space-y-5">
        <ScheduleFilters games={games} pickedGames={pickedGames} pickedTypes={pickedTypes} href={href} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <div className="flex items-center gap-2">
            <Link scroll={false} href={href({ from: addMonths(from, -1) })} transitionTypes={['month-prev']} aria-label="이전 달" className={arrow}>←</Link>
            <Link scroll={false} href={href({ from: undefined })} transitionTypes={from === monthOf(today) ? undefined : [from < today ? 'month-next' : 'month-prev']} className="inline-flex min-h-11 items-center rounded-full bg-accent px-6 text-base font-bold text-paper hover:opacity-90">오늘</Link>
            <Link scroll={false} href={href({ from: addMonths(from, 1) })} transitionTypes={['month-next']} aria-label="다음 달" className={arrow}>→</Link>
          </div>
          <p className="text-xl font-bold tabular-nums sm:flex-1 sm:text-2xl">{from.slice(0, 4)}년 {Number(from.slice(5, 7))}월</p>
          {view ? tabs(view) : <>{tabs('calendar', 'max-md:hidden')}{tabs('list', 'md:hidden')}</>}
        </div>
      </div>

      <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1fr)_300px]">
        <ViewTransition key={from} name="month" share={SLIDE} default="none">
        <div className="min-w-0">
          {view !== 'list' && <div className={view ? '' : 'max-md:hidden'}><CalendarView from={from} days={days} today={today} now={now} games={sortGames(shownGames, shown, now, sort === 'name')} events={shown} sortLinks={sortLinks} /></div>}
          {view !== 'calendar' && <div className={view ? '' : 'md:hidden'}><ListView games={shownGames} events={shown} now={now} /></div>}
        </div>
        </ViewTransition>
        <DeadlinePanel games={games} events={ongoing} now={now} />
      </div>
    </div>
  )
}
