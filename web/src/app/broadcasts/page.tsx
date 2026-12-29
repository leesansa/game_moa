import type { Metadata } from 'next'
import { Suspense } from 'react'
import { connection } from 'next/server'
import { BroadcastRow } from '@/components/BroadcastPanel'
import { GameFilters } from '@/components/GameFilters'
import { EmptyState } from '@/components/ScheduleUI'
import { SiteHeader } from '@/components/SiteHeader'
import { ThemeToggle } from '@/components/ThemeToggle'
import { BROADCAST_GAMES, PAST_DAYS, splitBroadcasts } from '@/lib/broadcasts'
import { requestTime, todayKst } from '@/lib/date'
import { getBroadcasts } from '@/lib/events'

export const metadata: Metadata = {
  title: '특별 방송 | 게임 모아',
  description: '서브컬쳐 게임의 공식 특별 방송 일정 모음',
}

type Params = { [key: string]: string | string[] | undefined }

export default function Page({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12">
      <SiteHeader current="/broadcasts" />
      <main className="py-5 sm:py-8">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">특별 방송</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-muted">새 버전 소식이나 리딤코드가 나오는 공식 방송 일정입니다. 한국 시간 기준이며, 정확한 시각은 방송 안내를 확인해 주세요.</p>
        <Suspense fallback={<p role="status" className="mt-6 rounded-xl border border-line bg-surface px-6 py-20 text-sm text-muted">방송 일정을 불러오는 중…</p>}>
          <Broadcasts searchParams={searchParams} />
        </Suspense>
      </main>
      <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line py-6 text-xs leading-5 text-muted">
        <p>게임 모아는 게임사와 관계없는 비공식 팬 사이트입니다. 게임 아이콘의 저작권은 각 게임사에 있습니다.</p>
        <ThemeToggle />
      </footer>
    </div>
  )
}

async function Broadcasts({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams
  await connection() // 빌드할 때 DB를 읽지 않게 요청 때 그린다 (조회는 1시간 캐시)
  const now = requestTime()
  const { games, events } = await getBroadcasts(todayKst(now))
  const ready = games.filter((game) => events.some((e) => e.game_id === game.id))
  // 주소의 게임 중 방송이 있는 것만 쓴다. 하나도 없으면 모두 보여 준다
  const asked = typeof params.games === 'string' ? params.games.split(',') : []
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
