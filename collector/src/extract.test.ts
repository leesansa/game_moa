import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clean, cleanTitle, extractByRules, isScheduleTitle, normalizeTimes, offsetOf } from './extract.ts'
import { check, resolveAfterUpdate } from './validate.ts'
import { cafeDate, parseCafeBody, parseCafeList } from './sites.ts'
import type { Extracted } from './types.ts'

const PUB = '2026-12-10T03:00:00Z'

test('제목 분류', () => {
  assert.equal(isScheduleTitle('4.7 버전 이벤트 워프 (1)'), true)
  assert.equal(isScheduleTitle('7.2 버전 업데이트 점검 예고'), true)
  assert.equal(isScheduleTitle('피싱 사이트를 주의해 주세요'), false)
  assert.equal(isScheduleTitle('7.2 버전 발견한 오류 & 업데이트 공지'), false)
})

test('시간대 오프셋', () => {
  assert.equal(offsetOf('Asia/Shanghai'), '+08:00')
  assert.equal(offsetOf('Asia/Seoul'), '+09:00')
  assert.equal(offsetOf('UTC'), '+00:00')
})

test('규칙 추출: 날짜 범위', () => {
  const body = '이벤트 기간: 2026/11/24 10:00 ~ 2026/12/15 03:59 (서버 시간)\n보상 안내'
  const [e] = extractByRules('「별빛」 이벤트', body, '+08:00', PUB)
  assert.equal(e.type, 'event')
  assert.equal(e.start_at, '2026-11-24T10:00:00+08:00')
  assert.equal(e.end_at, '2026-12-15T03:59:00+08:00')
  assert.equal(e.confidence, 0.6)
})

test('규칙 추출: (한국 시간) 표기는 +09:00', () => {
  const [e] = extractByRules('이벤트', '2026/11/24 10:00 ~ 2026/12/15 03:59 (한국 시간)', '+08:00', PUB)
  assert.equal(e.end_at, '2026-12-15T03:59:00+09:00')
})

test('규칙 추출: "업데이트 후 ~"는 시작 시각이 없어 뽑지 않음', () => {
  assert.equal(extractByRules('워프', '2026/11/11 4.7 버전 업데이트 후 ~ 2026/12/22 15:00', '+08:00', PUB).length, 0)
})

const base: Extracted = {
  type: 'banner',
  title: '픽업',
  start_at: '2026-11-11T12:00:00+08:00',
  end_at: '2026-12-02T11:59:00+08:00',
  start_after_update: false,
  confidence: 0.95,
}

test('검증', () => {
  const pub = '2026-11-10T03:00:00Z'
  assert.equal(check(base, pub).publish, true)
  assert.equal(check({ ...base, confidence: 0.7 }, pub).publish, false)
  assert.equal(check({ ...base, end_at: '2026-11-01T00:00:00+08:00' }, pub).publish, false)
  assert.equal(check({ ...base, end_at: '2027-06-01T00:00:00+08:00' }, pub).publish, false)
  assert.equal(check({ ...base, start_at: 'TBD' }, pub).publish, false)
})

test('업데이트 후 시작을 점검 종료로 채움', () => {
  const e = { ...base, start_at: '2026-11-11T00:00:00+08:00', start_after_update: true }
  const [r] = resolveAfterUpdate([e], [{ end_at: '2026-11-11T11:00:00+08:00' }], '2026-11-10T03:00:00Z')
  assert.equal(r.start_after_update, false)
  assert.equal(r.start_at, '2026-11-11T03:00:00.000Z')
  const [n] = resolveAfterUpdate([e], [], '2026-11-10T03:00:00Z')
  assert.equal(n.start_after_update, true)
})

test('업데이트 날짜가 없는 공지는 게시일 근처 점검을 씀', () => {
  const e = { ...base, start_at: '2026-11-30T00:00:00+08:00', start_after_update: true }
  const m = [{ end_at: '2026-12-02T12:00:00+09:00' }]
  assert.equal(resolveAfterUpdate([e], m, '2026-11-30T06:00:00Z')[0].start_at, '2026-12-02T03:00:00.000Z')
  // 공지에 적힌 업데이트 날짜(11/11)가 게시일과 멀면 다른 점검을 끌어오지 않음
  const old = { ...e, start_at: '2026-11-11T00:00:00+08:00' }
  assert.equal(resolveAfterUpdate([old], m, '2026-11-30T06:00:00Z')[0].start_after_update, true)
})

