import type { CSSProperties } from 'react'
import type { GameEvent } from '@/lib/types'
import { TYPE_LABEL } from '@/lib/types'
import { eventState } from './schedule'

export function GameDot({ color }: { color: string }) {
  return <span aria-hidden="true" className="inline-block size-2.5 shrink-0 rounded-sm border border-ink/30 bg-[var(--game)]" style={{ '--game': color } as CSSProperties} />
}

export function EventStatus({ event, now }: { event: GameEvent; now: number }) {
  const state = eventState(event, now)
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${state.urgent ? 'text-alert' : state.kind === 'ongoing' ? 'text-accent' : 'text-muted'}`}>
      <span aria-hidden="true">{state.urgent ? '◷' : state.kind === 'ongoing' ? '●' : state.kind === 'upcoming' ? '↗' : '✓'}</span>
      {state.urgent && <span className="sr-only">24시간 내 종료 · </span>}{state.label}
    </span>
  )
}

export function TypeBadge({ type }: { type: GameEvent['type'] }) {
  return <span className="inline-flex shrink-0 rounded border border-line bg-soft px-1.5 py-0.5 text-[10px] leading-4 font-medium text-muted">{TYPE_LABEL[type]}</span>
}

export function SourceLink({ event }: { event: GameEvent }) {
  return event.source_url ? (
    <a href={event.source_url} target="_blank" rel="noreferrer" aria-label={`${event.title} 원문 (새 탭)`} className="inline-flex min-h-8 shrink-0 items-center gap-1 text-xs font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent">
      원문 <span aria-hidden="true">↗</span>
    </a>
  ) : null
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-line bg-surface px-5 py-12 text-center text-sm leading-6 text-muted">{children}</p>
}

export function ViewIcon({ list = false }: { list?: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-4">
    {list ? <path d="M7 5h10M7 10h10M7 15h10M3 5h1M3 10h1M3 15h1" /> : <><rect x="3" y="4" width="14" height="13" rx="2" /><path d="M6 2v4M14 2v4M3 9h14M6 12h2M11 12h2" /></>}
  </svg>
}
