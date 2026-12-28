import { addDays, kstMidnight } from './date'
import type { Game, GameEvent, EventType, RedeemCode } from './types'

// Supabase 키가 없을 때만 쓰는 예시 데이터 (supabase/seed.sql과 같은 게임·비슷한 일정).
// 표시 범위 첫날(from) 기준 상대 날짜라 어느 주를 열어도 보인다.
const games: Game[] = [
  { id: 1, slug: 'genshin', name: '원신', color: '#3b82f6', icon_url: null },
  { id: 2, slug: 'hsr', name: '붕괴: 스타레일', color: '#8b5cf6', icon_url: null },
  { id: 4, slug: 'wuwa', name: '명조: 워더링 웨이브', color: '#14b8a6', icon_url: null },
  { id: 5, slug: 'bluearchive', name: '블루 아카이브', color: '#0ea5e9', icon_url: null },
  { id: 6, slug: 'nikke', name: '승리의 여신: 니케', color: '#ef4444', icon_url: null },
]

const rows: [number, EventType, string, number, string, number, string][] = [
  // game_id, type, title, 시작일(from+n), 시작 시각, 종료일(from+n), 종료 시각
  [1, 'banner', '한정 픽업 기원 (예시)', 0, '11:00', 14, '17:59'],
  [1, 'event', '시즌 이벤트 (예시)', 3, '10:00', 17, '03:59'],
  [2, 'maintenance', '버전 업데이트 점검 (예시)', 9, '06:00', 9, '11:00'],
  [2, 'banner', '캐릭터 이벤트 워프 (예시)', 9, '12:00', 30, '14:59'],
  [4, 'update', '3.8 업데이트 (예시)', -5, '10:00', 36, '09:59'],
  [4, 'broadcast', '특별 방송 (예시)', 6, '20:00', 6, '21:00'],
  [5, 'event', '스토리 이벤트 (예시)', -3, '11:00', 5, '03:59'],
  [6, 'banner', '픽업 모집 (예시)', 7, '05:00', 21, '04:59'],
]

export function sampleData(from: string): { games: Game[]; events: GameEvent[] } {
  const at = (n: number, hm: string) => kstMidnight(addDays(from, n)).replace('00:00', hm)
  const events = rows.map(([game_id, type, title, s, sh, e, eh], i) => ({
    id: i + 1,
    game_id,
    type,
    title,
    start_at: at(s, sh),
    end_at: at(e, eh),
    source_url: null,
    image_url: null,
  }))
  return { games, events }
}

export function sampleCodes(): { games: Game[]; codes: RedeemCode[] } {
  const seen = { source_url: null, expires_at: null, first_seen_at: '2026-12-28T00:00:00Z', last_seen_at: '2026-12-28T00:00:00Z' }
  return {
    games,
    codes: [
      { id: 1, game_id: 1, code: 'SAMPLECODE1', rewards: 'Primogem*60;Mora*10000', ...seen },
      { id: 2, game_id: 1, code: 'SAMPLECODE2', rewards: '', ...seen },
      { id: 3, game_id: 2, code: 'SAMPLECODE3', rewards: '60 stellar jade and one fuel', ...seen },
      { id: 4, game_id: 6, code: 'SAMPLECODE4', rewards: '쥬얼 ×300', ...seen, source_url: 'https://example.com/', expires_at: '2099-12-31T14:59:00Z' },
    ],
  }
}
