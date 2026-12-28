'use server'
import { refresh, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { parseEvent, parseGame } from '@/lib/admin-form'
import { parseCandidates, parseCodeReview } from '@/lib/code-import'
import { requireAdmin, sessionClient } from '@/lib/supabase'

// values: 실패했을 때 입력하던 값을 되돌려 준다 (React가 액션 뒤에 폼을 비우므로)
export type FormState = { n: number; ok?: string; error?: string; values?: Record<string, string> }

const fields = (fd: FormData) => Object.fromEntries([...fd].filter((e): e is [string, string] => typeof e[1] === 'string'))

export async function login(prev: FormState, fd: FormData): Promise<FormState> {
  const { email = '', password = '' } = fields(fd)
  const sb = await sessionClient()
  const { error } = await sb.auth.signInWithPassword({ email, password })
  if (error) return { n: prev.n + 1, error: '이메일 또는 비밀번호가 맞지 않습니다.', values: { email } }
  redirect('/admin')
}

export async function logout() {
  const sb = await sessionClient()
  await sb.auth.signOut({ scope: 'local' })
  redirect('/admin/login')
}

// 일정 추가(id 없음)와 수정. intent가 published·rejected면 상태도 함께 바꾼다.
export async function saveEvent(prev: FormState, fd: FormData): Promise<FormState> {
  const sb = await requireAdmin()
  const values = fields(fd)
  const fail = (error: string): FormState => ({ n: prev.n + 1, error, values })
  const parsed = parseEvent(values)
  if (!parsed.ok) return fail(parsed.error)
  const updated_at = new Date().toISOString()

  if (!values.id) {
    // 직접 넣은 일정도 collected_title을 채워 수집기가 덮어쓰지 않게 한다
    const { error } = await sb.from('events').insert({ ...parsed.value, collected_title: parsed.value.title, status: 'published', updated_at })
    if (error) return fail(`저장하지 못했습니다: ${error.message}`)
    updateTag('events')
    return { n: prev.n + 1, ok: '일정을 추가했습니다.' }
  }

  const { data: old } = await sb.from('events').select('title, collected_title').eq('id', values.id).maybeSingle()
  if (!old) return fail('일정을 찾지 못했습니다.')
  const status = values.intent === 'published' || values.intent === 'rejected' ? { status: values.intent } : {}
  const { data: saved, error } = await sb
    .from('events')
    .update({ ...parsed.value, ...status, collected_title: old.collected_title ?? old.title, version: Number(values.version) + 1, updated_at })
    .eq('id', values.id)
    .eq('version', Number(values.version)) // 화면을 연 뒤 다른 곳에서 바뀌었으면 덮어쓰지 않는다
    .select('id')
    .maybeSingle()
  if (error) return fail(`저장하지 못했습니다: ${error.message}`)
  if (!saved) return fail('그사이 다른 곳에서 바뀐 일정입니다. 새로고침해 바뀐 내용을 확인한 뒤 다시 저장하세요.')
  updateTag('events')
  return { n: prev.n + 1, ok: '저장했습니다.' }
}

export async function saveGame(prev: FormState, fd: FormData): Promise<FormState> {
  const sb = await requireAdmin()
  const values = fields(fd)
  const fail = (error: string): FormState => ({ n: prev.n + 1, error, values })
  const parsed = parseGame(values)
  if (!parsed.ok) return fail(parsed.error)
  const { error } = values.id
    ? await sb.from('games').update(parsed.value).eq('id', values.id).select('id').single()
    : await sb.from('games').insert(parsed.value)
  if (error) return fail(error.code === '23505' ? '이미 있는 주소 이름입니다.' : `저장하지 못했습니다: ${error.message}`)
  updateTag('events')
  updateTag('codes')
  return { n: prev.n + 1, ok: values.id ? '저장했습니다.' : '게임을 추가했습니다.' }
}

// Duet이 정리한 표를 붙여 넣어 후보(draft)로 저장한다. 이미 있는 코드(게시·거절 포함)는 건드리지 않는다.
export async function importCodes(prev: FormState, fd: FormData): Promise<FormState> {
  const sb = await requireAdmin()
  const { text = '' } = fields(fd)
  const fail = (error: string): FormState => ({ n: prev.n + 1, error, values: { text } })
  const games = await sb.from('games').select('id, slug, name')
  if (games.error) return fail(`게임 목록을 읽지 못했습니다: ${games.error.message}`)
  const { rows, errors } = parseCandidates(text.slice(0, 50_000), games.data)
  const skipped = errors.length ? `\n읽지 못한 줄 ${errors.length}개\n${errors.slice(0, 10).join('\n')}` : ''
  if (!rows.length) return fail(`넣을 코드가 없습니다.${skipped}`)
  const { data, error } = await sb
    .from('redeem_codes')
    .upsert(rows.map((r) => ({ ...r, status: 'draft' })), { onConflict: 'game_id,code', ignoreDuplicates: true })
    .select('id')
  if (error) return fail(`저장하지 못했습니다: ${error.message}`)
  refresh()
  return { n: prev.n + 1, ok: `새 후보 ${data.length}개를 넣었습니다. 이미 있던 코드 ${rows.length - data.length}개는 그대로 두었습니다.${skipped}` }
}

export async function reviewCode(prev: FormState, fd: FormData): Promise<FormState> {
  const sb = await requireAdmin()
  const values = fields(fd)
  const fail = (error: string): FormState => ({ n: prev.n + 1, error, values })
  const parsed = parseCodeReview(values)
  if (!parsed.ok) return fail(parsed.error)
  const status = values.intent === 'published' || values.intent === 'rejected' ? { status: values.intent } : {}
  const { data, error } = await sb.from('redeem_codes').update({ ...parsed.value, ...status }).eq('id', values.id).select('id').maybeSingle()
  if (error) return fail(`저장하지 못했습니다: ${error.message}`)
  if (!data) return fail('코드를 찾지 못했습니다.')
  updateTag('codes')
  return { n: prev.n + 1, ok: '저장했습니다.' }
}
