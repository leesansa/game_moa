'use client'
import { useSyncExternalStore } from 'react'
import { mdhm } from '@/lib/date'
import type { Game, GameEvent } from '@/lib/types'
import { EventStatus, GameIcon, SourceLink, TypeBadge } from './ScheduleUI'

// 관심 게임은 로그인 없이 이 브라우저에만 저장한다 (게임 slug를 쉼표로 이은 값)
const KEY = 'game-moa:favorites'
// 저장소를 막은 브라우저에서는 이 값으로 화면을 닫을 때까지만 기억한다
let memory = ''
const read = () => {
  try { return localStorage.getItem(KEY) ?? '' } catch { return memory }
}
const write = (value: string) => {
  memory = value
  try { localStorage.setItem(KEY, value) } catch {}
  window.dispatchEvent(new Event('storage')) // 같은 탭에는 storage 이벤트가 오지 않는다
}
const subscribe = (onChange: () => void) => {
  window.addEventListener('storage', onChange)
  return () => window.removeEventListener('storage', onChange)
}

// events: 진행 중인 일정 (종료 빠른 순)
export function DeadlinePanel({ games, events, now }: { games: Game[]; events: GameEvent[]; now: number }) {
  const saved = useSyncExternalStore(subscribe, read, () => '')
  const picked = saved.split(',').filter(slug => games.some(game => game.slug === slug))
  const gameOf = new Map(games.map(game => [game.id, game]))
  const shown = events.filter(event => !picked.length || picked.includes(gameOf.get(event.game_id)?.slug ?? ''))
  const toggle = (slug: string) => write((picked.includes(slug) ? picked.filter(s => s !== slug) : [...picked, slug]).join(','))

  return (
    <aside aria-labelledby="deadline-heading" className="hidden overflow-hidden rounded-2xl border border-line bg-surface xl:sticky xl:top-6 xl:block">
      <div className="border-b border-line p-4">
        <h2 id="deadline-heading" className="text-lg font-bold">마감 가까운 일정</h2>
        <div className="mt-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-muted">{picked.length ? `관심 게임 ${picked.length}개` : '관심 게임을 눌러 고르세요'}</p>
          {!!picked.length && <button type="button" onClick={() => write('')} className="cursor-pointer text-sm text-accent underline underline-offset-4">모두 보기</button>}
        </div>
        <div role="group" aria-label="관심 게임" className="mt-2 grid grid-cols-5 gap-2">
          {games.map(game => {
            const on = picked.includes(game.slug)
            return <button key={game.id} type="button" aria-pressed={on} aria-label={game.name} title={game.name} onClick={() => toggle(game.slug)} className={`relative grid cursor-pointer place-items-center rounded-xl p-0.5 ring-2 transition motion-reduce:transition-none ${on ? 'ring-accent' : `ring-transparent hover:ring-line ${picked.length ? 'opacity-45 hover:opacity-100' : ''}`}`}>
              <GameIcon game={game} className="size-10" />
              {on && <span aria-hidden="true" className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-accent text-[10px] font-bold text-paper">✓</span>}
            </button>
          })}
        </div>
      </div>
      {shown.length ? <ul className="divide-y divide-line">{shown.slice(0, 5).map(event => {
        const game = gameOf.get(event.game_id)
        return <li key={event.id} className="flex gap-3 p-4">
          {game && <GameIcon game={game} className="size-9" />}
          <div className="min-w-0 flex-1">
            <EventStatus event={event} now={now} />
            <h3 className="mt-1 text-sm leading-5 font-semibold [overflow-wrap:anywhere]">{event.title}</h3>
            <p className="mt-1 text-xs tabular-nums text-muted">{mdhm(event.end_at)} 종료</p>
            <div className="mt-1 flex items-center justify-between"><TypeBadge type={event.type} /><SourceLink event={event} /></div>
          </div>
        </li>
      })}</ul> : <p className="p-4 text-sm leading-6 text-muted">{picked.length ? '고른 게임에 진행 중인 일정이 없습니다.' : '진행 중인 일정이 없습니다.'}</p>}
    </aside>
  )
}
