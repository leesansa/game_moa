import Link from 'next/link'
import { pickCodes, rewardText } from '@/lib/codes'
import { mdhm } from '@/lib/date'
import { getCodes } from '@/lib/events'
import type { Game } from '@/lib/types'
import { CopyButton } from './CopyButton'
import { GameIcon } from './ScheduleUI'

export function AllCodesLink({ className = '' }: { className?: string }) {
  return (
    <Link href="/codes" className={`flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-accent px-5 text-lg font-extrabold text-paper hover:opacity-90 ${className}`}>
      리딤코드 전체보기 <span aria-hidden="true">→</span>
    </Link>
  )
}

// games: 상단 필터로 고른 관심 게임
export async function CodePanel({ games, now }: { games: Game[]; now: number }) {
  // 코드를 못 읽어도 일정은 보여야 하므로 여기서 멈춘다
  const data = await getCodes().catch((e) => { console.error(e); return null })
  const gameOf = new Map(games.map(game => [game.id, game]))
  const codes = data ? pickCodes(data.codes, [...gameOf.keys()], now, 6) : []
  return (
    <aside aria-labelledby="codes-heading" className="hidden space-y-4 xl:sticky xl:top-6 xl:block">
      <AllCodesLink />
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <h2 id="codes-heading" className="border-b border-line p-4 text-lg font-bold">리딤코드</h2>
        {codes.length ? <ul className="divide-y divide-line">{codes.map(code => {
          const game = gameOf.get(code.game_id)!
          return <li key={code.id} className="p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-muted"><GameIcon game={game} />{game.name}</p>
            <div className="mt-2 flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-sm font-bold select-all [overflow-wrap:anywhere]">{code.code}</p>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted [overflow-wrap:anywhere]">{rewardText(code.rewards) || '보상 정보 없음'}</p>
                {code.expires_at && <p className="text-xs leading-5 tabular-nums text-muted">{mdhm(code.expires_at)} 만료</p>}
              </div>
              <CopyButton text={code.code} />
            </div>
          </li>
        })}</ul> : <p className="p-4 text-sm leading-6 text-muted">{data ? '고른 게임에 지금 쓸 수 있는 코드가 없습니다.' : '리딤코드를 불러오지 못했습니다.'}</p>}
      </div>
    </aside>
  )
}
