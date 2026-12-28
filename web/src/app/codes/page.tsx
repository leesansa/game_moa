import type { Metadata } from 'next'
import { Suspense } from 'react'
import { connection } from 'next/server'
import { CopyButton } from '@/components/CopyButton'
import { EmptyState, GameIcon } from '@/components/ScheduleUI'
import { SiteHeader } from '@/components/SiteHeader'
import { ThemeToggle } from '@/components/ThemeToggle'
import { isAutoGame, redeemUrl, rewardText } from '@/lib/codes'
import { kstDate, md, mdhm, requestTime } from '@/lib/date'
import { getCodes } from '@/lib/events'

export const metadata: Metadata = {
  title: '리딤코드 | 게임 모아',
  description: '서브컬쳐 게임에서 지금 쓸 수 있는 리딤코드 모음',
}

const external = 'text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent'

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-8 lg:px-12">
      <SiteHeader current="/codes" />
      <main className="py-5 sm:py-8">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">리딤코드</h1>
        <div className="mt-3 max-w-3xl space-y-1 text-sm leading-6 text-muted">
          <p>지금 쓸 수 있는 것으로 확인한 코드만 보여 줍니다. 만료일을 알 수 없는 코드가 많으니 되도록 빨리 사용하세요.</p>
          <p>원신, 붕괴: 스타레일, 젠레스 존 제로는 비공식 공개 API <a href="https://github.com/seriaati/hoyo-codes" target="_blank" rel="noreferrer" className={external}>hoyo-codes ↗</a>를 매일 한 번 읽고, 다른 게임은 운영자가 출처를 확인해 올립니다. 서버(지역)에 따라 쓸 수 없거나 이미 만료된 코드가 있을 수 있습니다.</p>
        </div>
        <Suspense fallback={<p role="status" className="mt-6 rounded-xl border border-line bg-surface px-6 py-20 text-sm text-muted">리딤코드를 불러오는 중…</p>}>
          <Codes />
        </Suspense>
      </main>
      <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line py-6 text-xs leading-5 text-muted">
        <p>게임 모아는 게임사와 관계없는 비공식 팬 사이트입니다. 게임 아이콘의 저작권은 각 게임사에 있습니다.</p>
        <ThemeToggle />
      </footer>
    </div>
  )
}

async function Codes() {
  await connection() // 빌드할 때 DB를 읽지 않게 요청 때 그린다 (조회는 1시간 캐시)
  const now = requestTime()
  const { games, codes: cached } = await getCodes()
  const codes = cached.filter((c) => !c.expires_at || Date.parse(c.expires_at) > now) // 캐시된 사이 만료된 코드
  const groups = games.map((game) => ({ game, codes: codes.filter((c) => c.game_id === game.id) })).filter((g) => g.codes.length)
  if (!groups.length) return <div className="mt-6"><EmptyState>지금 쓸 수 있는 리딤코드가 없습니다.</EmptyState></div>
  return (
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-2 xl:grid-cols-3">
      {groups.map(({ game, codes }) => (
        <section key={game.id} aria-labelledby={`codes-${game.slug}`} className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="flex items-center gap-3 border-b border-line p-4">
            <GameIcon game={game} className="size-10" />
            <div>
              <h2 id={`codes-${game.slug}`} className="text-lg font-bold">{game.name} <span className="text-sm font-semibold text-muted">{codes.length}개</span></h2>
              <p className="text-xs tabular-nums text-muted">{isAutoGame(game.slug) ? `${mdhm(codes.reduce((a, c) => (c.last_seen_at > a ? c.last_seen_at : a), ''))} 확인` : '운영자가 확인한 코드'}</p>
            </div>
          </div>
          <ul className="divide-y divide-line">
            {codes.map((c) => {
              const url = redeemUrl(game.slug, c.code)
              return (
                <li key={c.id} className="flex items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-base font-bold select-all [overflow-wrap:anywhere]">{c.code}</p>
                    <p className="mt-1 text-xs leading-5 text-muted [overflow-wrap:anywhere]">{rewardText(c.rewards) || '보상 정보 없음'}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs tabular-nums text-muted">
                      {c.expires_at ? `${mdhm(c.expires_at)} 만료` : `${md(kstDate(c.first_seen_at))} 처음 확인`}
                      {url && <a href={url} target="_blank" rel="noreferrer" aria-label={`${c.code} 공식 교환 페이지 (새 탭)`} className={`inline-flex min-h-8 items-center font-medium ${external}`}>교환 페이지 ↗</a>}
                      {c.source_url && <a href={c.source_url} target="_blank" rel="noreferrer" aria-label={`${c.code} 출처 (새 탭)`} className={`inline-flex min-h-8 items-center font-medium ${external}`}>출처 ↗</a>}
                    </p>
                  </div>
                  <CopyButton text={c.code} />
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
