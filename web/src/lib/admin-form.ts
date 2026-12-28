import { showable } from './image-hosts.ts'
import { TYPE_LABEL, type EventType } from './types.ts'

type Fields = Record<string, string>
const fail = (error: string) => ({ ok: false, error }) as const

// 'YYYY-MM-DDTHH:mm' (datetime-local 입력값) ↔ ISO. 입력은 항상 한국 시간.
export const kstInput = (iso: string) => new Date(Date.parse(iso) + 9 * 36e5).toISOString().slice(0, 16)
// 2월 31일처럼 없는 날짜는 Date가 다음 달로 넘기므로 되돌려 비교한다
export const fromKst = (s = '') => {
  const ms = Date.parse(`${s}:00Z`)
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) && !Number.isNaN(ms) && new Date(ms).toISOString().startsWith(s) ? `${s}:00+09:00` : null
}

const image = (s = '') => {
  const url = s.trim() || null
  return url === null || showable(url) ? { url } : fail('그림 주소는 공식 채널의 https:// 이미지 주소만 쓸 수 있습니다.')
}

export function parseEvent(f: Fields) {
  const game_id = Number(f.game_id)
  const title = (f.title ?? '').trim()
  const start_at = fromKst(f.start_at)
  const end_at = fromKst(f.end_at)
  const source_url = (f.source_url ?? '').trim() || null
  if (!Number.isInteger(game_id) || game_id <= 0) return fail('게임을 골라 주세요.')
  if (!Object.hasOwn(TYPE_LABEL, f.type ?? '')) return fail('종류를 골라 주세요.')
  if (!title || title.length > 100) return fail('제목은 1~100자로 적어 주세요.')
  if (!start_at || !end_at) return fail('시작과 종료 시각을 모두 입력해 주세요.')
  if (Date.parse(end_at) < Date.parse(start_at)) return fail('종료가 시작보다 빠릅니다.')
  // 사이트에서 링크로 열리므로 javascript: 같은 주소는 받지 않는다
  if (source_url && !/^https?:\/\/\S+$/.test(source_url)) return fail('원문 주소는 http:// 또는 https://로 시작해야 합니다.')
  const img = image(f.image_url)
  if ('error' in img) return img
  return { ok: true, value: { game_id, type: f.type as EventType, title, start_at, end_at, source_url, image_url: img.url } } as const
}

export const TIMEZONES = ['Asia/Seoul', 'Asia/Shanghai'] as const

export function parseGame(f: Fields) {
  const slug = (f.slug ?? '').trim()
  const name = (f.name ?? '').trim()
  const publisher = (f.publisher ?? '').trim()
  const sort = Number(f.sort || 0)
  if (!/^[a-z0-9-]{1,30}$/.test(slug)) return fail('주소 이름은 영문 소문자, 숫자, -만 30자까지 쓸 수 있습니다.')
  if (!name || name.length > 40) return fail('게임 이름은 1~40자로 적어 주세요.')
  if (!publisher || publisher.length > 40) return fail('게임사는 1~40자로 적어 주세요.')
  if (!/^#[0-9a-f]{6}$/i.test(f.color ?? '')) return fail('색은 #rrggbb 형식이어야 합니다.')
  if (!Number.isInteger(sort)) return fail('순서는 정수로 적어 주세요.')
  if (!(TIMEZONES as readonly string[]).includes(f.timezone ?? '')) return fail('서버 시간대를 골라 주세요.')
  const icon = image(f.icon_url)
  if ('error' in icon) return icon
  return { ok: true, value: { slug, name, publisher, color: f.color, icon_url: icon.url, sort, timezone: f.timezone, is_active: f.is_active === 'on' } } as const
}
