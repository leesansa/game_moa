import { Suspense } from 'react'
import { AdminNav } from '@/components/admin/AdminNav'
import { GameForm, type AdminGame } from '@/components/admin/forms'
import { GameIcon } from '@/components/ScheduleUI'
import { requireAdmin } from '@/lib/supabase'

export default function Page() {
  return (
    <>
      <AdminNav current="/admin/games" />
      <Suspense fallback={<p role="status" className="text-sm text-muted">불러오는 중…</p>}><Games /></Suspense>
    </>
  )
}

async function Games() {
  const sb = await requireAdmin()
  const { data, error } = await sb.from('games').select('id, slug, name, publisher, color, icon_url, timezone, sort, is_active').order('sort')
  if (error) throw new Error(`games 조회 실패: ${error.message}`)
  return (
    <div className="space-y-5">
      <details className="rounded-xl border border-line bg-surface">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">게임 추가</summary>
        <div className="space-y-4 border-t border-line p-4">
          <GameForm />
          <p className="text-xs leading-5 text-muted">추가한 게임에는 일정을 직접 넣을 수 있습니다. 자동으로 수집하려면 수집기에 그 게임의 공지를 읽는 코드를 만들어야 합니다.</p>
        </div>
      </details>
      <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
        {(data as AdminGame[]).map((g) => (
          <li key={g.id}>
            <details>
              <summary className="cursor-pointer px-4 py-3 text-sm">
                <span className="inline-flex items-center gap-2 align-middle">
                  <GameIcon game={g} /><b className="font-semibold">{g.name}</b><span className="text-xs text-muted">{g.publisher}</span>
                  {!g.is_active && <span className="text-xs text-alert">꺼짐</span>}
                </span>
              </summary>
              <div className="border-t border-line bg-soft/50 p-4"><GameForm game={g} /></div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  )
}
