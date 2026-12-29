import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sameTitle } from './db.ts'
import { clean, cleanTitle, fromEnglish, imagesOf, extractByRules, isImagePost, isScheduleTitle, normalizeTimes, numberImages, offsetOf, userText } from './extract.ts'
import { check, resolveAfterUpdate, wanted } from './validate.ts'
import { htmlToText, withCover } from './hoyolab.ts'
import { fitsBanner, imageSize } from './image.ts'
import { azurlaneText, cafeDate, gf2Text, parseCafeBody, parseCafeList, parseEndfieldBody, parseEndfieldList, parseLabPage, steamText } from './sites.ts'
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
  const input = { title: base.title, body: '2026/11/11 12:00 ~ 2026/12/02 11:59 (서버 시간)', serverOffset: '+08:00', publishedAt: PUB }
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
  const input = { title: base.title, body: '모집 기간: 12월 3일 서버 점검 종료 이후 ~ 2026년 12월 24일 4:59:59 (UTC+9)', serverOffset: '+09:00', publishedAt: PUB }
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

test('엔드필드 페이지 속 데이터에서 글을 꺼낸다', () => {
  const page = (...parts: string[]) => parts.map((p) => `<script>self.__next_f.push([1,${JSON.stringify(p)}])</script>`).join('')
  const [p] = parseEndfieldList(page('7:{"bulletins":[{"cid":"0740","title":"「A」 [버전] 안내","dis', 'playTime":1795568400}],"total":148}'))
  assert.deepEqual([p.external_id, p.title, p.published_at], ['0740', '「A」 [버전] 안내', '2026-11-25T01:00:00.000Z'])
  const html = '<p>점검 시간</p>'
  const size = Buffer.byteLength(html).toString(16)
  const meta = (data: string) => `7:{"bulletin":{"cid":"0740","cover":"https://a/c.jpg","extraCover":"","brief":"b","data":"${data}"}}`
  assert.equal(parseEndfieldBody(page(`9:null\n1d:T${size},${html.slice(0, 6)}`, html.slice(6) + meta('$1d'))), '[그림:https://a/c.jpg]\n점검 시간')
  assert.equal(parseEndfieldBody(page(meta('짧은 글'))), '[그림:https://a/c.jpg]\n짧은 글')
  assert.throws(() => parseEndfieldList('<html>'), /찾지 못함/)
})

test('종료가 날짜로 적히지 않은 일정에 다른 일정의 종료를 붙이면 게시하지 않음', () => {
  const body = '붉은색의 진주 2026/12/16 12:00(서버 시간) ~ 버전 업데이트 점검 전\n버섯 기념 2026/12/16 12:00 ~ 2026/12/23 12:00(서버 시간)\n버섯 축제 2026/12/17 12:00 ~ 2026/12/24 12:00(서버 시간)'
  const conf = (title: string, start_at: string, end_at: string) => clean([{ ...base, title, start_at, end_at }], { title: '', body, serverOffset: '+08:00', publishedAt: '2026-12-14T00:00:00Z' })[0].confidence
  assert.equal(conf('붉은색의 진주', '2026-12-16T12:00:00+08:00', '2026-12-24T12:00:00+08:00'), 0.5)
  assert.equal(conf('붉은색의 진주', '2026-12-16T12:00:00+08:00', '2026-12-23T12:00:00+08:00'), 0.5) // 같은 시각에 시작하는 일정의 종료
  assert.equal(isScheduleTitle('「붉은색의 진주」 재구축 헤드헌팅 #1 개방'), true)
  assert.equal(conf('버섯 기념', '2026-12-16T12:00:00+08:00', '2026-12-23T12:00:00+08:00'), 0.95)
  assert.equal(conf('버섯 축제', '2026-12-17T12:00:00+08:00', '2026-12-24T12:00:00+08:00'), 0.95)
})

