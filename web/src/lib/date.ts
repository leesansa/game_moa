// 날짜는 모두 한국 시간(KST) 기준 'YYYY-MM-DD' 문자열로 다룬다.
// 'YYYY-MM-DD'는 Date.parse가 UTC 자정으로 읽으므로 날짜 차이 계산이 시간대와 무관하다.
const DAY = 864e5
const KST = 9 * 36e5

export const kstDate = (iso: string) => new Date(Date.parse(iso) + KST).toISOString().slice(0, 10)
// 서버 컴포넌트는 요청마다 렌더되므로 요청 시각으로 쓴다
export const requestTime = () => Date.now()
export const todayKst = (now = Date.now()) => new Date(now + KST).toISOString().slice(0, 10)
export const addDays = (ymd: string, n: number) => new Date(Date.parse(ymd) + n * DAY).toISOString().slice(0, 10)
export const dayDiff = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY)
export const kstMidnight = (ymd: string) => `${ymd}T00:00:00+09:00`

// 월요일 0 ~ 일요일 6
export const weekday = (ymd: string) => (new Date(ymd).getUTCDay() + 6) % 7
// 그 날짜가 든 달의 1일
export const monthOf = (ymd: string) => `${ymd.slice(0, 7)}-01`
// 1일에서 n달 뒤의 1일
export const addMonths = (first: string, n: number) => new Date(Date.UTC(Number(first.slice(0, 4)), Number(first.slice(5, 7)) - 1 + n)).toISOString().slice(0, 10)

// 주소창의 값도 검사한다. 2000년대만 받아 엉뚱한 연도로 달력이 커지지 않게 한다
export const isYmd = (s: unknown): s is string =>
  typeof s === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))

// '12.03'
export const md = (ymd: string) => `${Number(ymd.slice(5, 7))}.${ymd.slice(8)}`

// '12.03 11:00' (KST). 0시 정각은 '12.03': 수집기가 시작 시각을 모를 때 0시로 저장한다
export const mdhm = (iso: string) => {
  const s = new Date(Date.parse(iso) + KST).toISOString()
  const hm = s.slice(11, 16)
  return md(s.slice(0, 10)) + (hm === '00:00' ? '' : ` ${hm}`)
}

// 종료까지 남은 시간: 24시간 안이면 시간 단위
export const remaining = (endIso: string, now = Date.now()) => {
  const ms = Date.parse(endIso) - now
  if (ms <= 0) return { text: '종료', urgent: false }
  if (ms < DAY) return { text: `${Math.ceil(ms / 36e5)}시간 남음`, urgent: true }
  return { text: `${Math.floor(ms / DAY)}일 남음`, urgent: false }
}

// 시작까지 남은 시간
export const untilStart = (startIso: string, now = Date.now()) => {
  const ms = Date.parse(startIso) - now
  return ms < DAY ? `${Math.max(1, Math.ceil(ms / 36e5))}시간 후 시작` : `${Math.floor(ms / DAY)}일 후 시작`
}
