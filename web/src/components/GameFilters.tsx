import Link from 'next/link'
import type { Game } from '@/lib/types'
import { chip, chipRow } from './chip'
import { GameIcon } from './ScheduleUI'

// 리딤코드와 방송 화면의 게임 선택. games: 보여 줄 것이 있는 게임, pending: 아직 없는 게임
export function GameFilters({ games, pending, picked, pendingText, href }: { games: Game[]; pending: Game[]; picked: string[]; pendingText: string; href: (games: string[]) => string }) {
  return (
    <div className="mt-6 space-y-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div role="group" aria-labelledby="filter-game">
        <h2 id="filter-game" className="mb-2 text-base font-bold">게임 선택</h2>
        <div className={chipRow}>
          <Link scroll={false} href={href([])} aria-current={!picked.length ? 'true' : undefined} className={chip(!picked.length)}>모든 게임</Link>
          {games.map((game) => {
            const on = picked.includes(game.slug)
            const next = on ? picked.filter((slug) => slug !== game.slug) : [...picked, game.slug]
            return <Link key={game.id} scroll={false} href={href(next)} aria-current={on ? 'true' : undefined} className={`${chip(on)} pl-2`}>
              <GameIcon game={game} className="size-7" />{game.name}
            </Link>
          })}
        </div>
      </div>
      {!!pending.length && <div>
        <h2 className="text-sm font-bold text-muted">추후 업데이트 예정</h2>
        <p className="mt-1 text-xs leading-5 text-muted">{pendingText}</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {pending.map((game) => <li key={game.id} className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-line py-1 pr-3 pl-1.5 text-xs font-medium text-muted">
            <GameIcon game={game} className="size-5 opacity-60" />{game.name}
          </li>)}
        </ul>
      </div>}
    </div>
  )
}
