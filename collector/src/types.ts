export const EVENT_TYPES = ['update', 'banner', 'event', 'maintenance', 'broadcast', 'coupon'] as const
export type EventType = (typeof EVENT_TYPES)[number]

// 소스 종류와 상관없이 하나로 맞춘 원문
export type Post = {
  external_id: string
  title: string
  url: string
  published_at: string // ISO
  version: string // 수정 감지용 (수정 시각 등)
}

// 소스별 수집기: 공지 목록과 글 하나의 본문. 본문의 그림은 [그림:주소] 표시로 남긴다.
// estimated: 다른 나라 서버의 공지로 한국 일정을 짐작하는 소스. 제목 끝에 (예상)을 붙인다.
export type Parser = { list: (url: string) => Promise<Post[]>; body: (id: string) => Promise<string>; estimated?: boolean }

// 추출한 일정 (DB events 행이 되기 전)
export type Extracted = {
  type: EventType
  title: string
  start_at: string // ISO 8601, 시간대 포함
  end_at: string
  start_after_update: boolean // "업데이트 후 ~"처럼 시작이 점검 종료에 맞물린 경우
  update_day_known?: boolean // "12월 8일 점검 후"처럼 업데이트 날짜는 본문에 있는 경우
  image_url?: string | null // 공지에 실린 그 일정의 배너
  cover_url?: string | null // 일정만의 그림이 없을 때 쓰는 공지 대표 그림
  confidence: number
}

export type Source = {
  id: number
  game_id: number
  game_name: string
  timezone: string
  kind: string
  url: string
  parser_key: string
  fail_count: number
}
