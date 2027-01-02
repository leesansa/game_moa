import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Broadcasts, BroadcastsView } from '@/components/BroadcastsBoard'
import { SiteHeader } from '@/components/SiteHeader'
import { ThemeToggle } from '@/components/ThemeToggle'
import { getBroadcasts } from '@/lib/events'

export const metadata: Metadata = {
  title: '특별 방송 | 게임 모아',
  description: '서브컬쳐 게임의 공식 특별 방송 일정 모음',
}

// 방문할 때 서버가 그리지 않게 한다. 요청마다 달라지는 값을 쓰면 빌드가 실패한다.
export const ensureStatic = 'navigation'

export default async function Page() {
  const { at, ...data } = await getBroadcasts()
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12">
      <SiteHeader current="/broadcasts" />
      <main className="py-5 sm:py-8">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">특별 방송</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-muted">새 버전 소식이나 리딤코드가 나오는 공식 방송 일정입니다. 한국 시간 기준이며, 정확한 시각은 방송 안내를 확인해 주세요.</p>
        <Suspense fallback={<BroadcastsView {...data} now={at} asking="" />}>
          <Broadcasts {...data} />
        </Suspense>
      </main>
      <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line py-6 text-xs leading-5 text-muted">
        <p>게임 모아는 게임사와 관계없는 비공식 팬 사이트입니다. 게임 아이콘의 저작권은 각 게임사에 있습니다.</p>
        <ThemeToggle />
      </footer>
    </div>
  )
}

