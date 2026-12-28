export type EventType = 'update' | 'banner' | 'event' | 'maintenance' | 'broadcast' | 'coupon'

export const TYPE_LABEL: Record<EventType, string> = {
  update: '업데이트',
  banner: '픽업',
  event: '이벤트',
  maintenance: '점검',
  broadcast: '방송',
  coupon: '쿠폰',
}

// 관심 게임을 기억하는 쿠키 이름
export const FAVORITES = 'game-moa-games'

export type Game = { id: number; slug: string; name: string; color: string; icon_url: string | null }

export type GameEvent = {
  id: number
  game_id: number
  type: EventType
  title: string
  start_at: string
  end_at: string
  source_url: string | null
  image_url: string | null
}

export type RedeemCode = { id: number; game_id: number; code: string; rewards: string; source_url: string | null; expires_at: string | null; first_seen_at: string; last_seen_at: string }
