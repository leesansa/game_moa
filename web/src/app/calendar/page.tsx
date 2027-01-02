import { Suspense } from 'react'
import { Board, BoardView } from '@/components/ScheduleBoard'
import { SiteHeader } from '@/components/SiteHeader'
import { ThemeToggle } from '@/components/ThemeToggle'
import { getBoardData, getCodes } from '@/lib/events'

// 방문할 때 서버가 그리지 않게 한다. 요청마다 달라지는 값을 쓰면 빌드가 실패한다.
export const ensureStatic = 'navigation'

export default async function Page() {
  const [{ at, ...board }, { codes }] = await Promise.all([getBoardData(), getCodes()])
  const isSample = !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  const data = { ...board, codes, isSample }
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12">
      <a href="#schedule" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:z-50 focus:rounded focus:bg-surface focus:p-3">일정으로 건너뛰기</a>
      <SiteHeader current="/calendar" />
      <main id="schedule" className="py-5 sm:py-8">
        <Suspense fallback={<BoardView {...data} now={at} params={{}} favorites="" />}>
          <Board {...data} />
        </Suspense>
      </main>
      <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line py-6 text-xs leading-5 text-muted">
        <div className="space-y-1">
          <p>게임 모아는 게임사와 관계없는 비공식 팬 사이트입니다. 게임 아이콘과 일러스트의 저작권은 각 게임사에 있습니다.</p>
          <p>일정은 변경될 수 있습니다. 정확한 내용은 원문을 확인해 주세요.</p>
        </div>
        <ThemeToggle />
      </footer>
    </div>
  )
}

