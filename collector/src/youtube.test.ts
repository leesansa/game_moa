import { test } from 'node:test'
import assert from 'node:assert/strict'
import { broadcastTitle, parseVideos } from './youtube.ts'

test('유튜브 방송 제목에서 게임 이름과 안내 문장을 뗀다', () => {
  assert.equal(broadcastTitle('『명조:워더링 웨이브』 4.0 버전 프리뷰 특별 방송', '명조: 워더링 웨이브'), '4.0 버전 프리뷰 특별 방송')
  assert.equal(broadcastTitle('새해 기념 특별 방송 | 승리의 여신 : 니케', '승리의 여신: 니케'), '새해 기념 특별 방송')
  assert.equal(broadcastTitle('「명일방주: 엔드필드」 기념의 축제 & 2.0버전 미리보기 특별 방송이 12월 29일 저녁 20:30(KST)에 방송됩니다.', '명일방주: 엔드필드'), '기념의 축제 & 2.0버전 미리보기 특별 방송')
  assert.equal(broadcastTitle('「봄날의 새벽」 버전 미리보기 특별 방송', '명일방주: 엔드필드'), '「봄날의 새벽」 버전 미리보기 특별 방송')
  assert.equal(broadcastTitle('명일방주 런칭 6.5주년 특별 방송', '명일방주'), '명일방주 런칭 6.5주년 특별 방송')
})

test('예약 · 진행 · 최근에 끝난 방송만 고른다', () => {
  const v = (id: string, title: string, liveStreamingDetails?: object) => ({ id, snippet: { title, publishedAt: '2026-12-20T00:00:00Z' }, liveStreamingDetails })
  const got = parseVideos([
    v('up', '특별 방송', { scheduledStartTime: '2026-12-30T11:00:00Z' }),
    v('done', '기념 방송', { scheduledStartTime: '2026-12-20T11:00:00Z', actualStartTime: '2026-12-20T11:01:00Z', actualEndTime: '2026-12-20T12:10:00Z' }),
    v('old', '여름 특별 방송', { actualStartTime: '2026-07-01T11:00:00Z', actualEndTime: '2026-07-01T12:00:00Z' }),
    v('mv', '기념 OST MV', { scheduledStartTime: '2026-12-30T11:00:00Z' }),
    v('clip', '특별 방송 하이라이트'),
  ], '명일방주', Date.parse('2026-12-29T00:00:00Z'))
  assert.deepEqual(got.map((b) => [b.post.external_id, b.start_at, b.end_at]), [
    ['up', '2026-12-30T11:00:00.000Z', '2026-12-30T13:00:00.000Z'],
    ['done', '2026-12-20T11:01:00.000Z', '2026-12-20T12:10:00.000Z'],
  ])
})
