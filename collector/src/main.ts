// 게임 모아 수집기: 기획서 6장의 9단계를 한 번 실행한다.
//   npm start            DB의 sources를 돌며 수집·추출·저장·삭제
//   npm run dry [게임]   DB 없이 최근 공지를 추출해 화면에 출력만 함 (예: npm run dry 니케)
import { createHash } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { fetchCodes, saveCodes } from './codes.ts'
import * as db from './db.ts'
import { extractByClaude, extractByGemini, extractByRules, imagesOf, isImagePost, isScheduleTitle, offsetOf, readImages, type ExtractInput } from './extract.ts'
import { usableImage } from './image.ts'
import { listPosts, postBody } from './hoyolab.ts'
import { azurlane, daumCafe, endfield, nexon, nikke, silverpalacelab, steam, stove, wuwa } from './sites.ts'
import type { Extracted, Parser, Post, Source } from './types.ts'
import { check, resolveAfterUpdate, wanted } from './validate.ts'
import { fetchBroadcasts } from './youtube.ts'

const DRY = process.argv.includes('--dry-run')
// 키가 있는 쪽을 쓴다: Claude → Gemini → 규칙
const LLM = process.env.ANTHROPIC_API_KEY ? { name: 'Claude', run: extractByClaude }
  : process.env.GEMINI_API_KEY ? { name: 'Gemini', run: extractByGemini }
  : null
const PARSERS: Record<string, Parser> = { hoyolab: { list: listPosts, body: postBody }, wuwa, nexon, stove, nikke, daum_cafe: daumCafe, endfield, steam, silverpalacelab, azurlane }
const MAX_AGE = 45 * 864e5 // 한 버전이 6주라 버전 안내가 유효한 동안 본다 (raw_posts 보관 기간과 같게)
const PAUSE = 1500 // 요청 사이 간격(ms)
// shortcut: Gemini 무료 등급의 분당 한도(약 10회)를 넘지 않게 호출 사이 6초. 유료로 바꾸면 줄인다.
const LLM_PAUSE = LLM?.name === 'Gemini' ? 6000 : 0

// fallback: LLM이 실패해 규칙으로 대신 뽑았는지. 그런 글은 다음 수집 때 LLM으로 다시 뽑는다.
async function extract(s: Source, p: Post, body: string, known: ExtractInput['known']): Promise<{ items: Extracted[]; fallback: boolean }> {
  if (!body.trim()) return { items: [], fallback: false }
  const serverOffset = offsetOf(s.timezone, new Date(p.published_at))
  if (!LLM) return { items: extractByRules(p.title, body, serverOffset, p.published_at), fallback: false }
  try {
    await sleep(LLM_PAUSE)
    return { items: await LLM.run({ game: s.game_name, title: p.title, body, publishedAt: p.published_at, serverOffset, known }), fallback: false }
  } catch (err) {
    // 무료 한도 초과(429) 등으로 실패하면 이 글은 규칙으로 뽑는다 (결과는 신뢰도가 낮아 draft로 숨겨짐)
    console.warn(`  ${LLM.name} 추출 실패, 규칙으로 대체: ${p.title}: ${(err as Error).message.slice(0, 200)}`)
    return { items: extractByRules(p.title, body, serverOffset, p.published_at), fallback: true }
  }
}

async function alert(text: string) {
  console.error(text)
  const hook = process.env.DISCORD_WEBHOOK_URL
  if (hook) await fetch(hook, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: `[게임 모아 수집기] ${text}` }) }).catch(() => {})
}

// 유튜브는 시각을 API가 정확히 주므로 LLM 추출을 거치지 않는다
async function runYoutube(conn: ReturnType<typeof db.connect> | null, s: Source): Promise<number> {
  const seen = conn ? await db.seenPosts(conn, s.id) : new Map<string, string>()
  let fresh = 0
  for (const b of await fetchBroadcasts(s.url, s.game_name, process.env.YOUTUBE_API_KEY!)) {
    const hash = createHash('sha256').update(`${b.post.title}\n${b.post.version}`).digest('hex')
    if (seen.get(b.post.external_id) === hash) continue
    fresh++
    const e: Extracted = { type: 'broadcast', title: b.title, start_at: b.start_at, end_at: b.end_at, start_after_update: false, confidence: 1 }
    const v = check(e, b.post.published_at)
    if (!conn) {
      console.log(`  ${v.publish ? '게시' : '숨김'} [broadcast] ${e.title} | ${e.start_at} ~ ${e.end_at}${v.reason ? ` (${v.reason})` : ''}`)
      continue
    }
    const rawId = await db.saveRawPost(conn, s.id, b.post, b.body, hash, 'pending')
    await db.saveEvent(conn, { ...e, game_id: s.game_id, raw_post_id: rawId, source_url: b.post.url, status: v.publish ? 'published' : 'draft' })
    await db.setExtractStatus(conn, rawId, 'done')
  }
  return fresh
}

