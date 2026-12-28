'use client'
import { useActionState } from 'react'
import { importCodes, login, reviewCode, saveEvent, saveGame, type FormState } from '@/app/admin/actions'
import { kstInput, TIMEZONES } from '@/lib/admin-form'
import { TYPE_LABEL, type Game, type GameEvent, type RedeemCode } from '@/lib/types'

const input = 'mt-1 block w-full min-h-10 rounded-lg border border-line bg-surface px-3 text-sm font-normal text-ink'
const label = 'block text-xs font-semibold text-muted'
const button = 'inline-flex min-h-10 items-center rounded-lg border px-4 text-sm font-semibold disabled:opacity-50'
const primary = `${button} border-accent bg-accent text-paper`
const plain = `${button} border-line bg-surface text-ink hover:border-accent`
const start: FormState = { n: 0 }

function Message({ state }: { state: FormState }) {
  return <p role="status" className={`text-sm font-medium whitespace-pre-line [overflow-wrap:anywhere] ${state.error ? 'text-alert' : 'text-accent'}`}>{state.error ?? state.ok}</p>
}

// 폼의 key={state.n}: 저장할 때마다 새로 그려, 성공하면 저장된 값으로 실패하면 입력하던 값으로 채운다
export function LoginForm() {
  const [state, action, pending] = useActionState(login, start)
  return (
    <form key={state.n} action={action} className="space-y-4">
      <label className={label}>이메일<input name="email" type="email" required autoComplete="username" defaultValue={state.values?.email} className={input} /></label>
      <label className={label}>비밀번호<input name="password" type="password" required autoComplete="current-password" className={input} /></label>
      <button disabled={pending} className={`${primary} w-full justify-center`}>{pending ? '확인 중…' : '로그인'}</button>
      <Message state={state} />
    </form>
  )
}

