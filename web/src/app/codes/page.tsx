import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Codes, CodesView } from '@/components/CodesBoard'
import { SiteHeader } from '@/components/SiteHeader'
import { ThemeToggle } from '@/components/ThemeToggle'
import { getCodes } from '@/lib/events'

export const metadata: Metadata = {
  title: '리딤코드 | 게임 모아',
  description: '서브컬쳐 게임에서 지금 쓸 수 있는 리딤코드 모음',
}

const external = 'text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent'

// 방문할 때 서버가 그리지 않게 한다. 요청마다 달라지는 값을 쓰면 빌드가 실패한다.
export const ensureStatic = 'navigation'

export default async function Page() {
  const { at, ...data } = await getCodes()
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-8 lg:px-12">
      <SiteHeader current="/codes" />
      <main className="py-5 sm:py-8">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">리딤코드</h1>
        <div className="mt-3 max-w-3xl space-y-1 text-sm leading-6 text-muted">
          <p>지금 쓸 수 있는 것으로 확인한 코드만 보여 줍니다. 만료일을 알 수 없는 코드가 많으니 되도록 빨리 사용하세요.</p>
          <p>원신, 붕괴: 스타레일, 젠레스 존 제로는 비공식 공개 API <a href="https://github.com/seriaati/hoyo-codes" target="_blank" rel="noreferrer" className={external}>hoyo-codes ↗</a>를 매일 한 번 읽고, 다른 게임은 운영자가 출처를 확인해 올립니다. 서버(지역)에 따라 쓸 수 없거나 이미 만료된 코드가 있을 수 있습니다.</p>
        </div>
        <Suspense fallback={<CodesView {...data} now={at} asking="" deadline={false} />}>
          <Codes {...data} />
        </Suspense>
      </main>
      <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line py-6 text-xs leading-5 text-muted">
        <p>게임 모아는 게임사와 관계없는 비공식 팬 사이트입니다. 게임 아이콘의 저작권은 각 게임사에 있습니다.</p>
        <ThemeToggle />
      </footer>
    </div>
  )
}

