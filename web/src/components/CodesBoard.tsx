'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { byDeadline, isAutoGame, redeemUrl, rewardText, usable } from '@/lib/codes'
import { mdhm } from '@/lib/date'
import type { Game, RedeemCode } from '@/lib/types'
import { CodeExpiry } from './CodeExpiry'
import { CopyButton } from './CopyButton'
import { GameFilters } from './GameFilters'
import { EmptyState, GameIcon } from './ScheduleUI'

const external = 'text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent'

type Data = { games: Game[]; codes: RedeemCode[] }

// 주소의 필터는 브라우저만 안다. 미리 그려 둔 화면에는 필터 없는 CodesView가 들어 있고, 열린 뒤 이것으로 바뀐다.
export function Codes(data: Data) {
  const params = useSearchParams()
  const [now] = useState(() => Date.now())
  return <CodesView {...data} now={now} asking={params.get('games') ?? ''} deadline={params.get('sort') === 'deadline'} />
}

export function CodesView({ games, codes: cached, now, asking, deadline }: Data & { now: number; asking: string; deadline: boolean }) {
  const alive = usable(cached, now)
  const ready = games.filter((game) => alive.some((c) => c.game_id === game.id))
  // 주소의 게임 중 코드가 있는 것만 쓴다. 하나도 없으면 모두 보여 준다
  const asked = asking.split(',')
  const picked = ready.filter((game) => asked.includes(game.slug)).map((game) => game.slug)
  const shown = picked.length ? ready.filter((game) => picked.includes(game.slug)) : ready
  const codes = alive.filter((c) => shown.some((game) => game.id === c.game_id))
  const href = (slugs: string[], byEnd: boolean) => {
    const query = [slugs.length && `games=${slugs.join(',')}`, byEnd && 'sort=deadline'].filter(Boolean).join('&')
    return query ? `/codes?${query}` : '/codes'
  }
  const groups = shown.map((game) => ({ game, codes: codes.filter((c) => c.game_id === game.id) }))
  if (!groups.length) return <div className="mt-6"><EmptyState>지금 쓸 수 있는 리딤코드가 없습니다.</EmptyState></div>
  const tabs = <>
  <GameFilters pendingText="지금 쓸 수 있는 코드를 아직 찾지 못한 게임입니다. 코드가 확인되면 추가합니다." games={ready} pending={games.filter((game) => !ready.includes(game))} picked={picked} href={(slugs) => href(slugs, deadline)} />
  <nav aria-label="리딤코드 정렬" className="mt-5 inline-flex rounded-full border border-line bg-surface p-1">
    {([[href(picked, false), '게임별', !deadline], [href(picked, true), '마감 임박순', deadline]] as const).map(([to, label, on]) => <Link key={label} scroll={false} href={to} aria-current={on ? 'page' : undefined} className={`inline-flex min-h-10 items-center rounded-full px-5 text-sm font-bold transition-colors motion-reduce:transition-none ${on ? 'bg-accent text-paper' : 'text-muted hover:text-ink'}`}>{label}</Link>)}
  </nav>
  </>
  if (deadline) {
    const gameOf = new Map(games.map((game) => [game.id, game]))
    return (
      <>
        {tabs}
        <ul className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-3 [&>li]:rounded-2xl [&>li]:border [&>li]:border-line [&>li]:bg-surface">
          {byDeadline(codes).map((c) => {
            const game = gameOf.get(c.game_id)
            return game && <CodeRow key={c.id} code={c} game={game} now={now} showGame />
          })}
        </ul>
      </>
    )
  }
  return (
    <>
    {tabs}
    <div className="mt-4 grid items-start gap-6 lg:grid-cols-2 xl:grid-cols-3">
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
            {codes.map((c) => <CodeRow key={c.id} code={c} game={game} now={now} />)}
          </ul>
        </section>
      ))}
    </div>
    </>
  )
}

function CodeRow({ code: c, game, now, showGame = false }: { code: RedeemCode; game: Game; now: number; showGame?: boolean }) {
  const url = redeemUrl(game.slug, c.code)
  return (
    <li className="flex items-center gap-3 p-4">
      <div className="min-w-0 flex-1">
        {showGame && <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted"><GameIcon game={game} />{game.name}</p>}
        <p className="font-mono text-base font-bold select-all [overflow-wrap:anywhere]">{c.code}</p>
        <p className="mt-1 text-xs leading-5 text-muted [overflow-wrap:anywhere]">{rewardText(c.rewards) || '보상 정보 없음'}</p>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <CodeExpiry at={c.expires_at} now={now} />
          {url && <a href={url} target="_blank" rel="noreferrer" aria-label={`${c.code} 공식 교환 페이지 (새 탭)`} className={`inline-flex min-h-8 items-center font-medium ${external}`}>교환 페이지 ↗</a>}
          {c.source_url && <a href={c.source_url} target="_blank" rel="noreferrer" aria-label={`${c.code} 출처 (새 탭)`} className={`inline-flex min-h-8 items-center font-medium ${external}`}>출처 ↗</a>}
        </p>
      </div>
      <CopyButton text={c.code} />
    </li>
  )
}
