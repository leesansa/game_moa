import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = { title: '게임 모아 관리', robots: { index: false } }

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 sm:px-8">
      <header className="flex h-16 items-center border-b border-line">
        <Link href="/admin" className="text-lg font-extrabold tracking-tight">게임 모아 <span className="text-accent">관리</span></Link>
        <Link href="/calendar" className="ml-auto text-sm text-muted underline underline-offset-4 hover:text-ink">사이트 보기</Link>
      </header>
      <main className="py-6">{children}</main>
    </div>
  )
}
