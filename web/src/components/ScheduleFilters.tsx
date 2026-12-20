import Link from 'next/link'
import type { Game, EventType } from '@/lib/types'
import { TYPE_LABEL } from '@/lib/types'
import { GameDot } from './ScheduleUI'

type Props = {
  games: Game[]; pickedGames: string[]; pickedTypes: string[]
  href: (patch: Record<string, string | undefined>) => string
}

export function ScheduleFilters({ games, pickedGames, pickedTypes, href }: Props) {
  const toggle = (items: string[], value: string) => (items.includes(value) ? items.filter(x => x !== value) : [...items, value]).join(',')
  const choice = (selected: boolean) => `inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors motion-reduce:transition-none ${selected ? 'border-accent bg-accent-soft font-semibold text-accent' : 'border-line bg-surface text-muted hover:border-accent hover:text-ink'}`
  return (
    <div className="flex items-start gap-2">
      <details className="group min-w-0 flex-1 rounded-xl border border-line bg-surface">
        <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm [&::-webkit-details-marker]:hidden">
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-4 text-muted"><path d="M3 6h14M3 14h14" /><circle cx="7" cy="6" r="2" className="fill-surface" /><circle cx="13" cy="14" r="2" className="fill-surface" /></svg>
          <span className="font-semibold">필터</span>
          <span className="text-xs text-muted">{pickedGames.length ? `게임 ${pickedGames.length}개` : '모든 게임'} <span className="mx-1">·</span> {pickedTypes.length ? `종류 ${pickedTypes.length}개` : '모든 종류'}</span>
          <span aria-hidden="true" className="ml-auto text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none">⌄</span>
        </summary>
        <div className="space-y-5 border-t border-line p-4">
          <fieldset>
            <legend className="mb-2 text-xs font-bold">게임 <span className="ml-1 font-normal text-muted">여러 개 선택 가능</span></legend>
            <div className="flex flex-wrap gap-2">
              <Link scroll={false} href={href({ games: undefined })} aria-current={!pickedGames.length ? 'true' : undefined} className={choice(!pickedGames.length)}>{!pickedGames.length && <span aria-hidden="true">✓</span>}모든 게임</Link>
              {games.map(game => <Link scroll={false} key={game.id} href={href({ games: toggle(pickedGames, game.slug) })} aria-current={pickedGames.includes(game.slug) ? 'true' : undefined} className={choice(pickedGames.includes(game.slug))}>
                <GameDot color={game.color} />{game.name}{pickedGames.includes(game.slug) && <span aria-hidden="true">✓</span>}
              </Link>)}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-xs font-bold">일정 종류</legend>
            <div className="flex flex-wrap gap-2">
              <Link scroll={false} href={href({ types: undefined })} aria-current={!pickedTypes.length ? 'true' : undefined} className={choice(!pickedTypes.length)}>{!pickedTypes.length && <span aria-hidden="true">✓</span>}모든 종류</Link>
              {(Object.keys(TYPE_LABEL) as EventType[]).map(type => <Link scroll={false} key={type} href={href({ types: toggle(pickedTypes, type) })} aria-current={pickedTypes.includes(type) ? 'true' : undefined} className={choice(pickedTypes.includes(type))}>{TYPE_LABEL[type]}{pickedTypes.includes(type) && <span aria-hidden="true">✓</span>}</Link>)}
            </div>
          </fieldset>
          <p className="text-[11px] leading-5 text-muted">선택한 조건은 주소에 저장됩니다. 같은 필터를 다시 누르면 선택이 해제됩니다.</p>
        </div>
      </details>
      {!!(pickedGames.length || pickedTypes.length) && <Link scroll={false} href={href({ games: undefined, types: undefined })} className="inline-flex min-h-12 shrink-0 items-center px-2 text-xs text-muted underline underline-offset-4 hover:text-ink">초기화</Link>}
    </div>
  )
}
