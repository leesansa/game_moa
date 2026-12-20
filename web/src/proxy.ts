import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// 만료된 로그인 토큰을 갱신해 쿠키에 다시 쓴다. 권한 확인은 여기가 아니라 requireAdmin과 DB의 RLS가 한다.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        for (const { name, value } of list) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of list) response.cookies.set(name, value, options)
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value)
      },
    },
  })
  await sb.auth.getClaims()
  return response
}

export const config = { matcher: '/admin/:path*' }