async function runSource(conn: ReturnType<typeof db.connect> | null, s: Source, maints: { end_at: string }[]) {
  // 리딤코드는 공지가 아니라 목록 하나라서 일정 추출을 거치지 않는다
  if (s.parser_key === 'hoyo_codes') {
    const codes = await fetchCodes(s.url)
    if (!conn) for (const c of codes) console.log(`  [리딤코드] ${c.code} | ${c.rewards || '보상 정보 없음'}`)
    return conn ? saveCodes(conn, s.game_id, codes) : codes.length
  }
  if (s.parser_key === 'youtube') return runYoutube(conn, s)
  const parser = PARSERS[s.parser_key]
  if (!parser) throw new Error(`파서 없음: ${s.parser_key}`)
  const posts = (await parser.list(s.url)).filter((p) => Date.now() - Date.parse(p.published_at) < MAX_AGE)
  const seen = conn ? await db.seenPosts(conn, s.id) : new Map<string, string>()
  let fresh = 0
  const bodies = { ok: 0, failed: 0 }
  for (const p of posts) {
    const hash = createHash('sha256').update(`${p.title}\n${p.version}`).digest('hex')
    if (seen.get(p.external_id) === hash) continue
    const schedule = isScheduleTitle(p.title)
    if (DRY && !schedule) continue
    let body = ''
    if (schedule) {
      await sleep(PAUSE)
      try {
        body = await parser.body(p.external_id)
        bodies.ok++
      } catch (err) {
        // 지워진 글 등 본문을 못 받은 글 하나 때문에 이 소스의 나머지 글을 놓치지 않게 건너뛴다 (저장하지 않으므로 다음 수집 때 다시 시도)
        console.error(`  본문 수집 실패: ${p.title}: ${(err as Error).message}`)
        bodies.failed++
        continue
      }
    }
    fresh++
    const rawId = conn ? await db.saveRawPost(conn, s.id, p, body, hash, schedule ? 'pending' : 'skipped') : 0
    if (!schedule) continue
    try {
      const text = process.env.GEMINI_API_KEY && isImagePost(body) ? await readImages(body) : body
      if (DRY && text !== body) console.log(`  그림에서 읽음: ${p.title} (${text.length - body.length}자)`)
      const { items: raw, fallback } = await extract(s, p, text, conn ? await db.knownEvents(conn, rawId) : [])
      maints.unshift(...raw.filter((e) => e.type === 'maintenance' && check(e, p.published_at).publish)) // 추측한 점검 시각은 다른 일정에 쓰지 않음
      const items = resolveAfterUpdate(raw, maints, p.published_at).filter((e) => wanted(e.type, s.slug))
      const cover_url = items.length ? await usableImage(imagesOf(body)[0]) : null
      for (const e of items) {
        // DB 제약(end_at >= start_at)에 걸려 같은 공지의 나머지 일정까지 막지 않게, 날짜가 잘못된 일정만 버림
        if (!(Date.parse(e.end_at) >= Date.parse(e.start_at))) {
          console.warn(`  날짜가 잘못돼 건너뜀: ${e.title}`)
          continue
        }
        const v = check(e, p.published_at)
        // 일정이 한두 개인 공지는 대표 그림이 곧 그 일정의 그림이다
        const image_url = (await usableImage(e.image_url)) ?? (items.length <= 2 ? cover_url : null)
        if (DRY) console.log(`  ${v.publish ? '게시' : '숨김'} [${e.type}] ${e.title} | ${e.start_at} ~ ${e.end_at} | ${e.confidence}${v.reason ? ` (${v.reason})` : ''} | ${image_url ? image_url.slice(-40) : cover_url ? `대표 ${cover_url.slice(-30)}` : '그림 없음'}`)
        else await db.saveEvent(conn!, { ...e, image_url, cover_url, game_id: s.game_id, raw_post_id: rawId, source_url: p.url, status: v.publish ? 'published' : 'draft' })
      }
      if (DRY && !items.length) console.log(`  (일정 없음) ${p.title}`)
      if (conn) await db.setExtractStatus(conn, rawId, fallback ? 'failed' : 'done')
    } catch (err) {
      // 글 하나의 추출 실패는 기록만 하고 다음 글로 넘어감 (failed로 남긴 글은 다음 수집 때 다시 시도한다)
      console.error(`  추출 실패: ${p.title}: ${(err as Error).message}`)
      if (conn) await db.setExtractStatus(conn, rawId, 'failed')
    }
  }
  // 본문을 하나도 못 받았으면 사이트 구조가 바뀐 것일 수 있다. 소스 실패로 올려 연속 실패 알림이 가게 한다.
  if (bodies.failed && !bodies.ok) throw new Error(`본문 ${bodies.failed}건을 모두 받지 못함`)
  return fresh
}

const noKey = (parser: string) => parser === 'youtube' && !process.env.YOUTUBE_API_KEY

