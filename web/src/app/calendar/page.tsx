import { Suspense } from 'react'
import Link from 'next/link'
import { connection } from 'next/server'
import { CalendarView } from '@/components/CalendarView'
import { ListView } from '@/components/ListView'
import { ScheduleFilters } from '@/components/ScheduleFilters'
import { EventStatus, GameDot, SourceLink, TypeBadge, ViewIcon } from '@/components/ScheduleUI'
import { eventState, groupEvents } from '@/components/schedule'
import { addDays, isYmd, md, mdhm, mondayOf, requestTime, todayKst } from '@/lib/date'
import { getBoardData } from '@/lib/events'

const DAYS = 35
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
        <span className="flex items-center gap-2 text-xs font-medium text-muted"><span aria-hidden="true" className="h-4 w-px bg-line" />게임 일정표</span>
      </header>
      <main id="schedule" className="py-5 sm:py-8">
        <Suspense fallback={<div role="status" className="rounded-xl border border-line bg-surface px-6 py-20 text-sm text-muted">일정을 불러오는 중…</div>}>
          <Board searchParams={searchParams} />
        </Suspense>
      </main>
      <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line py-6 text-[11px] leading-5 text-muted">
        <p>게임 모아는 게임사와 관계없는 비공식 팬 사이트입니다.</p>
        <p>일정은 변경될 수 있습니다. 정확한 내용은 원문을 확인해 주세요.</p>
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
  const from = mondayOf(isYmd(fromParam) ? fromParam : today)
  const to = addDays(from, DAYS - 1)
  const view = one('view') === 'calendar' || one('view') === 'list' ? one('view') : undefined
  const pickedGames = list('games')
  const pickedTypes = list('types')
  const { games, events } = await getBoardData(from, to)
  const shownGames = pickedGames.length ? games.filter(game => pickedGames.includes(game.slug)) : games
  const shownIds = new Set(shownGames.map(game => game.id))
  const shown = events.filter(event => shownIds.has(event.game_id) && (!pickedTypes.length || pickedTypes.includes(event.type)))
  const { ongoing, upcoming } = groupEvents(shown, now)
  const urgent = ongoing.filter(event => eventState(event, now).urgent)
  const isSample = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  const todayText = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'long' }).format(now)

  const href = (patch: Record<string, string | undefined>) => {
    const query = new URLSearchParams()
    const next = { from: fromParam, view, games: pickedGames.join(','), types: pickedTypes.join(','), ...patch }
    for (const [key, value] of Object.entries(next)) if (value) query.set(key, value)
    const s = query.toString()
    return s ? `/calendar?${s}` : '/calendar'
  }
  const tabs = (current: string, className = '') => <nav aria-label="일정 보기 방식" className={`inline-flex rounded-lg border border-line bg-soft p-1 ${className}`}>
    {(['calendar', 'list'] as const).map(value => <Link key={value} scroll={false} href={href({ view: value })} aria-current={current === value ? 'page' : undefined} className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors motion-reduce:transition-none ${current === value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>
      <ViewIcon list={value === 'list'} />{value === 'calendar' ? '달력' : '목록'}
    </Link>)}
  </nav>

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-7 sm:gap-5">
        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-accent">{todayText} <span className="ml-2 font-normal text-muted">한국 시간 기준</span></p>
          <h1 className="text-3xl leading-tight font-extrabold tracking-tight sm:text-[40px]">일정 모아보기<span className="text-accent">.</span></h1>
          <p className="mt-3 hidden text-sm text-muted sm:block">진행 중인 일정부터, 놓치기 쉬운 마감까지.</p>
        </div>
        <dl className="flex w-full items-center gap-6 rounded-xl border border-line bg-surface px-5 py-3 sm:w-auto sm:gap-7">
          <div><dt className="text-[11px] text-muted">진행 중</dt><dd className="mt-0.5 font-mono text-2xl font-semibold text-accent">{ongoing.length}<span className="ml-1 font-sans text-xs font-normal text-muted">개</span></dd></div>
          <div className="border-x border-line px-6"><dt className="text-[11px] text-alert">24시간 내 종료</dt><dd className="mt-0.5 font-mono text-2xl font-semibold text-alert">{urgent.length}<span className="ml-1 font-sans text-xs font-normal text-muted">개</span></dd></div>
          <div><dt className="text-[11px] text-muted">예정</dt><dd className="mt-0.5 font-mono text-2xl font-semibold">{upcoming.length}<span className="ml-1 font-sans text-xs font-normal text-muted">개</span></dd></div>
        </dl>
      </div>
      {isSample && <p role="note" className="mb-4 rounded-lg border border-line bg-soft px-3 py-2 text-xs leading-5 text-muted">예시 데이터가 표시되고 있습니다. 실제 일정은 데이터 연결 후 제공됩니다.</p>}

      <div className="mb-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="order-[-1] flex items-center gap-1 rounded-lg border border-line bg-surface p-1">
              <Link scroll={false} href={href({ from: addDays(from, -7) })} aria-label="이전 주" className="inline-flex size-9 items-center justify-center rounded-md text-muted hover:bg-soft hover:text-ink">←</Link>
              <Link scroll={false} href={href({ from: undefined })} className="inline-flex min-h-9 items-center rounded-md px-2 text-xs font-semibold hover:bg-soft">오늘</Link>
              <Link scroll={false} href={href({ from: addDays(from, 7) })} aria-label="다음 주" className="inline-flex size-9 items-center justify-center rounded-md text-muted hover:bg-soft hover:text-ink">→</Link>
          </div>
          <p className="order-[-2] w-full text-sm font-semibold tabular-nums sm:order-none sm:w-auto sm:flex-1"><span className="mr-1 text-xs font-normal text-muted">{from.slice(0, 4)}</span>{md(from)} <span className="mx-1 text-muted">—</span> {from.slice(0, 4) !== to.slice(0, 4) && <span className="mr-1 text-xs font-normal text-muted">{to.slice(0, 4)}</span>}{md(to)}<span className="sr-only"> · 5주</span></p>
          {view ? tabs(view) : <>{tabs('calendar', 'max-md:hidden')}{tabs('list', 'md:hidden')}</>}
        </div>
        <ScheduleFilters games={games} pickedGames={pickedGames} pickedTypes={pickedTypes} href={href} />
      </div>

      <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1fr)_248px]">
        <div className="min-w-0">
          {view !== 'list' && <div className={view ? '' : 'max-md:hidden'}><CalendarView from={from} days={DAYS} today={today} now={now} games={shownGames} events={shown} /></div>}
          {view !== 'calendar' && <div className={view ? '' : 'md:hidden'}><ListView games={shownGames} events={shown} now={now} /></div>}
        </div>
        <aside aria-labelledby="deadline-heading" className="hidden rounded-xl border border-line bg-surface xl:sticky xl:top-6 xl:block">
          <div className="border-b border-line p-4">
            <p className="mb-2 text-[11px] font-semibold tracking-wide text-accent">먼저 확인</p>
            <h2 id="deadline-heading" className="text-lg font-bold tracking-tight">마감 가까운 일정</h2>
            <p className="mt-1 text-[11px] leading-5 text-muted">이 기간의 진행 중 일정 · 종료 빠른 순</p>
          </div>
          {ongoing.length ? <ul className="divide-y divide-line">{ongoing.slice(0, 3).map(event => {
            const game = games.find(game => game.id === event.game_id)
            return <li key={event.id} className="p-4">
              <div className="mb-2"><EventStatus event={event} now={now} /></div>
              <p className="flex items-center gap-1.5 text-[11px] text-muted">{game && <GameDot color={game.color} />}{game?.name}</p>
              <h3 className="mt-2 text-sm leading-6 font-semibold break-words [overflow-wrap:anywhere]">{event.title}</h3>
              <p className="mt-2 text-[11px] tabular-nums text-muted">{mdhm(event.end_at)} 종료</p>
              <div className="mt-2 flex items-center justify-between"><TypeBadge type={event.type} /><SourceLink event={event} /></div>
            </li>
          })}</ul> : <p className="p-4 text-xs leading-6 text-muted">선택한 조건에 진행 중인 일정이 없습니다.</p>}
          <p className="rounded-b-xl border-t border-line bg-soft/50 p-4 text-[11px] leading-5 text-muted">게임별 전체 일정은 더 보기를 눌러 확인하세요. 목록에서는 진행 중·예정·지난 일정으로 나눠 볼 수 있습니다.</p>
        </aside>
      </div>
    </div>
  )
}