export function EventForm({ games, event }: { games: Game[]; event?: GameEvent & { status: string; version: number } }) {
  const [state, action, pending] = useActionState(saveEvent, start)
  const v = state.values ?? (event && {
    title: event.title,
    game_id: String(event.game_id),
    type: event.type,
    start_at: kstInput(event.start_at),
    end_at: kstInput(event.end_at),
    source_url: event.source_url ?? '',
    image_url: event.image_url ?? '',
  })
  return (
    <form key={state.n} action={action} className="grid gap-4 sm:grid-cols-2">
      {event && <input type="hidden" name="id" value={event.id} />}
      {event && <input type="hidden" name="version" value={event.version} />}
      <label className={`${label} sm:col-span-2`}>제목<input name="title" required maxLength={100} defaultValue={v?.title} className={input} /></label>
      <label className={label}>게임
        <select name="game_id" required defaultValue={v?.game_id ?? ''} className={input}>
          <option value="" disabled>고르기</option>
          {games.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </label>
      <label className={label}>종류
        <select name="type" required defaultValue={v?.type ?? 'event'} className={input}>
          {Object.entries(TYPE_LABEL).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select>
      </label>
      <label className={label}>시작 (한국 시간, 0시면 날짜만 표시)<input name="start_at" type="datetime-local" required defaultValue={v?.start_at} className={input} /></label>
      <label className={label}>종료 (한국 시간)<input name="end_at" type="datetime-local" required defaultValue={v?.end_at} className={input} /></label>
      <label className={`${label} sm:col-span-2`}>원문 주소 (선택)<input name="source_url" type="url" defaultValue={v?.source_url} className={input} /></label>
      <label className={`${label} sm:col-span-2`}>일러스트 주소 (선택, 공식 채널·유튜브 썸네일·네이버 라운지 이미지)<input name="image_url" type="url" defaultValue={v?.image_url} className={input} /></label>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        {!event && <button disabled={pending} className={primary}>추가하고 게시</button>}
        {event && <button name="intent" value="save" disabled={pending} className={event.status === 'published' ? primary : plain}>저장</button>}
        {event && event.status !== 'published' && <button name="intent" value="published" disabled={pending} className={primary}>저장하고 게시</button>}
        {event && event.status !== 'rejected' && <button name="intent" value="rejected" disabled={pending} className={plain}>사이트에서 숨기기</button>}
        <Message state={state} />
      </div>
    </form>
  )
}

export type AdminGame = Game & { publisher: string; timezone: string; sort: number; is_active: boolean }

export function GameForm({ game }: { game?: AdminGame }) {
  const [state, action, pending] = useActionState(saveGame, start)
  const v = state.values
  return (
    <form key={state.n} action={action} className="grid gap-4 sm:grid-cols-3">
      {game && <input type="hidden" name="id" value={game.id} />}
      <label className={label}>게임 이름<input name="name" required maxLength={40} defaultValue={v?.name ?? game?.name} className={input} /></label>
      <label className={label}>게임사<input name="publisher" required maxLength={40} defaultValue={v?.publisher ?? game?.publisher} className={input} /></label>
      <label className={label}>주소 이름 (영문 소문자·숫자·-)<input name="slug" required maxLength={30} defaultValue={v?.slug ?? game?.slug} className={input} /></label>
      <label className={label}>색<input name="color" type="color" defaultValue={v?.color ?? game?.color ?? '#64748b'} className={`${input} p-1`} /></label>
      <label className={label}>아이콘 주소 (Google Play 이미지)<input name="icon_url" type="url" defaultValue={v?.icon_url ?? game?.icon_url ?? ''} className={input} /></label>
      <label className={label}>표시 순서<input name="sort" type="number" step="1" defaultValue={v?.sort ?? game?.sort ?? 0} className={input} /></label>
      <label className={label}>공지의 서버 시간대
        <select name="timezone" defaultValue={v?.timezone ?? game?.timezone ?? 'Asia/Seoul'} className={input}>
          {TIMEZONES.map((t) => <option key={t} value={t}>{t === 'Asia/Seoul' ? '한국 (UTC+9)' : '중국 (UTC+8)'}</option>)}
        </select>
      </label>
      <label className="flex min-h-10 items-center gap-2 text-sm sm:col-span-3">
        <input name="is_active" type="checkbox" defaultChecked={v ? v.is_active === 'on' : (game?.is_active ?? true)} className="size-4 accent-accent" />사이트에 표시하고 수집하기
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <button disabled={pending} className={primary}>{game ? '저장' : '게임 추가'}</button>
        <Message state={state} />
      </div>
    </form>
  )
}

export function CodeImportForm() {
  const [state, action, pending] = useActionState(importCodes, start)
  return (
    <form key={state.n} action={action} className="space-y-3">
      <label className={label}>Duet이 정리한 표
        <textarea name="text" required rows={6} defaultValue={state.values?.text} placeholder="| 게임 | 코드 | 보상 | 만료일 | 출처 |" className={`${input} py-2 font-mono`} />
      </label>
      <button disabled={pending} className={primary}>{pending ? '넣는 중…' : '후보로 넣기'}</button>
      <Message state={state} />
    </form>
  )
}

export function CodeReviewForm({ code }: { code: RedeemCode & { status: string } }) {
  const [state, action, pending] = useActionState(reviewCode, start)
  const v = state.values ?? { rewards: code.rewards, expires_at: code.expires_at ? kstInput(code.expires_at) : '' }
  return (
    <form key={state.n} action={action} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
      <input type="hidden" name="id" value={code.id} />
      <label className={label}>보상<input name="rewards" maxLength={200} defaultValue={v.rewards} className={input} /></label>
      <label className={label}>만료 (한국 시간, 모르면 비움)<input name="expires_at" type="datetime-local" defaultValue={v.expires_at} className={input} /></label>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        {code.status !== 'published' && <button name="intent" value="published" disabled={pending} className={primary}>게시</button>}
        {code.status === 'published' && <button name="intent" value="save" disabled={pending} className={primary}>저장</button>}
        {code.status !== 'rejected' && <button name="intent" value="rejected" disabled={pending} className={plain}>{code.status === 'published' ? '사이트에서 숨기기' : '거절'}</button>}
        <Message state={state} />
      </div>
    </form>
  )
}
