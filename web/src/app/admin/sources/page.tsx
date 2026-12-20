import { Suspense } from 'react'
import { AdminNav } from '@/components/admin/AdminNav'
import { mdhm, requestTime } from '@/lib/date'
import { requireAdmin } from '@/lib/supabase'

export default function Page() {
  return (
    <>
      <AdminNav current="/admin/sources" />
      <Suspense fallback={<p role="status" className="text-sm text-muted">불러오는 중…</p>}><Sources /></Suspense>
    </>
  )
}

type Source = {
  id: number
  url: string
  interval_min: number
  last_success_at: string | null
  fail_count: number
  games: { name: string; is_active: boolean }
  crawl_runs: { new_posts: number; error: string | null }[]
}

async function Sources() {
  const sb = await requireAdmin()
  const { data, error } = await sb
    .from('sources')
    .select('id, url, interval_min, last_success_at, fail_count, games!inner(name, is_active), crawl_runs(new_posts, error)')
    .order('id')
    .order('started_at', { referencedTable: 'crawl_runs', ascending: false })
    .limit(1, { referencedTable: 'crawl_runs' })
  if (error) throw new Error(`sources 조회 실패: ${error.message}`)
  const now = requestTime()
  const state = (s: Source) => {
    if (!s.games.is_active) return ['꺼짐', 'text-muted']
    if (s.fail_count > 0) return [`${s.fail_count}회 연속 실패`, 'text-alert']
    // 주기의 두 배가 지나도록 성공이 없으면 멈춘 것으로 본다
    if (!s.last_success_at || now - Date.parse(s.last_success_at) > s.interval_min * 2 * 60_000) return ['멈춤', 'text-alert']
    return ['정상', 'text-accent']
  }
  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-muted">
        매일 오전 9시(한국 시간)에 모든 채널을 수집합니다. GitHub 사정으로 늦어질 수 있습니다.{' '}
        <a href="https://github.com/leesansa/game_moa/actions/workflows/collect.yml" target="_blank" rel="noreferrer" className="text-accent underline underline-offset-4">실행 기록과 수동 실행 (GitHub) ↗</a>
      </p>
      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-soft text-xs text-muted">
            <tr>{['게임', '상태', '마지막 성공', '최근 새 글', '최근 오류'].map((h) => <th key={h} scope="col" className="px-4 py-2 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(data as unknown as Source[]).map((s) => {
              const [text, tone] = state(s)
              const run = s.crawl_runs[0]
              return (
                <tr key={s.id}>
                  <td className="px-4 py-3"><b className="font-semibold">{s.games.name}</b><span className="block text-xs text-muted">{new URL(s.url).hostname}</span></td>
                  <td className={`px-4 py-3 font-semibold whitespace-nowrap ${tone}`}>{text}</td>
                  <td className="px-4 py-3 tabular-nums whitespace-nowrap">{s.last_success_at ? mdhm(s.last_success_at) : '없음'}</td>
                  <td className="px-4 py-3 tabular-nums">{run ? `${run.new_posts}건` : '–'}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-muted [overflow-wrap:anywhere]">{run?.error ?? '–'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
