import Link from 'next/link'
import { logout } from '@/app/admin/actions'

const TABS = [['/admin', '일정'], ['/admin/codes', '리딤코드'], ['/admin/games', '게임'], ['/admin/sources', '수집 상태']] as const

export function AdminNav({ current }: { current: (typeof TABS)[number][0] }) {
  return (
    <nav aria-label="관리 메뉴" className="mb-6 flex flex-wrap items-center gap-1">
      {TABS.map(([href, text]) => (
        <Link key={href} href={href} aria-current={href === current ? 'page' : undefined} className={`inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold sm:px-4 ${href === current ? 'bg-accent-soft text-accent' : 'text-muted hover:text-ink'}`}>{text}</Link>
      ))}
      <form action={logout} className="ml-auto">
        <button className="min-h-10 px-2 text-sm text-muted underline underline-offset-4 hover:text-ink">로그아웃</button>
      </form>
    </nav>
  )
}
