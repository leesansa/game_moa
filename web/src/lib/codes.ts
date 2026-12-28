// 공식 교환 페이지. 코드를 붙여 열면 입력 칸이 채워진다.
const REDEEM: Record<string, string> = {
  genshin: 'https://genshin.hoyoverse.com/ko/gift?code=',
  hsr: 'https://hsr.hoyoverse.com/gift?code=',
  zzz: 'https://zenless.hoyoverse.com/redemption?code=',
}
// 공개 API로 자동 수집하는 게임. 나머지는 관리자가 후보를 확인해 올린다.
export const isAutoGame = (slug: string) => Object.hasOwn(REDEEM, slug)
export const redeemUrl = (slug: string, code: string) => (isAutoGame(slug) ? REDEEM[slug] + encodeURIComponent(code) : null)

// 출처의 보상은 영어라서 주요 재화만 게임 안 표기로 바꾼다. 모르는 이름은 영어 그대로 둔다.
const KO: Record<string, string> = { primogem: '원석', primogems: '원석', mora: '모라', 'stellar jade': '성옥', polychrome: '폴리크롬', denny: '데니' }

// "Primogem*60;Mora*10000" → "원석 ×60 · 모라 ×10,000". 문장으로 적힌 보상은 그대로 보여 준다.
export const rewardText = (raw: string) =>
  raw
    .split(';')
    .map((part) => {
      const [, name, count] = part.trim().match(/^"?(.*?)"?(?:\*([\d,]+))?$/)!
      const label = KO[name.toLowerCase()] ?? name
      return count ? `${label} ×${Number(count.replaceAll(',', '')).toLocaleString('en-US')}` : label
    })
    .filter(Boolean)
    .join(' · ')

type Dated = { game_id: number; expires_at: string | null }
// 캐시된 사이 만료된 코드를 뺀다
export const usable = <T extends Dated>(codes: T[], now: number) => codes.filter((c) => !c.expires_at || Date.parse(c.expires_at) > now)

// 만료일이 빠른 순서. 모르는 코드는 원래 순서대로 뒤에 둔다
export const byDeadline = <T extends Dated>(codes: T[]) => {
  const end = (c: T) => (c.expires_at ? Date.parse(c.expires_at) : Number.MAX_SAFE_INTEGER)
  return codes.toSorted((a, b) => end(a) - end(b))
}

// 마감이 가까운 코드를 먼저 고르고, 만료일을 모르는 코드는 한 게임이 자리를 다 차지하지 않게 게임마다 돌아가며 고른다 (codes는 최신순)
export function pickCodes<T extends Dated>(codes: T[], gameIds: number[], now: number, max: number): T[] {
  const alive = usable(codes, now).filter((c) => gameIds.includes(c.game_id))
  const dated = byDeadline(alive.filter((c) => c.expires_at))
  const queues = gameIds.map((id) => alive.filter((c) => c.game_id === id && !c.expires_at))
  const rounds = Math.max(0, ...queues.map((q) => q.length))
  const rest = Array.from({ length: rounds }, (_, i) => queues.flatMap((q) => q.slice(i, i + 1))).flat()
  return [...dated, ...rest].slice(0, max)
}
