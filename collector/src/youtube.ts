import { getJson, HEADERS } from './hoyolab.ts'
import type { Post } from './types.ts'

// 공지에 방송 예고가 없는 게임은 공식 유튜브 채널의 예약 생방송을 YouTube Data API로 읽는다 (무료 키, 소스마다 하루 2회 호출).
// 소스 주소는 채널의 업로드 목록이다: 채널 ID의 앞 두 글자 UC를 UU로 바꾼 것이 목록 ID다.
const VIDEOS = 'https://www.googleapis.com/youtube/v3/videos?part=snippet,liveStreamingDetails&id='
const KEEP = 30 * 864e5 // 끝난 방송도 사이트가 보여 주는 30일까지는 읽는다 (web/src/lib/broadcasts.ts의 PAST_DAYS)

type Video = {
  id: string
  snippet: { title: string; description?: string; publishedAt: string }
  liveStreamingDetails?: { scheduledStartTime?: string; actualStartTime?: string; scheduledEndTime?: string; actualEndTime?: string }
}
export type Broadcast = { post: Post; body: string; title: string; start_at: string; end_at: string }

// "『명조:워더링 웨이브』 4.0 버전 프리뷰 특별 방송", "새해 기념 특별 방송 | 승리의 여신 : 니케"에서 게임 이름을 떼고,
// "… 특별 방송이 12월 29일 저녁 20:30(KST)에 방송됩니다."는 방송 이름까지만 남긴다.
export const broadcastTitle = (title: string, game: string) => {
  const same = (t: string) => t.replace(/[\s:：]/g, '') === game.replace(/[\s:：]/g, '')
  return title
    .replace(/^\s*[「『《〈[]([^」』》〉\]]+)[」』》〉\]]\s*/, (all, name: string) => (same(name) ? '' : all))
    .replace(/\s*[|｜]\s*([^|｜]+)$/, (all, name: string) => (same(name) ? '' : all))
    .replace(/(방송)[이은을]\s.*$/, '$1')
    .trim()
}

// 제목에 "방송"이 있는 생방송만 고른다. 같은 채널의 뮤직비디오 최초 공개, 카운트다운, 행사장 중계는 뺀다.
export const parseVideos = (items: Video[], game: string, now = Date.now()): Broadcast[] =>
  items.flatMap(({ id, snippet, liveStreamingDetails: live }) => {
    // 실제 시작(actualStartTime)은 대기 화면을 켠 시각이라 예고보다 10여 분 이르다. 예고한 시각을 쓴다.
    const start = live?.scheduledStartTime ?? live?.actualStartTime
    if (!live || !start || !snippet.title.includes('방송')) return []
    const start_at = new Date(start).toISOString()
    // 종료 예정 시각은 거의 비어 있다. 2시간으로 보고, 끝난 뒤에는 실제 종료 시각으로 바뀐다.
    const end_at = new Date(live.actualEndTime ?? live.scheduledEndTime ?? Date.parse(start) + 2 * 36e5).toISOString()
    if (Date.parse(end_at) < now - KEEP) return []
    const post = { external_id: id, title: snippet.title, url: `https://www.youtube.com/watch?v=${id}`, published_at: snippet.publishedAt, version: `${start_at}~${end_at}` }
    return [{ post, body: snippet.description ?? '', title: broadcastTitle(snippet.title, game), start_at, end_at }]
  })

export async function fetchBroadcasts(url: string, game: string, key: string): Promise<Broadcast[]> {
  const init = { headers: { ...HEADERS, 'x-goog-api-key': key } } // 키를 주소에 넣으면 오류 기록에 남는다
  const list = await getJson(url, init)
  const ids = list.items.map((i: { contentDetails: { videoId: string } }) => i.contentDetails.videoId)
  return ids.length ? parseVideos((await getJson(VIDEOS + ids.join(','), init)).items, game) : []
}
