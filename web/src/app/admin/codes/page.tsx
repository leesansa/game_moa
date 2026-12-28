import { Suspense } from 'react'
import Link from 'next/link'
import { AdminNav } from '@/components/admin/AdminNav'
import { CodeImportForm, CodeReviewForm } from '@/components/admin/forms'
import { CopyButton } from '@/components/CopyButton'
import { EmptyState, GameIcon } from '@/components/ScheduleUI'
import { duetPrompt } from '@/lib/code-import'
import { mdhm, requestTime } from '@/lib/date'
import { requireAdmin } from '@/lib/supabase'
import type { Game, RedeemCode } from '@/lib/types'

const TABS = [['draft', '확인 필요'], ['published', '게시 중'], ['rejected', '숨김']] as const
type Params = { [key: string]: string | string[] | undefined }
type Row = RedeemCode & { status: string; is_active: boolean }

export default function Page({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <>
      <AdminNav current="/admin/codes" />
      <Suspense fallback={<p role="status" className="text-sm text-muted">불러오는 중…</p>}><Codes searchParams={searchParams} /></Suspense>
    </>
  )
}

async function Codes({ searchParams }: { searchParams: Promise<Params> }) {
  const sb = await requireAdmin()
  const wanted = (await searchParams).status
  const status = TABS.find(([k]) => k === wanted)?.[0] ?? 'draft'
  const now = requestTime()
  // 게시 중에서는 만료됐거나 API 목록에서 사라져 사이트에 안 보이는 코드를 뺀다
  const filtered = (s: string) => {
    const query = sb.from('redeem_codes').select('id, game_id, code, rewards, source_url, expires_at, first_seen_at, last_seen_at, status, is_active', { count: 'exact' }).eq('status', s)
    return s === 'published' ? query.eq('is_active', true).or(`expires_at.is.null,expires_at.gt.${new Date(now).toISOString()}`) : query
  }
  const [gameRows, ...results] = await Promise.all([
    sb.from('games').select('id, slug, name, color, icon_url, is_active').order('sort'),
    ...TABS.map(([s]) => (s === status ? filtered(s).order('first_seen_at', { ascending: false }).order('id').limit(200) : filtered(s).limit(1))),
  ])
  if (gameRows.error) throw new Error(`games 조회 실패: ${gameRows.error.message}`)
  for (const r of results) if (r.error) throw new Error(`redeem_codes 조회 실패: ${r.error.message}`)
  const games = gameRows.data as (Game & { is_active: boolean })[]
  const rows = results[TABS.findIndex(([s]) => s === status)].data as Row[]
  const prompt = duetPrompt(games.filter((g) => g.is_active))

  return (
    <div className="space-y-5">
      <section className="space-y-3 rounded-xl border border-line bg-surface p-4">
        <p className="text-sm leading-6 text-muted">원신, 스타레일, 젠레스 존 제로는 자동으로 수집합니다. 나머지 게임은 Claude Duet이 찾은 표를 붙여 넣고, 출처를 열어 확인한 코드만 게시하세요.</p>
        <CodeImportForm />
      </section>
      <details className="rounded-xl border border-line bg-surface">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Duet에 등록할 지시문</summary>
        <div className="space-y-3 border-t border-line p-4">
          <p className="text-sm leading-6 text-muted">Claude Duet에 한 번만 보내면 됩니다. 게임을 추가하거나 끄면 바뀐 지시문을 다시 보내 주세요.</p>
          <CopyButton text={prompt} name="지시문" />
          <pre className="rounded-lg bg-soft p-3 text-xs leading-5 whitespace-pre-wrap [overflow-wrap:anywhere]">{prompt}</pre>
        </div>
      </details>

      <nav aria-label="리딤코드 상태" className="inline-flex rounded-lg border border-line bg-soft p-1">
        {TABS.map(([key, text], i) => (
          <Link key={key} href={`/admin/codes?status=${key}`} aria-current={key === status ? 'page' : undefined} className={`inline-flex min-h-9 items-center rounded-md px-3 text-xs font-semibold ${key === status ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>{text} {results[i].count}</Link>
        ))}
      </nav>

      {rows.length === 0 ? <EmptyState>{status === 'draft' ? '확인할 후보가 없습니다.' : '코드가 없습니다.'}</EmptyState> : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {rows.map((c) => {
            const g = games.find((x) => x.id === c.game_id)
            return (
              <li key={c.id} className="space-y-3 p-4">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {g && <GameIcon game={g} />}
                  <span className="text-xs text-muted">{g?.name}</span>
                  <span className="font-mono text-sm font-bold select-all [overflow-wrap:anywhere]">{c.code}</span>
                  <span className="text-xs tabular-nums text-muted">{mdhm(c.first_seen_at)} 추가</span>
                  {c.expires_at && Date.parse(c.expires_at) <= now && <span className="text-xs font-semibold text-alert">만료됨</span>}
                  {c.source_url
                    ? <a href={c.source_url} target="_blank" rel="noreferrer" className="ml-auto text-xs font-medium text-accent underline underline-offset-4">출처 열기 ({new URL(c.source_url).hostname}) ↗</a>
                    : <span className="ml-auto text-xs text-muted">자동 수집</span>}
                </div>
                <CodeReviewForm code={c} />
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