test('본문 그림을 일정에 잇는다', () => {
  const body = withCover('https://a/cover.png', htmlToText('<p>1. 픽업</p><img class="x" src="//b/1.png?a=1&amp;b=2"><img data-img-src="https://c/2.png" src="https://c/blank.gif"><img src="data:image/png;base64,AA">2026/11/11 12:00 ~ 2026/12/02 11:59'))
  assert.deepEqual(imagesOf(body), ['https://a/cover.png', 'https://b/1.png?a=1&b=2', 'https://c/2.png'])
  assert.equal(withCover('https://c/2.png', body), body)
  assert.match(numberImages(body), /^\[그림 1\]\n1\. 픽업 \[그림 2\] \[그림 3\]\n2026/)
  const pick = (image: number | null) => clean([{ ...base, image }], { title: base.title, body, serverOffset: '+08:00', publishedAt: PUB })[0]
  assert.equal(pick(2).image_url, 'https://b/1.png?a=1&b=2')
  assert.equal(pick(99).image_url, null)
  assert.equal(pick(null).image_url, null)
  assert.equal('image' in pick(1), false)
})

test('그림 크기를 읽고 배너에 맞는지 본다', () => {
  const png = Buffer.alloc(40)
  png.writeUInt32BE(0x89504e47, 0); png.writeUInt32BE(1920, 16); png.writeUInt32BE(1080, 20)
  assert.deepEqual(imageSize(png), [1920, 1080])
  const jpg = Buffer.alloc(40)
  jpg.set([0xff, 0xd8, 0xff, 0xe0, 0, 6, 0, 0, 0, 0, 0xff, 0xc2, 0, 17, 8, 0x01, 0x86, 0x04, 0x38])
  assert.deepEqual(imageSize(jpg), [1080, 390])
  assert.equal(imageSize(Buffer.alloc(40)), null)
  assert.deepEqual([[1920, 1080], [936, 228], [780, 100], [1080, 7540], [200, 120]].map((s) => fitsBanner(s as [number, number])), [true, true, false, false, false])
})

test('글자가 깨진 제목은 자동 게시를 막음', () => {
  const body = '〈선발 현상금-구역 순찰〉 이벤트 2026/11/11 12:00 ~ 2026/12/02 11:59'
  const conf = (title: string) => clean([{ ...base, title }], { title: '', body, serverOffset: '+08:00', publishedAt: PUB })[0].confidence
  assert.deepEqual(['선발 현상금-구역 순찰', '선발 현상겹-규역 슨칠 이번트', '〈┠┤〉 〈效枔 挖效〉'].map(conf), [0.95, 0.5, 0.5])
})

test('날짜만 공지된 업데이트는 공지에 있는 날짜일 때만 게시', () => {
  const input = { title: '8.8버전 2차 업데이트 일정 변경 안내', body: '8.8버전 2차 업데이트 일정이 12/30(수)로 변경되어 안내드립니다.', serverOffset: '+09:00', publishedAt: '2026-12-11T00:00:00Z' }
  const e = { ...base, type: 'update' as const, title: '8.8버전 2차 업데이트', start_at: '2026-12-30T00:00:00+09:00', end_at: '2026-12-30T23:59:00+09:00' }
  const conf = (x: Extracted) => clean([x], input)[0].confidence
  assert.equal(conf(e), 0.95)
  assert.equal(clean([{ ...e, start_at: '2026-12-30T00:00:00+08:00', end_at: '2026-12-30T23:59:59+08:00' }], input)[0].end_at, '2026-12-30T23:59:00+09:00')
  assert.equal(conf({ ...e, type: 'event' }), 0.5)
  assert.equal(conf({ ...e, type: 'maintenance' }), 0.5) // 점검 종료는 다른 일정의 시작을 채우므로 시각이 있어야 한다
  assert.equal(conf({ ...e, start_at: '2026-12-31T00:00:00+09:00', end_at: '2026-12-31T23:59:00+09:00' }), 0.5)
})

