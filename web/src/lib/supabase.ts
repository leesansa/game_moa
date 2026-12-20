import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'

// 로그인한 사람의 쿠키로 조회하는 클라이언트. publishable 키라서 할 수 있는 일은 DB의 RLS가 정한다.
export async function sessionClient() {
  const store = await cookies()
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options)
        } catch {
          // 서버 컴포넌트에서는 쿠키를 쓸 수 없다. 토큰 갱신은 proxy.ts가 한다.
        }
      },
    },
  })
}

// 관리자 화면과 저장 액션의 첫 줄에서 부른다
export async function requireAdmin() {
  await connection() // 로그인 만료 확인이 현재 시각을 쓰므로 미리 그리지 않고 요청마다 실행
  const sb = await sessionClient()
  const { data } = await sb.auth.getUser()
  if (!data.user) redirect('/admin/login')
  const { data: admin } = await sb.from('admins').select('user_id').eq('user_id', data.user.id).maybeSingle()
  if (!admin) redirect('/admin/login?denied=1')
  return sb
}
