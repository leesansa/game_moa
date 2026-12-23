import { Suspense } from 'react'
import Link from 'next/link'
import { AdminNav } from '@/components/admin/AdminNav'
import { EventForm } from '@/components/admin/forms'
import { EmptyState, GameIcon, SourceLink, TypeBadge } from '@/components/ScheduleUI'
import { requestTime } from '@/lib/date'
import { kstInput } from '@/lib/admin-form'
import { showable } from '@/lib/image-hosts'
import { requireAdmin } from '@/lib/supabase'
import type { Game, GameEvent } from '@/lib/types'

const PAGE = 50
const TABS = [['draft', '확인 필요'], ['published', '게시 중'], ['rejected', '숨김']] as const
type Params = { [key: string]: string | string[] | undefined }
type Row = GameEvent & { status: string; confidence: number; collected_title: string | null }

export default function Page({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <>
      <AdminNav current="/admin" />
      <Suspense fallback={<p role="status" className="text-sm text-muted">불러오는 중…</p>}>
        <Events searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function Events({ searchParams }: { searchParams: Promise<Params> }) {
  const sb = await requireAdmin()
  const sp = await searchParams
  const one = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '')
  const status = TABS.find(([k]) => k === one('status'))?.[0] ?? 'draft'
  const game = one('game')
  const q = one('q').trim()
  const ended = one('ended') === '1'
  const noimg = one('noimg') === '1'
  const page = Math.max(1, Math.trunc(Number(one('page'))) || 1)
  const now = new Date(requestTime()).toISOString()

  const { data, error } = await sb.from('games').select('id, slug, name, color, icon_url').order('sort')
  if (error) throw new Error(`games 조회 실패: ${error.message}`)
  const games: Game[] = data
  const gameId = games.find((g) => g.slug === game)?.id

  const filtered = (s: string) => {
    let query = sb
      .from('events')
      .select('id, game_id, type, title, start_at, end_at, source_url, image_url, status, confidence, collected_title', { count: 'exact' })
      .eq('status', s)
    if (gameId) query = query.eq('game_id', gameId)
    if (q) query = query.ilike('title', `%${q.replace(/[\\%_]/g, '\\$&')}%`)
    if (noimg) query = query.is('image_url', null)
    if (!ended) query = query.gte('end_at', now)
    return query
  }
  // 현재 탭은 목록을, 나머지 탭은 개수만 쓴다
  const results = await Promise.all(
    TABS.map(([s]) => (s === status ? filtered(s).order('end_at').order('id').range((page - 1) * PAGE, page * PAGE - 1) : filtered(s).limit(1))),
  )
  for (const r of results) if (r.error) throw new Error(`events 조회 실패: ${r.error.message}`)
  const current = results[TABS.findIndex(([s]) => s === status)]
  const rows = current.data as Row[]
  const pages = Math.max(1, Math.ceil((current.count ?? 0) / PAGE))
  const href = (patch: Record<string, string>) =>
    `/admin?${new URLSearchParams(Object.entries({ status, game, q, ended: ended ? '1' : '', noimg: noimg ? '1' : '', ...patch }).filter(([, v]) => v))}`

  return (
    <div className="space-y-5">
      <details className="rounded-xl border border-line bg-surface">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">일정 직접 추가</summary>
        <div className="border-t border-line p-4"><EventForm games={games} /></div>
      </details>

      <div className="flex flex-wrap items-center gap-3">
        <nav aria-label="일정 상태" className="inline-flex rounded-lg border border-line bg-soft p-1">
          {TABS.map(([key, text], i) => (
            <Link key={key} href={href({ status: key })} aria-current={key === status ? 'page' : undefined} className={`inline-flex min-h-9 items-center rounded-md px-3 text-xs font-semibold ${key === status ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>{text} {results[i].count}</Link>
          ))}
        </nav>
        <form action="/admin" className="flex flex-1 flex-wrap items-center gap-2 text-sm">
          <input type="hidden" name="status" value={status} />
          <select name="game" defaultValue={game} aria-label="게임" className="min-h-10 rounded-lg border border-line bg-surface px-2">
            <option value="">모든 게임</option>
            {games.map((g) => <option key={g.id} value={g.slug}>{g.name}</option>)}
          </select>
          <input name="q" defaultValue={q} placeholder="제목 검색" aria-label="제목 검색" className="min-h-10 min-w-32 flex-1 rounded-lg border border-line bg-surface px-3" />
          <label className="inline-flex min-h-10 items-center gap-1.5 text-xs text-muted"><input type="checkbox" name="ended" value="1" defaultChecked={ended} className="accent-accent" />지난 일정 포함</label>
          <label className="inline-flex min-h-10 items-center gap-1.5 text-xs text-muted"><input type="checkbox" name="noimg" value="1" defaultChecked={noimg} className="accent-accent" />이미지 없는 일정만</label>
          <button className="min-h-10 rounded-lg border border-line bg-surface px-4 font-semibold hover:border-accent">찾기</button>
        </form>
      </div>

      {rows.length === 0 ? <EmptyState>조건에 맞는 일정이 없습니다.</EmptyState> : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {rows.map((e) => {
            const g = games.find((x) => x.id === e.game_id)
            return (
              <li key={e.id}>
                <details>
                  <summary className="cursor-pointer px-4 py-3">
                    <span className="inline-flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-x-2 gap-y-1 align-middle">
                      {g && <GameIcon game={g} />}
                      <span className="text-xs text-muted">{g?.name}</span>
                      <TypeBadge type={e.type} />
                      <span className="text-sm font-semibold [overflow-wrap:anywhere]">{e.title}</span>
                      <span className="text-xs tabular-nums text-muted">{kstInput(e.start_at).replace('T', ' ')} – {kstInput(e.end_at).replace('T', ' ')}</span>
                      {e.collected_title !== null ? <span className="text-[11px] text-accent">직접 수정함</span> : status === 'draft' && <span className="text-[11px] text-muted">신뢰도 {e.confidence.toFixed(2)}</span>}
                      {!showable(e.image_url) && <span className="text-[11px] text-muted">이미지 없음</span>}
                    </span>
                  </summary>
                  <div className="space-y-3 border-t border-line bg-soft/50 p-4">
                    <SourceLink event={e} />
                    <EventForm games={games} event={e} />
                  </div>
                </details>
              </li>
            )
          })}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label="쪽 이동" className="flex items-center justify-center gap-4 text-sm">
          {page > 1 && <Link href={href({ page: String(page - 1) })} className="underline">이전</Link>}
          <span className="text-muted">{page} / {pages}</span>
          {page < pages && <Link href={href({ page: String(page + 1) })} className="underline">다음</Link>}
        </nav>
      )}
    </div>
  )
}