test('글이 거의 없는 그림 공지만 그림을 읽는다', () => {
  assert.equal(isImagePost('4.8 버전 이벤트를 살펴볼까요!\n[그림:https://a.com/1.jpg]'), true)
  assert.equal(isImagePost(`${'이벤트 안내 '.repeat(100)}\n[그림:https://a.com/1.jpg]`), false)
  assert.equal(isImagePost('점검 안내'), false)
})

test('미리보기와 본 공지의 제목이 달라도 같은 일정으로 본다', () => {
  assert.equal(sameTitle('종말의 환영', '종말의 환영•항법과 어둠'), true)
  assert.equal(sameTitle('4.8 버전 무명의 공훈', '무명의 공훈'), true)
  assert.equal(sameTitle('기원: 극야의 첫 여명', '극야의 첫 여명 캐릭터 기원'), true)
  assert.equal(sameTitle('이벤트 1차', '이벤트 11차'), false)
  assert.equal(sameTitle('경계의 순환 I', '경계의 순환 II'), false)
  assert.equal(sameTitle('결집된 명심: 아케론', '결집된 명심: 경원'), false)
})

test('영어 공지 제목 분류 (Steam)', () => {
  assert.equal(isScheduleTitle('2026, Dec. 24th Scheduled Update Notice'), true)
  assert.equal(isScheduleTitle('2026.12.24 (KST) New Identity & E.G.O Target Extraction'), true)
  assert.equal(isScheduleTitle('Notice: Known Issues Following the Dec. 17th, 2026 Scheduled Update'), false)
  assert.equal(isScheduleTitle('Planned Improvements to Schemacraft Beta and Update Schedule'), false)
})

test('Steam 공지의 영어 날짜 표기 (림버스 컴퍼니 실제 공지)', () => {
  const at = (t: string) => normalizeTimes(t, '+09:00', '2026-12-20T03:00:00Z')
  assert.equal(at('from 10:00 AM through 12:00 PM on Dec. 24th, 2026 (KST)'), '2026-12-24T10:00:00+09:00 ~ 2026-12-24T12:00:00+09:00')
  assert.equal(at('26. 12. 24 12:00 ~ 27. 1. 7 10:00 (KST)'), '2026-12-24T12:00:00+09:00 ~ 2027-01-07T10:00:00+09:00')
  assert.equal(at('begins Dec. 10th, 12:00 (KST)'), 'begins 2026-12-10T12:00:00+09:00')
  assert.equal(at('2026.12.24 (Thu) 10:00 AM ~ 2:00 PM (KST)'), '2026-12-24T10:00:00+09:00 ~2026-12-24T14:00:00+09:00')
  assert.equal(at('12/24 12:30 AM (KST)'), '2026-12-24T00:30:00+09:00')
  // 날짜가 아닌 영어 낱말과 시각 뒤 낱말은 건드리지 않는다
  for (const t of ['Mayday 10:00', 'you may 3 times', 'Decision 2 at 10:00']) assert.equal(at(t), t)
  assert.equal(at('12/24 10:00 AMD'), '2026-12-24T10:00:00+09:00 AMD')
})

test('영어 공지는 한국어로 옮긴 제목도 자동 게시할 수 있음', () => {
  const body = 'Maintenance will take place from 10:00 AM through 12:00 PM on Dec. 24th, 2026 (KST).'
  const [e] = clean([{ ...base, type: 'maintenance', title: '정기 점검', start_at: '2026-12-24T10:00:00+09:00', end_at: '2026-12-24T12:00:00+09:00' }],
    { title: 'Scheduled Update Notice', body, serverOffset: '+09:00', publishedAt: PUB })
  assert.equal(e.confidence, 0.95)
})

test('Steam 본문 BBCode를 글과 그림 표시로 바꾼다', () => {
  const text = steamText('[p][b]Maintenance[/b][/p][img]{STEAM_CLAN_IMAGE}/43587230/abc.png[/img][p]Target Extraction [Hongyuan] [url=https://x.y]link[/url][/p]')
  assert.equal(text, 'Maintenance\n[그림:https://clan.akamai.steamstatic.com/images/43587230/abc.png]\nTarget Extraction [Hongyuan] link')
  assert.deepEqual(imagesOf(text), ['https://clan.akamai.steamstatic.com/images/43587230/abc.png'])
})

