import { mdhm, remaining, untilStart } from '@/lib/date'
import { TYPE_LABEL, type Game, type GameEvent } from '@/lib/types'

// 진행 중(종료 빠른 순) → 예정(시작 빠른 순). 끝난 일정은 접어 둔다.
export function ListView({ games, events, now }: { games: Game[]; events: GameEvent[]; now: number }) {
  const gameOf = new Map(games.map((g) => [g.id, g]))
  const t = (iso: string) => Date.parse(iso)
  const ongoing = events.filter((e) => t(e.start_at) <= now && t(e.end_at) > now).sort((a, b) => t(a.end_at) - t(b.end_at))
  const upcoming = events.filter((e) => t(e.start_at) > now).sort((a, b) => t(a.start_at) - t(b.start_at))
  const ended = events.filter((e) => t(e.end_at) <= now).sort((a, b) => t(b.end_at) - t(a.end_at))

  const item = (e: GameEvent, note: string, urgent = false) => {
    const g = gameOf.get(e.game_id)
    return (
      <li key={e.id} className="flex items-start gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
        <i className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: g?.color }} />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-zinc-500">
            {g?.name} · <span className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">{TYPE_LABEL[e.type]}</span>
          </p>
          <p className="truncate font-semibold">{e.title}</p>
          <p className="text-xs text-zinc-500">
            {mdhm(e.start_at)} – {mdhm(e.end_at)}
          </p>
        </div>
        <div className="shrink-0 text-right text-sm">
          <p className={urgent ? 'font-bold text-red-600' : 'text-zinc-600 dark:text-zinc-300'}>{note}</p>
          {e.source_url && (
            <a href={e.source_url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 underline">
              원문
            </a>
          )}
        </div>
      </li>
    )
  }

  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-2 text-sm font-semibold text-zinc-500">진행 중 · 종료 빠른 순</h2>
        {ongoing.length === 0 ? (
          <p className="text-sm text-zinc-500">진행 중인 일정이 없습니다.</p>
        ) : (
          <ul className="space-y-2">
            {ongoing.map((e) => {
              const r = remaining(e.end_at, now)
              return item(e, r.text, r.urgent)
            })}
          </ul>
        )}
      </section>
      <section>
        <h2 className="mb-2 text-sm font-semibold text-zinc-500">예정 · 시작 빠른 순</h2>
        {upcoming.length === 0 ? (
          <p className="text-sm text-zinc-500">예정된 일정이 없습니다.</p>
        ) : (
          <ul className="space-y-2">{upcoming.map((e) => item(e, untilStart(e.start_at, now)))}</ul>
        )}
      </section>
      {ended.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm text-zinc-500">지난 일정 보기 ({ended.length})</summary>
          <ul className="mt-2 space-y-2 opacity-60">{ended.map((e) => item(e, '종료'))}</ul>
        </details>
      )}
    </div>
  )
}
