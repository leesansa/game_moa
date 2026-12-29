import Link from 'next/link'
import { splitBroadcasts } from '@/lib/broadcasts'
import { getBroadcasts } from '@/lib/events'
import { mdhm, todayKst } from '@/lib/date'
import type { Game, GameEvent } from '@/lib/types'
import { eventState } from './schedule'
import { GameIcon } from './ScheduleUI'

export function AllBroadcastsLink({ className = '' }: { className?: string }) {
  return (
    <Link href="/broadcasts" className={`flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-accent px-4 text-lg font-extrabold text-paper hover:opacity-90 ${className}`}>
      특별 방송 전체보기 <span aria-hidden="true">→</span>
    </Link>
  )
}

// 시작 시각(예정)이나 종료 시각(진행 중)과 남은 시간. 24시간 안이면 붉은색으로 알린다.
function BroadcastTime({ event, now }: { event: GameEvent; now: number }) {
  const { kind, label } = eventState(event, now)
  if (kind === 'ended') return <span className="inline-flex rounded-md bg-soft px-2 py-1 text-xs leading-4 font-semibold tabular-nums text-muted">{mdhm(event.start_at)} 방송 종료</span>
  const at = kind === 'upcoming' ? event.start_at : event.end_at
  const soon = Date.parse(at) - now <= 864e5
  return (
    <span className={`inline-flex flex-wrap gap-x-1.5 rounded-md px-2 py-1 text-sm leading-5 font-bold tabular-nums ${soon ? 'bg-alert-soft text-alert' : 'bg-soft text-accent'}`}>
      <span>{mdhm(at)}{kind === 'ongoing' && '까지'}</span><span>{label}</span>
    </span>
  )
}

export function BroadcastRow({ event, game, now }: { event: GameEvent; game: Game; now: number }) {
  return (
    <li className="p-4">
      <p className="flex items-center gap-2 text-xs font-semibold text-muted"><GameIcon game={game} />{game.name}</p>
      <p className="mt-2 text-sm leading-5 font-bold [overflow-wrap:anywhere]">{event.title}</p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <BroadcastTime event={event} now={now} />
        {event.source_url && <a href={event.source_url} target="_blank" rel="noreferrer" aria-label={`${event.title} 안내 (새 탭)`} className="inline-flex min-h-8 items-center text-xs font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent">방송 안내 ↗</a>}
      </div>
    </li>
  )
}

// games: 상단 필터로 고른 관심 게임
export async function BroadcastPanel({ games, now }: { games: Game[]; now: number }) {
  // 방송을 못 읽어도 일정은 보여야 하므로 여기서 멈춘다
  const data = await getBroadcasts(todayKst(now)).catch((e) => { console.error(e); return null })
  const gameOf = new Map(games.map((game) => [game.id, game]))
  const events = data ? splitBroadcasts(data.events, now).open.filter((e) => gameOf.has(e.game_id)).slice(0, 6) : []
  return (
    <aside aria-labelledby="broadcasts-heading" className="hidden space-y-4 min-[90rem]:sticky min-[90rem]:top-6 min-[90rem]:block">
      <AllBroadcastsLink />
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <h2 id="broadcasts-heading" className="border-b border-line p-4 text-lg font-bold">특별 방송</h2>
        {events.length
          ? <ul className="divide-y divide-line">{events.map((event) => <BroadcastRow key={event.id} event={event} game={gameOf.get(event.game_id)!} now={now} />)}</ul>
          : <p className="p-4 text-sm leading-6 text-muted">{data ? '고른 게임에 예정된 방송이 없습니다.' : '방송 일정을 불러오지 못했습니다.'}</p>}
      </div>
    </aside>
  )
}