test('소녀전선2 Steam 공지: GMT+0으로 적힌 시각을 한국 시간으로 읽고 인형 이름을 한국어로 바꾼다', () => {
  const body = gf2Text('We will bring you an overview of the updates on 12/10.\n■Targeted Procurement Event | Asteria\nThe drop rate for the Elite Doll [Asteria] is increased in the Targeted Procurement!\n▸Duration: \n2026/12/10 9:00 ~ 2026/12/30 18:59 (GMT+0)')
  assert.match(body, /■지정 발주 \| 아스테리아\n/)
  const title = "GIRLS' FRONTLINE 2: EXILIUM｜Update Overview 12/10"
  assert.equal(isScheduleTitle(title), true)
  const at = { start_at: '2026-12-10T09:00:00+09:00', end_at: '2026-12-30T18:59:00+09:00' }
  const [r] = extractByRules(title, body, '+09:00', PUB)
  assert.deepEqual({ start_at: r.start_at, end_at: r.end_at }, at)
  // 이름만 한글인 영어 공지라, 모델이 한국어로 옮긴 제목도 자동 게시할 수 있어야 한다
  const [e] = clean([{ ...base, type: 'event', title: '즐거운 축제 로그인', ...at, confidence: 0.95 }], { title, body, serverOffset: '+09:00', publishedAt: PUB })
  assert.equal(e.confidence, 0.95)
  assert.equal(gf2Text('Alvaro, Lindy'), 'Alvaro, Lindy')
  assert.equal(gf2Text("■Military Upgrade | Contrition's Compass\n■[Shining♥ Manager For A Day!]\n■Elite Weapon \"Toysmith\""), '■Military Upgrade | 참회의 나침반\n■[샤이닝♥일일 점장!]\n■Elite Weapon "장난감 장인"')
})

test('실버 팰리스 연구소 일정표 페이지를 공지 한 건으로 읽는다', () => {
  const md = '---\ntitle: "실버 팰리스 버전 일정표 & 이벤트 캘린더"\ncanonical: "https://silverpalacelab.com/ko/events/"\npage_id: "events"\nupdated: "2026-12-22"\n---\n\n# 일정표\n\n| 항목 | 기간 |\n| --- | --- |\n| 픽업 | 1/4 ~ 1/25 06:59 (KST) |\n\n## 관련 핵심 도구 및 공략\n\n- 티어표'
  const { post, body } = parseLabPage(md, 'https://silverpalacelab.com/md/ko/events.md')
  assert.deepEqual(post, { external_id: 'events', title: '실버 팰리스 버전 일정표 & 이벤트 캘린더', url: 'https://silverpalacelab.com/ko/events/', published_at: '2026-12-21T15:00:00.000Z', version: '2026-12-22' })
  assert.equal(body, '# 일정표\n\n| 항목 | 기간 |\n| --- | --- |\n| 픽업 | 1/4 ~ 1/25 06:59 (KST) |')
  assert.equal(isScheduleTitle(post.title), true)
  assert.throws(() => parseLabPage('# 머리말 없음', 'x'))
})

test('날짜만 공지된 업데이트는 시각과 함께 적힌 날짜로도 확인한다', () => {
  const [e] = clean([{ ...base, type: 'update', title: '3.8 버전 업데이트', start_at: '2026-11-12T00:00:00+09:00', end_at: '2026-11-12T23:59:00+09:00', confidence: 0.9 }],
    { title: '', body: '✦점검 시간: 2026년 11월 12일 05:00 ~ 2026년 11월 12일 12:00\n3.8 버전 업데이트', serverOffset: '+09:00', publishedAt: PUB })
  assert.equal(e.confidence, 0.9)
})

test('두 자리 연도 표기는 한국어 점 날짜를 건드리지 않는다', () => {
  for (const t of ['12. 24. 11:00 ~ 12. 31. 04:59 이벤트', '보상 x10. 12. 5 개']) assert.equal(fromEnglish(t), t)
})

