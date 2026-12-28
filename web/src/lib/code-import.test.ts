import { test } from 'node:test'
import assert from 'node:assert/strict'
import { duetPrompt, parseCandidates, parseCodeReview } from './code-import.ts'

const games = [
  { id: 1, slug: 'genshin', name: '원신' },
  { id: 6, slug: 'nikke', name: '승리의 여신: 니케' },
  { id: 16, slug: 'reverse1999', name: '리버스: 1999' },
]
const src = 'https://x.com/a/status/1'

test('표를 읽어 후보로 만든다 (제목 줄과 구분선은 건너뜀)', () => {
  const r = parseCandidates(`찾은 코드입니다.

| 게임 | 코드 | 보상 | 만료일 | 출처 |
|---|:---:|---|---|---|
| 승리의 여신: 니케 | \`NIKKE2027\` | 쥬얼 ×300 | 2026-12-31 23:59 | ${src} |
| 리버스:1999 | 새해선물 | - | 미정 | [공식 X](${src}) |
| 리버스: 1999 | HNY2027 | 물방울 | 2027-01-05 | <${src}> |`, games)
  assert.deepEqual(r.errors, [])
  assert.deepEqual(r.rows, [
    { game_id: 6, code: 'NIKKE2027', rewards: '쥬얼 ×300', expires_at: '2026-12-31T23:59:00+09:00', source_url: src },
    { game_id: 16, code: '새해선물', rewards: '', expires_at: null, source_url: src },
    // 날짜만 있으면 그날 끝까지
    { game_id: 16, code: 'HNY2027', rewards: '물방울', expires_at: '2027-01-05T23:59:00+09:00', source_url: src },
  ])
})

test('화면에서 복사한 표(탭으로 구분)도 읽고, 같은 코드는 한 번만 넣는다', () => {
  const line = `승리의 여신: 니케\tAAAA1111\t쥬얼\t\t${src}`
  assert.equal(parseCandidates(`게임\t코드\t보상\t만료일\t출처\n${line}\n${line}`, games).rows.length, 1)
})

test('잘못된 줄은 넣지 않고 이유를 알려 준다', () => {
  const why = (line: string) => {
    const r = parseCandidates(line, games)
    assert.equal(r.rows.length, 0)
    return r.errors.join()
  }
  assert.match(why(`| 없는 게임 | AAAA1111 | | | ${src} |`), /게임/)
  assert.match(why(`| 원신 | AAAA1111 | | | ${src} |`), /자동/)
  assert.match(why(`| 승리의 여신: 니케 | A B<b> | | | ${src} |`), /코드/)
  assert.match(why(`| 승리의 여신: 니케 | AAAA1111 | | 다음 주쯤 | ${src} |`), /만료일/)
  assert.match(why(`| 승리의 여신: 니케 | AAAA1111 | | 2026-02-31 | ${src} |`), /만료일/)
  assert.match(why('| 승리의 여신: 니케 | AAAA1111 | | | javascript:alert(1) |'), /출처/)
  assert.match(why('| 승리의 여신: 니케 | AAAA1111 |'), /칸/)
})

test('검토 입력을 검사한다', () => {
  assert.deepEqual(parseCodeReview({ rewards: ' 쥬얼 ', expires_at: '2026-12-31T23:59' }), { ok: true, value: { rewards: '쥬얼', expires_at: '2026-12-31T23:59:00+09:00' } })
  assert.deepEqual(parseCodeReview({ rewards: '', expires_at: '' }), { ok: true, value: { rewards: '', expires_at: null } })
  assert.equal(parseCodeReview({ rewards: '', expires_at: '2026-13-01T00:00' }).ok, false)
})

test('Duet 지시문에는 자동 수집하는 게임을 빼고 넣는다', () => {
  const text = duetPrompt(games)
  assert.match(text, /승리의 여신: 니케, 리버스: 1999/)
  assert.doesNotMatch(text, /원신/)
})
