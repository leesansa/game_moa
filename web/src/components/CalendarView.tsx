import type { CSSProperties } from 'react'
import { addDays, dayDiff, kstDate, md } from '@/lib/date'
import { TYPE_LABEL, type Game, type GameEvent } from '@/lib/types'

// game_servise2 Calendar.tsx(엔드필드 #calendar 패턴)를 게임별 줄 묶음 + Tailwind로 옮긴 배너 캘린더.
// 가로 = 날짜(하루 = 1칸), 세로 = 게임 묶음, 일정은 한 줄에 하나.
export function CalendarView({
  from,
  days,
  today,
  games,
  events,
}: {
  from: string
  days: number
  today: string
  games: Game[]
  events: GameEvent[]
}) {
  const dayOf = (ymd: string) => dayDiff(from, ymd)
  const t = dayOf(today)
  const inRange = t >= 0 && t < days
  const weeks = Array.from({ length: Math.ceil(days / 7) }, (_, w) => addDays(from, w * 7))
  const lanes = games
    .map((g) => ({ game: g, items: events.filter((e) => e.game_id === g.id) }))
    .filter((l) => l.items.length > 0)

  return (
    <div className="overflow-x-auto">
      <div
        className="relative min-w-[720px] rounded-lg border border-zinc-200 bg-white px-4 pb-4 dark:border-zinc-800 dark:bg-zinc-950"
        style={{ '--days': days, '--d': inRange ? t : -99 } as CSSProperties}
      >
        {/* 날짜 줄: 주 단위, 스크롤해도 위에 붙음 */}
        <div className="sticky top-0 z-10 flex border-b border-zinc-200 bg-white pt-4 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="w-28 shrink-0" />
          <div className="grid flex-1 grid-cols-[repeat(var(--days),minmax(0,1fr))]">
            {weeks.map((ymd, w) => (
              <span
                key={ymd}
                className="border-l border-zinc-200 pb-2 pl-2 text-xs tracking-wider whitespace-nowrap text-zinc-500 max-xl:even:text-transparent dark:border-zinc-800"
                style={{ gridColumn: `${w * 7 + 1} / span 7` }}
              >
                {md(ymd)}
              </span>
            ))}
          </div>
        </div>

        <div className="relative">
          {lanes.length === 0 && <p className="py-10 text-center text-sm text-zinc-500">이 기간에는 일정이 없습니다.</p>}
          {lanes.map(({ game, items }) => (
            <div key={game.id} className="flex border-b border-zinc-100 py-2 last:border-0 dark:border-zinc-900">
              <div className="flex w-28 shrink-0 items-start gap-1.5 pt-2 pr-2 text-xs font-semibold">
                <i className="mt-1 size-2 shrink-0 rounded-full" style={{ background: game.color }} />
                {game.name}
              </div>
              <ul className="flex-1 space-y-1.5">
                {items.map((e) => (
                  <Row key={e.id} e={e} color={game.color} days={days} today={t} inRange={inRange} dayOf={dayOf} />
                ))}
              </ul>
            </div>
          ))}
          {inRange && (
            <i
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-[calc((100%_-_7rem)*(var(--d)_+_0.5)/var(--days)_+_7rem)] border-l-2 border-dashed border-blue-500"
            />
          )}
        </div>
        {inRange && (
          <span className="absolute top-0 z-20 left-[calc((100%_-_9rem)*(var(--d)_+_0.5)/var(--days)_+_8rem)] -translate-x-1/2 rounded-b bg-blue-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
            TODAY
          </span>
        )}
      </div>
    </div>
  )
}

function Row({
  e,
  color,
  days,
  today,
  inRange,
  dayOf,
}: {
  e: GameEvent
  color: string
  days: number
  today: number
  inRange: boolean
  dayOf: (ymd: string) => number
}) {
  const s0 = kstDate(e.start_at)
  const e0 = kstDate(e.end_at)
  const s = dayOf(s0)
  const end = dayOf(e0)
  const point = s0 === e0
  const done = inRange && end < today
  // 범위 밖으로 넘어가는 막대는 잘라서 그림
  const cs = Math.max(s, 0)
  const ce = Math.min(end, days - 1)
  // 하루짜리는 글자가 옆으로 나가므로 범위 뒤쪽이면 왼쪽으로 펼침
  const late = s > days * 0.8
  // '3.8 업데이트'처럼 버전 번호로 시작하면 번호를 크게
  const ver = /^\d+\.\d+ /.test(e.title) ? e.title.split(' ')[0] : null
  const span = ce - cs + 1 // 짧은 막대는 제목을 먼저 보이게 날짜·종류를 뺌
  const Tag = e.source_url ? 'a' : 'div'
  const link = e.source_url ? { href: e.source_url, target: '_blank', rel: 'noreferrer' } : {}

  return (
    <li className={`grid h-9 grid-cols-[repeat(var(--days),minmax(0,1fr))] ${done ? 'opacity-40' : ''}`}>
      {point ? (
        <Tag
          {...link}
          title={e.title}
          className="relative flex items-center justify-center"
          style={{ gridColumn: `${s + 1} / ${s + 2}` }}
        >
          <i className="size-3 rotate-45" style={{ background: color }} />
          <span
            className={`absolute top-1/2 -translate-y-1/2 text-xs whitespace-nowrap ${late ? 'right-full mr-1' : 'left-full ml-1'}`}
          >
            <b className="mr-1">{md(s0)}</b>
            {e.title}
          </span>
        </Tag>
      ) : (
        <Tag
          {...link}
          title={e.title}
          className={`flex min-w-0 items-center gap-2 border border-[var(--game)] bg-[var(--game)]/15 px-2 text-xs hover:bg-[var(--game)]/25 ${
            s < 0 ? 'rounded-r-md border-l-0' : end > days - 1 ? 'rounded-l-md border-r-0' : 'rounded-md'
          }`}
          style={{ gridColumn: `${cs + 1} / ${ce + 2}`, '--game': color } as CSSProperties}
        >
          {span >= 8 && (
            <em className="shrink-0 text-[11px] text-zinc-500 not-italic">
              {md(s0)} – {md(e0)}
            </em>
          )}
          <span className="truncate">
            {ver ? (
              <>
                <b className="mr-1 text-sm">{ver}</b>
                {e.title.slice(ver.length + 1)}
              </>
            ) : (
              e.title
            )}
          </span>
          {span >= 6 && (
            <span className="ml-auto shrink-0 rounded bg-white/70 px-1 text-[10px] text-zinc-600 dark:bg-black/40 dark:text-zinc-300">
              {TYPE_LABEL[e.type]}
            </span>
          )}
        </Tag>
      )}
    </li>
  )
}