test('시각 표기를 오프셋으로 확정', () => {
  const n = (s: string) => normalizeTimes(s, '+08:00', PUB)
  assert.equal(n('2026/12/16 11:00(KST) ~ 2027/01/04 04:59(KST)'), '2026-12-16T11:00:00+09:00 ~ 2027-01-04T04:59:00+09:00')
  assert.equal(n('2026/12/11 04:00 (서버 시간) ~ 2026/12/23 04:59 (한국 시간)'), '2026-12-11T04:00:00+08:00 ~ 2026-12-23T04:59:00+09:00')
  assert.equal(n('2026/11/23 04:00 ~ 2026/12/07 03:59 (한국 시간)'), '2026-11-23T04:00:00+09:00 ~ 2026-12-07T03:59:00+09:00')
  assert.equal(n('2026/12/16 06:00 (UTC+8) 시작'), '2026-12-16T06:00:00+08:00 시작')
  assert.equal(n('2026/12/16 06:00'), '2026-12-16T06:00:00+08:00')
})

test('본문에 없는 시각은 자동 게시를 막음', () => {
  const input = { body: '2026/11/11 12:00 ~ 2026/12/02 11:59 (서버 시간)', serverOffset: '+08:00', publishedAt: PUB }
  const conf = (e: Extracted) => clean([e], input)[0].confidence
  assert.equal(conf(base), 0.95)
  assert.equal(conf({ ...base, end_at: '2026-12-02T12:59:00+09:00' }), 0.95) // 같은 시각의 다른 표기
  assert.equal(conf({ ...base, end_at: '2026-12-23T00:00:00+08:00' }), 0.5)
  assert.equal(conf({ ...base, type: 'maintenance', end_at: '2026-11-11T17:00:00+08:00' }), 0.95)
})

test('제목 표기 통일', () => {
  assert.equal(cleanTitle('「알 수 없는 마음!」 이벤트 설명'), '알 수 없는 마음!')
  assert.equal(cleanTitle('아하 캐릭터 이벤트 워프'), '아하 캐릭터 이벤트 워프')
})

test('연도 없는 한국어 시각 표기', () => {
  const n = (s: string, pub = PUB) => normalizeTimes(s, '+09:00', pub)
  assert.equal(n('12월 8일(화) 점검 후 ~ 12월 22일(화) 오전 10시 59분'), '12월 8일(화) 점검 후 ~ 2026-12-22T10:59:00+09:00')
  assert.equal(n('12 월 22일(화) 오전 11시 ~ 오후 3시 (한국 시간 기준)'), '2026-12-22T11:00:00+09:00 ~ 2026-12-22T15:00:00+09:00')
  assert.equal(n('12/17(목) 12:00 ~ 1/7(목) 11:59 (한국시간)'), '2026-12-17T12:00:00+09:00 ~ 2027-01-07T11:59:00+09:00')
  assert.equal(n('2027 년 1월 5일 ( 화 ) 오전 3 시 59 분'), '2027-01-05T03:59:00+09:00')
  assert.equal(n('2026년 12월 10일 5:00:00 ~ 2026년 12월 31일 23:59:59 (UTC+9)'), '2026-12-10T05:00:00+09:00 ~ 2026-12-31T23:59:00+09:00')
  assert.equal(n('12월 30일 12:00', '2027-01-02T00:00:00Z'), '2026-12-30T12:00:00+09:00')
  assert.equal(n('오전 12시, 매일 04:00, 3.8 버전'), '오전 12시, 매일 04:00, 3.8 버전')
  assert.equal(n('12월 14일(월) 낮 12시 30분 ~ 오후 2시 30분'), '2026-12-14T12:30:00+09:00 ~ 2026-12-14T14:30:00+09:00')
  assert.equal(n('12월 10일 오전 12시'), '2026-12-10T00:00:00+09:00')
})

test('점검 시각을 모르면 공지에 적힌 업데이트 날짜만 씀', () => {
  const input = { body: '모집 기간: 12월 3일 서버 점검 종료 이후 ~ 2026년 12월 24일 4:59:59 (UTC+9)', serverOffset: '+09:00', publishedAt: PUB }
  const e = { ...base, start_at: '2026-12-03T00:00:00+09:00', end_at: '2026-12-24T04:59:00+09:00', start_after_update: true }
  const [r] = resolveAfterUpdate(clean([e], input), [], PUB)
  assert.deepEqual([r.start_at, r.start_after_update], ['2026-12-03T00:00:00+09:00', false])
  const [x] = resolveAfterUpdate(clean([{ ...e, start_at: '2026-12-13T00:00:00+09:00' }], input), [], PUB)
  assert.equal(x.start_after_update, true)
})

test('다음 카페 목록과 본문', () => {
  const now = Date.parse('2026-12-20T05:00:00Z')
  const [p] = parseCafeList('articles.push({\n dataid: 235,\n fldid: "ZBhu",\n title: "12월 \\"A\\" &amp; B",\n x: 1,\n articleElapsedTime: "26.12.16",\n});', now)
  assert.deepEqual([p.external_id, p.title, p.published_at], ['ZBhu/235', '12월 "A" & B', '2026-12-16T03:00:00.000Z'])
  assert.equal(cafeDate('14:05', now), '2026-12-20T05:00:00.000Z')
  assert.equal(parseCafeBody('<div id="article" class="x"><p>공지</p></div> 다음검색 <p>댓글</p>'), '공지')
})
