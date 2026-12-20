import Link from 'next/link'
import type { Game, EventType } from '@/lib/types'
import { TYPE_LABEL } from '@/lib/types'
import { GameLink } from './GameLink'
import { GameIcon } from './ScheduleUI'

type Props = {
  games: Game[]; pickedGames: string[]; pickedTypes: string[]
  href: (patch: Record<string, string | undefined>) => string
}

export function ScheduleFilters({ games, pickedGames, pickedTypes, href }: Props) {
  const toggle = (items: string[], value: string) => (items.includes(value) ? items.filter(x => x !== value) : [...items, value]).join(',')
  const chip = (selected: boolean) => `inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors motion-reduce:transition-none ${selected ? 'border-accent bg-accent text-paper' : 'border-line bg-surface text-ink hover:border-accent hover:text-accent'}`
  const row = 'flex gap-2 max-md:-mx-4 max-md:overflow-x-auto max-md:[scrollbar-width:thin] max-md:px-4 max-md:py-1 md:flex-wrap'
  return (
    <div className="space-y-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div role="group" aria-labelledby="filter-game">
        <div className="mb-2 flex items-center justify-between">
          <h2 id="filter-game" className="text-base font-bold">관심 게임 <span className="ml-1 text-sm font-normal text-muted">고른 게임은 다음에 와도 그대로예요</span></h2>
          {!!(pickedGames.length || pickedTypes.length) && <GameLink games="" href={href({ games: undefined, types: undefined })} className="shrink-0 text-sm font-semibold text-accent underline underline-offset-4">필터 초기화</GameLink>}
        </div>
        <div className={row}>
          <GameLink games="" href={href({ games: undefined })} aria-current={!pickedGames.length ? 'true' : undefined} className={chip(!pickedGames.length)}>모든 게임</GameLink>
          {games.map(game => {
            const on = pickedGames.includes(game.slug)
            const next = toggle(pickedGames, game.slug)
            return <GameLink key={game.id} games={next} href={href({ games: next })} aria-current={on ? 'true' : undefined} className={`${chip(on)} pl-2`}>
              <GameIcon game={game} className="size-7" />{game.name}
            </GameLink>
          })}
        </div>
      </div>
      <div role="group" aria-labelledby="filter-type">
        <h2 id="filter-type" className="mb-2 text-base font-bold">일정 종류</h2>
        <div className={row}>
          <Link scroll={false} href={href({ types: undefined })} aria-current={!pickedTypes.length ? 'true' : undefined} className={chip(!pickedTypes.length)}>모든 종류</Link>
          {(Object.keys(TYPE_LABEL) as EventType[]).map(type => <Link scroll={false} key={type} href={href({ types: toggle(pickedTypes, type) })} aria-current={pickedTypes.includes(type) ? 'true' : undefined} className={chip(pickedTypes.includes(type))}>{TYPE_LABEL[type]}</Link>)}
        </div>
      </div>
    </div>
  )
}
