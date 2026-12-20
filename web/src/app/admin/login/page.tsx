import { Suspense } from 'react'
import { LoginForm } from '@/components/admin/forms'

export default function Page({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  return (
    <div className="mx-auto mt-10 max-w-sm rounded-xl border border-line bg-surface p-6">
      <h1 className="mb-5 text-xl font-bold">관리자 로그인</h1>
      <Suspense><Denied searchParams={searchParams} /></Suspense>
      <LoginForm />
    </div>
  )
}

async function Denied({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  if (!(await searchParams).denied) return null
  return <p role="alert" className="mb-4 text-sm font-medium text-alert">이 계정에는 관리자 권한이 없습니다.</p>
}