async function main() {
  if (noKey('youtube')) console.log('YOUTUBE_API_KEY가 없어 유튜브 방송은 건너뜁니다.')
  console.log(LLM ? `일정 추출: ${LLM.name}` : 'LLM 키(ANTHROPIC_API_KEY 또는 GEMINI_API_KEY)가 없어 규칙 추출만 합니다. 결과는 모두 숨김(draft)으로 저장됩니다.')

  if (DRY) {
    const hoyo = (gid: number) => [[1, 15], [3, 20]].map(([type, size]) => `https://bbs-api-os.hoyolab.com/community/post/wapi/getNewsList?gids=${gid}&page_size=${size}&type=${type}`)
    const forum = (alias: string, board: number) => `https://forum.nexon.com/api/v1/board/${board}/threads?alias=${alias}&pageNo=1&paginationType=PAGING&pageSize=15&blockSize=5`
    const e7 = (board: number) => `https://api.onstove.com/cwms/v3.0/article_group/BOARD/${board}/article/list?sort_type_code=LATEST&page=1&size=15`
    const youtube = (playlist: string) => [`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${playlist}`]
    // supabase/seed.sql의 sources와 같은 목록
    const list: [string, string, string[]][] = [
      ['원신', 'hoyolab', hoyo(2)],
      ['붕괴: 스타레일', 'hoyolab', hoyo(6)],
      ['젠레스 존 제로', 'hoyolab', hoyo(8)],
      ['명조: 워더링 웨이브', 'wuwa', ['https://hw-media-cdn-mingchao.kurogame.com/akiwebsite/website2.0/json/G152/kr/ArticleMenu.json']],
      ['블루 아카이브', 'nexon', [forum('bluearchive', 1076)]],
      ['승리의 여신: 니케', 'nikke', ['https://nikke-kr.com/news.html']],
      ['우마무스메', 'daum_cafe', ['https://m.cafe.daum.net/umamusume-kor/ZBhu']],
      ['에픽세븐', 'stove', [e7(995), e7(997), e7(1000)]],
      ['명일방주: 엔드필드', 'endfield', ['https://endfield.gryphline.com/ko-kr/news']],
      ['아주르 프로밀리아', 'nexon', [forum('azurpromilia', 6808)]],
      ['림버스 컴퍼니', 'steam', ['https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=1973530&count=15&feeds=steam_community_announcements']],
      ['소녀전선2: 망명', 'steam', ['https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=3308670&count=15&feeds=steam_community_announcements']],
      ['벽람항로', 'azurlane', ['https://azurlane.jp/api/news/list?index=1&size=15&type=3']],
      ['실버 팰리스', 'silverpalacelab', ['https://silverpalacelab.com/md/ko/events.md']],
      ['명조: 워더링 웨이브', 'youtube', youtube('UUKuq0c-RXYaulECSuu5hFug')],
      ['승리의 여신: 니케', 'youtube', youtube('UUzoVPjV8FF2om0Zj3XRPwVw')],
      ['명일방주', 'youtube', youtube('UUnnbUv4urnbWgb_lgGUfeBw')],
      ['명일방주: 엔드필드', 'youtube', youtube('UUIf9gYpmmIJV7flBhUhuqYQ')],
      ['리딤코드', 'hoyo_codes', ['genshin', 'hkrpg', 'nap'].map((game) => `https://hoyo-codes.seria.moe/codes?game=${game}`)],
    ]
    const only = process.argv.slice(2).find((a) => !a.startsWith('--'))
    for (const [game_name, parser_key, urls] of list.filter(([g]) => !only || g.includes(only))) {
      if (noKey(parser_key)) continue
      const maints: { end_at: string }[] = []
      for (const url of urls) {
        console.log(`\n== ${game_name} ${url}`)
        await runSource(null, { id: 0, game_id: 0, game_name, timezone: ['hoyolab', 'endfield', 'silverpalacelab'].includes(parser_key) ? 'Asia/Shanghai' : 'Asia/Seoul', kind: 'site', parser_key, url, fail_count: 0 }, maints)
      }
    }
    return
  }

  const conn = db.connect()
  for (const s of await db.activeSources(conn)) {
    if (noKey(s.parser_key)) continue
    const runId = await db.startRun(conn, s.id)
    try {
      const fresh = await runSource(conn, s, await db.recentMaintenances(conn, s.game_id))
      await db.markSource(conn, s, true)
      await db.finishRun(conn, runId, { ok: true, new_posts: fresh })
      console.log(`${s.game_name} (${s.kind}): 새 글 ${fresh}건`)
    } catch (err) {
      const msg = (err as Error).message
      const fails = await db.markSource(conn, s, false)
      await db.finishRun(conn, runId, { ok: false, error: msg })
      if (fails >= 3) await alert(`${s.game_name} ${s.kind} 소스가 ${fails}회 연속 실패: ${msg}`)
      else console.error(`${s.game_name}: ${msg}`)
    }
  }
  const deleted = await db.deleteOld(conn)
  console.log(`오래된 데이터 ${deleted}건 삭제`)
}

main().catch(async (err) => {
  await alert(`수집기 중단: ${(err as Error).message}`)
  process.exit(1)
})
