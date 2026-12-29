type Timed = { start_at: string; end_at: string }

// 지난 방송을 보여 주는 기간(일)
export const PAST_DAYS = 30

// 공식 방송을 모으는 게임. 바꾸면 collector/src/validate.ts의 같은 목록도 고친다.
export const BROADCAST_GAMES = ['genshin', 'hsr', 'zzz', 'endfield', 'wuwa', 'nikke', 'arknights']

// 진행 중이거나 앞으로 할 방송(open)은 다음 시각(진행 중이면 종료, 예정이면 시작)이 가까운 순서,
// 끝난 방송(ended)은 최근에 끝난 순서. 며칠씩 이어지는 드롭스가 곧 시작할 방송을 가리지 않는다.
export function splitBroadcasts<T extends Timed>(events: T[], now: number): { open: T[]; ended: T[] } {
  const start = (e: T) => Date.parse(e.start_at)
  const end = (e: T) => Date.parse(e.end_at)
  const next = (e: T) => (start(e) > now ? start(e) : end(e))
  return {
    open: events.filter((e) => end(e) > now).toSorted((a, b) => next(a) - next(b)),
    ended: events.filter((e) => end(e) <= now).toSorted((a, b) => end(b) - end(a)),
  }
}
