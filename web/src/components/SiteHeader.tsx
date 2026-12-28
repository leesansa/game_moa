import Link from 'next/link'

export function SiteHeader({ current }: { current: '/calendar' | '/codes' }) {
  return (
    <header className="flex h-16 items-center justify-between border-b border-line sm:h-20">
      <Link href="/calendar" aria-label="게임 모아 일정 홈" className="flex items-center gap-3">
        <span aria-hidden="true" className="grid size-7 grid-cols-2 gap-1 text-accent"><span className="rounded-tl-lg bg-current" /><span className="rounded-tr-sm bg-current" /><span className="rounded-bl-sm bg-current" /><span className="rounded-br-lg border-2 border-current" /></span>
        <span className="text-xl font-extrabold tracking-tight">게임 모아<span className="ml-2 align-middle text-accent">.</span></span>
      </Link>
      <nav aria-label="주 메뉴" className="flex items-center gap-1 text-sm font-bold">
        {([['/calendar', '일정'], ['/codes', '리딤코드']] as const).map(([path, label]) => <Link key={path} href={path} aria-current={current === path ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-full px-3 transition-colors motion-reduce:transition-none sm:px-4 ${current === path ? 'text-accent' : 'text-muted hover:text-ink'}`}>{label}</Link>)}
      </nav>
    </header>
  )
}