test('그림으로만 된 영어 공지도 한국어로 옮긴 제목을 자동 게시할 수 있음', () => {
  // 본문의 [그림:주소] 표시에 든 한글 때문에 한국어 공지로 보면 안 된다
  const body = 'Target Extraction [Outis] (26/12/24 12:00 ~ 27/1/7 10:00 (KST))\n[그림:https://clan.akamai.steamstatic.com/images/1/a.png]'
  const item: Extracted = { type: 'banner', title: '오티스 대상 추출', start_at: '2026-12-24T12:00:00+09:00', end_at: '2027-01-07T10:00:00+09:00', start_after_update: false, confidence: 0.95 }
  const [e] = clean([item], { title: '2026, Dec. 24th Scheduled Update Notice', body, serverOffset: '+09:00', publishedAt: '2026-12-21T09:14:55Z' })
  assert.equal(e.confidence, 0.95)
  // 두 자리 연도 앞뒤가 날짜가 아니면 그대로 둔다
  for (const t of ['1/26/12/24', '26/13/24', '3.26/12/24']) assert.equal(fromEnglish(t), t)
})

test('시각과 떨어져 적힌 (한국 시간) 표기도 따른다', () => {
  const at = (s: string) => normalizeTimes(s, '+08:00', '2026-12-22T00:00:00Z')
  assert.equal(at('12/19 19:00부터 1/25 06:59 점검 전까지 (한국 시간)'), '2026-12-19T19:00:00+09:00부터 2027-01-25T06:59:00+09:00 점검 전까지 (한국 시간)')
  assert.equal(at('12/16 21:00 ~ 서버 업데이트 점검 전까지 (KST)'), '2026-12-16T21:00:00+09:00 ~ 서버 업데이트 점검 전까지 (KST)')
  // 다른 칸, 다른 줄, 다른 시각의 표기는 빌려 오지 않는다
  assert.equal(at('12/16 21:00 시작 | 안내 (KST)'), '2026-12-16T21:00:00+08:00 시작 | 안내 (KST)')
  assert.equal(at('12/16 21:00 시작\n안내 (KST)'), '2026-12-16T21:00:00+08:00 시작\n안내 (KST)')
  assert.equal(at('12/16 21:00 시작, 12/17 10:00 (KST)'), '2026-12-16T21:00:00+08:00 시작, 2026-12-17T10:00:00+09:00')
})

test('보상 지급·우편 기간은 일정으로 받지 않음', () => {
  const body = '확정 횟수 오류 보상 12/19 19:00 ~ 1/25 06:59 (KST)'
  const item = (title: string): Extracted => ({ type: 'event', title, start_at: '2026-12-19T19:00:00+09:00', end_at: '2027-01-25T06:59:00+09:00', start_after_update: false, confidence: 0.9 })
  const titles = clean(['확정 횟수 오류 보상 지급 기간', '안정제 특별 보급 우편 기간', '보상 2배 캠페인'].map(item), { title: '안내', body, serverOffset: '+08:00', publishedAt: '2026-12-22T00:00:00Z' }).map((e) => e.title)
  assert.deepEqual(titles, ['보상 2배 캠페인'])
})

test('다시 읽는 공지는 전에 뽑은 제목을 LLM에 함께 보여 줌', () => {
  const input = { game: '실버 팰리스', title: '일정표', body: '드롭스', publishedAt: '2026-12-23T00:00:00Z', serverOffset: '+08:00' }
  assert.match(userText({ ...input, known: [{ type: 'broadcast', title: 'Twitch 드롭스' }] }), /제목: 일정표[\s\S]*- broadcast \| Twitch 드롭스\n[\s\S]*본문:\n드롭스$/)
  assert.equal(userText({ ...input, known: [] }), userText(input))
  assert.doesNotMatch(userText(input), /전에 뽑은/)
})

