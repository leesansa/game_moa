import { createHash } from 'node:crypto'
import { fetchOk, getJson, HEADERS, htmlToText, mark, withCover } from './hoyolab.ts'
import type { Parser, Post } from './types.ts'

// 게임별 공식 홈페이지·커뮤니티 공지. 대부분 웹 화면이 쓰는 공개 JSON이라 예고 없이 바뀔 수 있다.
// 네이버 라운지·카페는 약관이 자동 수집을 금지해서 쓰지 않는다 (명일방주·트릭컬은 그래서 소스가 없다).
const post = (p: Omit<Post, 'version'>, version = p.published_at): Post => ({ ...p, title: htmlToText(p.title), version })
const iso = (ms: number) => new Date(ms).toISOString()

// 명조: 홈페이지 전체 글 목록(수백 건)을 한 번에 준다. 시각은 한국 시간.
const wuwaBase = 'https://hw-media-cdn-mingchao.kurogame.com/akiwebsite/website2.0/json/G152/kr'
export const wuwa: Parser = {
  list: async (url) =>
    (await getJson(url)).map((a: { articleId: number; articleTitle: string; startTime: string }) =>
      post({
        external_id: String(a.articleId),
        title: a.articleTitle,
        url: `https://wutheringwaves.kurogames.com/kr/main/news/detail/${a.articleId}`,
        published_at: iso(Date.parse(`${a.startTime.replace(' ', 'T')}+09:00`)),
      }),
    ),
  body: async (id) => htmlToText((await getJson(`${wuwaBase}/article/${encodeURIComponent(id)}.json`)).articleContent),
}

// 블루 아카이브·아주르 프로밀리아: 넥슨 포럼. 게임은 목록 주소의 alias로 구분한다.
export const nexon: Parser = {
  list: async (url) => {
    const alias = new URL(url).searchParams.get('alias')
    if (!alias) throw new Error(`넥슨 포럼 주소에 alias가 없음: ${url}`)
    return (await getJson(url)).threads.map((t: { threadId: string; boardId: string; title: string; createDate: number; threadModifyDate: number }) =>
      post(
        {
          external_id: t.threadId,
          title: t.title,
          url: `https://forum.nexon.com/${alias}/board_view?board=${t.boardId}&thread=${t.threadId}`,
          published_at: iso(t.createDate * 1000),
        },
        String(t.threadModifyDate),
      ),
    )
  },
  body: async (id) => {
    const t = await getJson(`https://forum.nexon.com/api/v1/thread/${encodeURIComponent(id)}`)
    return withCover(t.thumbnailImageUrl, htmlToText(t.content))
  },
}

// 에픽세븐: 스토브 커뮤니티. update_datetime은 글을 고치지 않아도 바뀌어서 쓰지 않는다 (수정하면 제목에 "(… 수정)"이 붙는다).
export const stove: Parser = {
  list: async (url) =>
    (await getJson(url)).value.list.map((a: { article_id: number; title: string; create_datetime: number }) =>
      post({
        external_id: String(a.article_id),
        title: a.title,
        url: `https://page.onstove.com/epicseven/kr/view/${a.article_id}`,
        published_at: iso(a.create_datetime),
      }),
    ),
  body: async (id) => htmlToText((await getJson(`https://api.onstove.com/cwms/v3.0/article?article_id=${encodeURIComponent(id)}`)).value.content),
}

// 니케: 공식 홈페이지 공지사항 (라벨 309/892)
const nikkeApi = (method: string, body: object) =>
  getJson(`https://na-community.playerinfinite.com/api/gpts.information_feeds_svr.InformationFeedsSvr/${method}`, {
    method: 'POST',
    headers: { ...HEADERS, 'content-type': 'application/json;charset=utf-8', 'x-areaid': 'na', 'x-gameid': '16', 'x-language': 'ko', 'x-source': 'pc_web' },
    body: JSON.stringify({ language: ['ko'], gameid: '16', ...body }),
  })
export const nikke: Parser = {
  list: async () =>
    (await nikkeApi('GetContentByLabel', { offset: 0, get_num: 15, ext_info_type_list: [0, 1, 2], primary_label_id: 309, secondary_label_id: 892 })).data.info_content.map(
      (a: { content_id: string; title: string; pub_timestamp: string }) =>
        post({
          external_id: a.content_id,
          title: a.title,
          url: `https://nikke-kr.com/newsdetail.html?content_id=${a.content_id}`,
          published_at: iso(Number(a.pub_timestamp) * 1000),
        }),
    ),
  body: async (id) => {
    const { data } = await nikkeApi('GetContentInfoById', { content_id: id })
    return withCover(data.pic_urls?.[0], htmlToText(data.content))
  },
}

