import { Suspense } from 'react'
import Link from 'next/link'
import { connection } from 'next/server'
import { CalendarView } from '@/components/CalendarView'
import { ListView } from '@/components/ListView'
import { addDays, isYmd, md, mondayOf, requestTime, todayKst } from '@/lib/date'
import { getBoardData } from '@/lib/events'
import { TYPE_LABEL, type EventType } from '@/lib/types'

const DAYS = 35 // 5주
type Params = { [key: string]: string | string[] | undefined }

export default function Page({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">게임 모아 · 일정</h1>
      <Suspense fallback={<p className="text-sm text-zinc-500">일정을 불러오는 중…</p>}>
        <Board searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Board({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams
  const one = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : undefined)
  const list = (k: string) => one(k)?.split(',').filter(Boolean) ?? []

  await connection() // 오늘 날짜·남은 시간은 요청 시각 기준이라 프리렌더하지 않음
  const now = requestTime()
  const today = todayKst(now)
  const fromParam = one('from')
  const from = mondayOf(isYmd(fromParam) ? fromParam : today)
  const to = addDays(from, DAYS - 1)
  const view = one('view') === 'calendar' || one('view') === 'list' ? one('view') : undefined
  const pickedGames = list('games')
  const pickedTypes = list('types')

  const { games, events } = await getBoardData(from, to)
  const shownGames = pickedGames.length ? games.filter((g) => pickedGames.includes(g.slug)) : games
  const shownIds = new Set(shownGames.map((g) => g.id))
  const shown = events.filter((e) => shownIds.has(e.game_id) && (!pickedTypes.length || pickedTypes.includes(e.type)))

  // 현재 쿼리에 값 하나만 바꾼 주소
  const href = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams()
    const next = { from: fromParam, view, games: pickedGames.join(','), types: pickedTypes.join(','), ...patch }
    for (const [k, v] of Object.entries(next)) if (v) q.set(k, v)
    const s = q.toString()
    return s ? `/calendar?${s}` : '/calendar'
  }
  const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]).join(',')

  const chip = (on: boolean) =>
    `rounded-full border px-3 py-1 text-xs ${on ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-black' : 'border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300'}`
  // 보기 값이 없으면 화면 폭으로 정함: 데스크톱 = 달력, 모바일 = 목록
  const viewTab = (v: 'calendar' | 'list') =>
    view
      ? chip(view === v)
      : `${chip(false)} ${v === 'calendar' ? 'md:border-zinc-900 md:bg-zinc-900 md:text-white md:dark:border-white md:dark:bg-white md:dark:text-black' : 'max-md:border-zinc-900 max-md:bg-zinc-900 max-md:text-white max-md:dark:border-white max-md:dark:bg-white max-md:dark:text-black'}`

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={href({ view: 'calendar' })} className={viewTab('calendar')}>
          달력
        </Link>
        <Link href={href({ view: 'list' })} className={viewTab('list')}>
          목록
        </Link>
        <span className="mx-2 h-4 border-l border-zinc-300" />
        <Link href={href({ from: addDays(from, -7) })} className={chip(false)} aria-label="이전 주">
          ←
        </Link>
        <Link href={href({ from: undefined })} className={chip(false)}>
          오늘
        </Link>
        <Link href={href({ from: addDays(from, 7) })} className={chip(false)} aria-label="다음 주">
          →
        </Link>
        <span className="text-sm text-zinc-500">
          {md(from)} – {md(to)}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href={href({ games: undefined })} className={chip(!pickedGames.length)}>
          모든 게임
        </Link>
        {games.map((g) => (
          <Link key={g.id} href={href({ games: toggle(pickedGames, g.slug) })} className={chip(pickedGames.includes(g.slug))}>
            {g.name}
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href={href({ types: undefined })} className={chip(!pickedTypes.length)}>
          모든 종류
        </Link>
        {(Object.keys(TYPE_LABEL) as EventType[]).map((t) => (
          <Link key={t} href={href({ types: toggle(pickedTypes, t) })} className={chip(pickedTypes.includes(t))}>
            {TYPE_LABEL[t]}
          </Link>
        ))}
      </div>

      {view !== 'list' && (
        <div className={view ? '' : 'max-md:hidden'}>
          <CalendarView from={from} days={DAYS} today={today} games={shownGames} events={shown} />
        </div>
      )}
      {view !== 'calendar' && (
        <div className={view ? '' : 'md:hidden'}>
          <ListView games={shownGames} events={shown} now={now} />
        </div>
      )}
    </div>
  )
}