test('벽람항로 일본 공지: 새로 여는 일정만 2주 뒤 한국 시각으로 바꾼다', () => {
  const html = [
    '■実施時間', '12月16日(水)14:00 ～ 12月16日(水)20:00',
    '・期間限定イベント「私の主人公へ」開催', '開催期間：2026年12月16日(水)メンテナンス後～2027年1月7日(木)メンテナンスまで',
    '・期間限定着せ替えミニイベント開催', '開催期間：2026年12月16日(水)メンテナンス後～2027年1月6日(水)23:59まで',
    '下記の艦が期間限定建造で出現します。', '開催期間：12月16日(水)メンテナンス後～1月6日(水)23:59まで', 'UR', '「ノルマンディー」1.2% (pickup・先行実装)', '「クレマンソー(META)」0.5% (先行実装)',
    '・お得パック', '販売期間：12月16日(水)メンテナンス後～1月6日(水)23:59まで',
    '・前哨戦イベント「作戦準備 黒陽」開催', '開催期間：2026年12月10日(木)メンテナンス後～2027年1月13日(水)23:59まで',
  ].map((l) => `<p>${l}</p>`).join('')
  const body = azurlaneText(html, '2026-12-15T11:20:00Z', Date.parse(PUB))
  assert.equal(body, [
    'アップデートメンテナンス\n期間: 2026/12/31 11:00(KST) ~ 2026/12/31 17:00(KST)',
    '期間限定イベント「私の主人公へ」\n期間: 2026/12/31 17:00(KST) ~ 2027/01/21 11:00(KST)',
    '期間限定建造ピックアップ: ノルマンディー\n期間: 2026/12/31 17:00(KST) ~ 2027/01/20 23:59(KST)',
  ].join('\n\n'))
  // 일본어 공지라 한국어로 옮긴 제목도 자동 게시할 수 있어야 한다
  const at = { start_at: '2026-12-31T17:00:00+09:00', end_at: '2027-01-21T11:00:00+09:00' }
  const [e] = clean([{ ...base, type: 'event', title: '나의 주인공에게', ...at, confidence: 0.95 }], { title: '업데이트 안내', body, serverOffset: '+09:00', publishedAt: PUB })
  assert.equal(e.confidence, 0.95)
  assert.throws(() => azurlaneText('<p>x</p>', PUB))
})

test('방송: 종료가 없으면 시작부터 2시간으로 보고 게시한다', () => {
  const body = '3.5 버전 「우리들의 시대에」 특별 방송이 12월 30일 20:30(KST)에 시작됩니다!'
  const input = { title: '3.5 버전 특별 방송 예고', body, serverOffset: '+08:00', publishedAt: '2026-12-25T04:00:00Z' }
  const e: Extracted = { type: 'broadcast', title: '3.5 버전 특별 방송', start_at: '2026-12-30T20:30:00+09:00', end_at: '2026-12-30T23:59:59+09:00', start_after_update: false, confidence: 0.95 }
  const [r] = clean([e], input)
  assert.equal(r.end_at, '2026-12-30T13:30:00.000Z')
  assert.equal(check(r, input.publishedAt).publish, true)
  // 시작 시각이 본문에 없으면 게시하지 않는다
  assert.equal(check(clean([{ ...e, start_at: '2026-12-30T21:00:00+09:00' }], input)[0], input.publishedAt).publish, false)
  // 종료가 적힌 드롭스는 그대로 둔다
  const drops = clean([{ ...e, title: '드롭스', start_at: '2026-12-14T12:00:00+09:00', end_at: '2027-01-04T13:00:00+09:00' }], { ...input, title: '드롭스', body: '기간: 2026/12/14 12:00(KST) ~ 2027/01/04 13:00(KST)' })
  assert.equal(drops[0].end_at, '2027-01-04T13:00:00+09:00')
})

test('방송은 정한 게임만 모은다', () => {
  assert.equal(wanted('broadcast', 'zzz'), true)
  assert.equal(wanted('broadcast', 'azurpromilia'), false)
  assert.equal(wanted('event', 'azurpromilia'), true)
})