// 우마무스메: 다음 공식 카페의 운영자 전용 게시판. 목록은 페이지 안 스크립트의 articles.push({...})에 있다.
const getHtml = async (url: string) => (await fetchOk(url)).text()
// "26.12.16" = 날짜만, 오늘 글은 "14:05"나 "3분 전"
export const cafeDate = (s: string, now = Date.now()) => {
  const m = s.match(/^(\d\d)\.(\d\d)\.(\d\d)$/)
  return m ? iso(Date.parse(`20${m[1]}-${m[2]}-${m[3]}T12:00:00+09:00`)) : iso(now)
}
export const parseCafeList = (html: string, now?: number): Post[] =>
  [...html.matchAll(/articles\.push\(\{\s*dataid: (\d+),\s*fldid: "(\w+)",\s*title: ("(?:[^"\\]|\\.)*")[\s\S]*?articleElapsedTime: "([^"]*)"/g)].map(([, id, board, title, time]) =>
    post({ external_id: `${board}/${id}`, title: JSON.parse(title), url: `https://cafe.daum.net/umamusume-kor/${board}/${id}`, published_at: cafeDate(time, now) }, ''),
  )
// 본문 뒤의 댓글은 이용자가 쓴 글이라 잘라낸다
export const parseCafeBody = (html: string) => {
  const from = html.indexOf('id="article"')
  const to = html.indexOf('다음검색', from)
  if (from < 0 || to < 0) throw new Error('다음 카페 본문 위치를 찾지 못함')
  return htmlToText(html.slice(html.indexOf('>', from) + 1, to))
}
export const daumCafe: Parser = {
  list: async (url) => {
    const posts = parseCafeList(await getHtml(url))
    if (!posts.length) throw new Error('다음 카페 글 목록을 찾지 못함')
    return posts
  },
  body: async (id) => parseCafeBody(await getHtml(`https://m.cafe.daum.net/umamusume-kor/${id}`)),
}

// 명일방주: 엔드필드: 공식 홈페이지 새소식. 글 데이터가 페이지 안 스크립트(Next.js의 self.__next_f.push)에 문자열로 나뉘어 있다.
const endfieldBase = 'https://endfield.gryphline.com/ko-kr/news'
const flight = (html: string) => [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map((m) => JSON.parse(m[1])).join('')
export const parseEndfieldList = (html: string): Post[] => {
  const found = flight(html).match(/"bulletins":(\[.*?\]),"total":\d+/s)
  if (!found) throw new Error('엔드필드 글 목록을 찾지 못함')
  return JSON.parse(found[1]).map((a: { cid: string; title: string; displayTime: number }) =>
    post({ external_id: a.cid, title: a.title, url: `${endfieldBase}/${a.cid}`, published_at: iso(a.displayTime * 1000) }),
  )
}
export const parseEndfieldBody = (html: string) => {
  const data = flight(html)
  const found = data.match(/"cover":("(?:[^"\\]|\\.)*"),"extraCover":.*?"data":("(?:[^"\\]|\\.)*")/s)
  if (!found) throw new Error('엔드필드 본문을 찾지 못함')
  const [cover, body]: string[] = [JSON.parse(found[1]), JSON.parse(found[2])]
  // 긴 본문은 "$1d"처럼 번호만 있고, 실제 글은 "1d:T<바이트 수(16진수)>,<글>"에 따로 있다
  const ref = body.match(/^\$([0-9a-f]+)$/)
  if (!ref) return withCover(cover, htmlToText(body))
  const head = data.match(new RegExp(`(?:^|\\n|[^0-9a-f])${ref[1]}:T([0-9a-f]+),`))
  if (!head) throw new Error('엔드필드 본문 글을 찾지 못함')
  const text = Buffer.from(data.slice(head.index! + head[0].length)).subarray(0, parseInt(head[1], 16)).toString()
  return withCover(cover, htmlToText(text))
}
export const endfield: Parser = {
  list: async (url) => parseEndfieldList(await getHtml(url)),
  body: async (id) => parseEndfieldBody(await getHtml(`${endfieldBase}/${encodeURIComponent(id)}`)),
}

// 목록 응답에 본문까지 들어 있는 소스는 목록을 읽을 때 본문을 넣어 두고 body에서 꺼낸다
const fromList = (bodies: Map<string, string>, id: string) => {
  const body = bodies.get(id)
  if (body === undefined) throw new Error(`목록에서 본문을 찾지 못함: ${id}`)
  return body
}

// 림버스 컴퍼니·소녀전선2: Steam 공식 뉴스 API (키 없이 쓰는 공개 API). 공지는 영어다. 림버스는 본문이 거의 그림이라 readImages로 글자를 읽는다.
// 본문은 BBCode이고 그림 주소는 {STEAM_CLAN_IMAGE}로 줄여 적는다.
export const steamText = (bbcode: string) =>
  bbcode
    .replace(/\[img\]\s*(\S+?)\s*\[\/img\]/gi, (_, url: string) => mark(url.replace('{STEAM_CLAN_IMAGE}', 'https://clan.akamai.steamstatic.com/images')))
    .replace(/\[\/?(p|h\d|list|\*)\]|\[br\]/gi, '\n')
    .replace(/\[\/?(b|i|u|s|strike|url|quote|code|spoiler|noparse|hr|table|tr|td|th|olist|previewyoutube|dynamiclink)(=[^\]]*)?\]/gi, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
// 소녀전선2: 하오플레이(한국·일본 등) 판의 공지. 시각에 (GMT+0)이라고 적지만 숫자는 한국 서버 시각과 같다 (한국 공식 X의 5·10·11월 일정과 대조함).
// 영어로만 적힌 인형·무기·이벤트 이름은 한국 서버 표기로 바꾼다. 새 이름은 여기에 더한다 (없으면 영어 그대로거나 LLM이 임의로 옮긴다).
const GF2 = '3308670'
const GF2_KO: Record<string, string> = {
  'Targeted Procurement Event': '지정 발주', 'Targeted Procurement': '지정 발주', 'Custom Procurement': '선택 발주',
  Alva: '앨바', Asteria: '아스테리아', Basti: '바스티', Belka: '비욜카', Centaureissi: '센타우레이시', Cheyanne: '샤이엔', Dushevnaya: '드셰브니',
  Faelynn: '페일린', Florence: '플로렌스', Helen: '헬렌', Klukai: '클루카이', Koleda: '콜레다', Lainie: '레이니', Leva: '리바', Lewis: '루이스', Lind: '린드', Liushih: '류시',
  Loreley: '로렐라이', Mityl: '미틸', Nikketa: '니키타', Peri: '페리', Phaetusa: '파에투사', Robella: '로벨라', Sakura: '사쿠라', Sextans: '섹스턴스', Soppo: '소프',
  Springfield: '스프링필드', Ullrid: '울리드', Voymastina: '보이마스티나', Welrod: '웰로드', Yoohee: '유희',
  // 무기
  Chernobog: '체르노보그', 'Crimson Covenant': '심홍의 계약', 'Guardian Silverwing': '꿈지기의 날개', Radiance: '신앙의 빛줄기', Schlitzohr: '교활한 여우',
  Capitoline: '카피톨린', 'Cause and Effect': '인과율', "Contrition's Compass": '참회의 나침반', 'Dona Eis Requiem': '처형 예찬', 'Dulcet Defender': '수호의 자장가',
  'Eulogistic Verse': '찬송의 시', 'Nighttide Nocturne': '밀려드는 야상곡', 'Nightwalker Cardamom': '나이트 카다멈', Perihelion: '써니 이매진', Rectrix: '유우백영',
  Skylla: '스킬라', 'Sky-Shattering Howl': '쇄천의 하울링', 'Sparkling Centerstage': '블레이징 스파크', 'Squirrel Nova': '스쿼럴 노바', 'Thorn Criterion': '가시의 법칙',
  Toysmith: '장난감 장인', Transience: '절영', 'Twilight Rose': '노을 장미',
  // 버전마다 되풀이되는 콘텐츠 (12/10·11/19 한국어 공지에서 확인)
  'Voyage Logs': '원정 일지', 'Simulation Exercise': '모의 연습', 'Liminal Iteration': '반복 회랑', 'Intelligence Supplies': '메이링의 정보 보급',
  'Supply Mission - Fission': '분열·보급 작전', 'Neural Survey - Fission': '분열·마인드 측량', 'Fragrance Gift': '향긋한 선물', 'Through the Wishwoven Gate': '기원의 문',
  'Frontier Conquest': '개척 원정', 'Inverse Cipher': '패러독스 훈련', 'Glittering Starwish': '트윙클 위시', 'Crystal Contract - Abundance': '샤드 계약·풍양',
  // 2주년 이벤트
  "Firmament's Vow": '침묵의 맹세, 끝없는 창공', 'Symphony of Mirth': '연회의 악장', 'Domicile Project': '보금자리 계획', 'Jubilant Celebration': '축제의 시간',
  'Ex Tenebris': '어둠을 뚫고 재탄생', 'Clearsky Pact': '청명 협약',
  'Echo Project': '메아리 계획', 'Exquisite Teabreak': '추억 가득 티타임', Iliad: '일리온 포위전', "Mayling's Gift": '메이링의 축하 선물', 'Shining♥ Manager For A Day': '샤이닝♥일일 점장',
}
const GF2_WORDS = new RegExp(`\\b(?:${Object.keys(GF2_KO).join('|')})\\b`, 'g')
export const gf2Text = (text: string) => text.replace(/\(GMT\+0\)/g, '(KST)').replace(GF2_WORDS, (w) => GF2_KO[w])

const steamBodies = new Map<string, string>()
export const steam: Parser = {
  list: async (url) => {
    const appid = new URL(url).searchParams.get('appid')
    return (await getJson(url)).appnews.newsitems.map((n: { gid: string; title: string; date: number; contents: string }) => {
      const text = steamText(n.contents)
      steamBodies.set(n.gid, appid === GF2 ? gf2Text(text) : text)
      return post({ external_id: n.gid, title: n.title, url: `https://store.steampowered.com/news/app/${appid}/view/${n.gid}`, published_at: iso(n.date * 1000) })
    })
  },
  body: async (id) => fromList(steamBodies, id),
}

// 실버 팰리스: 비공식 팬 사이트 실버 팰리스 연구소의 일정표. 공식 일정표를 옮긴 표를 마크다운으로도 내 준다 (robots.txt가 AI 수집도 허용).
// 일정표 페이지 하나를 공지 한 건으로 보고, 페이지의 updated 날짜가 바뀌면 다시 추출한다.
export const parseLabPage = (md: string, url: string): { post: Post; body: string } => {
  const front = md.match(/^---\n([\s\S]*?)\n---\n/)
  if (!front) throw new Error(`일정표 머리말을 찾지 못함: ${url}`)
  const field = (k: string) => front[1].match(new RegExp(`^${k}: "?(.*?)"?$`, 'm'))?.[1]
  const updated = field('updated')
  if (!updated || !/^\d{4}-\d\d-\d\d$/.test(updated)) throw new Error(`일정표 갱신일을 찾지 못함: ${url}`)
  // 공략·도구 안내 같은 뒷부분은 일정이 아니라 잘라낸다
  const rest = md.slice(front[0].length)
  const cut = rest.search(/^## 관련/m)
  return {
    post: { external_id: field('page_id') ?? url, title: field('title') ?? '일정표', url: field('canonical') ?? url, published_at: iso(Date.parse(`${updated}T00:00:00+09:00`)), version: updated },
    body: (cut < 0 ? rest : rest.slice(0, cut)).trim(),
  }
}
const labBodies = new Map<string, string>()
export const silverpalacelab: Parser = {
  list: async (url) => {
    const { post: p, body } = parseLabPage(await (await fetchOk(url)).text(), url)
    labBodies.set(p.external_id, body)
    return [p]
  },
  body: async (id) => fromList(labBodies, id),
}

// 벽람항로: 한국 공지는 네이버 카페에만 있어, 약 2주 먼저 여는 일본 서버의 공식 점검 공지로 한국 일정을 짐작한다.
// 날짜에 14일을 더한다. 일본은 화~금요일에 점검하지만 한국은 목요일이라, "점검 후/까지"는 그 주 목요일의 한국 점검 시각(11~17시)으로 바꾼다. 실제 한국 일정은 며칠 다를 수 있다.
// 공지마다 진행 중인 이벤트를 다시 싣는데, 그때마다 LLM이 제목을 달리 옮기면 중복되므로 그 점검에서 새로 여는 것만 남긴다.
const AZL_KO: Record<string, string> = {
  '作戦準備 黒陽': '작전 준비: 흑일', 匣の中の序幕: '상자 속의 서막', 選べる軽量化海域復刻: '선택형 경량화 복각', '開幕！天使たちのアズールステージ': '개막! 천사들의 벽람 무대',
}
const JP_DATE = String.raw`(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日(?:[(（][^)）]*[)）])?\s*(\d{1,2}:\d{2}|メンテナンス)`
const JP_PERIOD = new RegExp(`^(?:開催|出現|建造|実施)?期間[:：]\\s*${JP_DATE}後?\\s*[～~]\\s*${JP_DATE}`)
export const azurlaneText = (html: string, publishedAt: string, now = Date.now()) => {
  const pub = Date.parse(publishedAt)
  const day = (y: string | undefined, mo: string, d: string) => {
    const year = new Date(pub).getUTCFullYear()
    const near = (y ? [+y] : [year - 1, year, year + 1]).map((n) => Date.UTC(n, +mo - 1, +d))
    return near.reduce((p, c) => (Math.abs(c - pub) < Math.abs(p - pub) ? c : p))
  }
  // 점검에 맞물린 날짜는 maint(한국 점검 시각)를 쓴다. 안내 글자는 일본어로 둔다 (한국어 공지로 판정되면 옮긴 제목을 숨긴다).
  const korea = (at: number, time: string, maint: string) => {
    const isMaint = time === 'メンテナンス'
    const to = at + (14 + (isMaint ? 4 - new Date(at).getUTCDay() : 0)) * 864e5
    return `${iso(to).slice(0, 10).replaceAll('-', '/')} ${isMaint ? maint : time}(KST)`
  }
  const lines = htmlToText(html).split('\n').map((l) => l.trim()).filter(Boolean)
  const m = lines[lines.findIndex((l) => l.includes('実施時間')) + 1]?.match(new RegExp(JP_DATE))
  if (!m) throw new Error('벽람항로 점검 시각을 찾지 못함')
  const update = day(m[1], m[2], m[3])
  const out = update + 15 * 864e5 < now ? [] : [`アップデートメンテナンス\n期間: ${korea(update, 'メンテナンス', '11:00')} ~ ${korea(update, 'メンテナンス', '17:00')}`]
  lines.forEach((l, i) => {
    const p = l.match(JP_PERIOD)
    const title = lines[i - 1] ?? ''
    if (!p || /着せ替え|試着|衣装/.test(title)) return
    const [start, end] = [day(p[1], p[2], p[3]), day(p[5], p[6], p[7])]
    if (start < update || end + 14 * 864e5 < now) return
    // 한정 건조는 제목에 함선 이름이 없어, 아래에 적힌 픽업 함선을 붙인다
    const ships = title.includes('期間限定建造') ? lines.slice(i + 1, i + 20).flatMap((x) => x.match(/^「(.+?)」.*pickup/)?.[1] ?? []) : []
    const name = ships.length ? `期間限定建造ピックアップ: ${ships.join(', ')}` : title.replace(/^・|開催$/g, '')
    out.push(`${Object.entries(AZL_KO).reduce((t, [jp, ko]) => t.replace(jp, ko), name)}\n期間: ${korea(start, p[4], '17:00')} ~ ${korea(end, p[8], '11:00')}`)
  })
  return out.join('\n\n')
}
const azlBodies = new Map<string, string>()
const azlDates = new Map<string, string>()
export const azurlane: Parser = {
  estimated: true,
  list: async (url) =>
    (await getJson(url)).data.rows
      .filter((a: { title: string }) => a.title.startsWith('メンテナンスのお知らせ'))
      .map((a: { id: number; content: string; publishTime: number }) => {
        const id = String(a.id)
        azlBodies.set(id, a.content)
        const at = iso(Number(a.publishTime))
        azlDates.set(id, at)
        // 점검이 끝나면 제목만 "(完了)"로 바뀌므로 본문이 바뀔 때만 다시 읽는다
        return post({ external_id: id, title: `업데이트 안내 (일본 서버 공지 ${id})`, url: `https://azurlane.jp/news/${id}`, published_at: at }, createHash('sha256').update(a.content).digest('hex'))
      }),
  body: async (id) => azurlaneText(fromList(azlBodies, id), fromList(azlDates, id)),
}
