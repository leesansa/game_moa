import type { Post } from './types.ts'

// HoYoLAB 공지(type=1) 목록과 본문. 공식 API가 아니라 HoYoLAB 웹이 쓰는 공개 JSON이라 예고 없이 바뀔 수 있다.
// 목록 URL 예: https://bbs-api-os.hoyolab.com/community/post/wapi/getNewsList?gids=2&page_size=15&type=1
export const HEADERS = { 'user-agent': 'game-moa-collector/0.1 (+https://github.com/leesansa/game_moa)', 'x-rpc-language': 'ko-kr' }

export async function fetchOk(url: string, init?: RequestInit) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(10_000), ...init })
  if (!res.ok) throw new Error(`${res.status}: ${url}`)
  return res
}
export const getJson = async (url: string, init?: RequestInit) => (await fetchOk(url, init)).json()

async function hoyoJson(url: string) {
  const j = await getJson(url)
  if (j.retcode !== 0) throw new Error(`HoYoLAB retcode ${j.retcode}: ${j.message}`)
  return j.data
}

type RawPost = { post_id: string; subject: string; created_at: number; last_modify_time: number; content: string }

export async function listPosts(listUrl: string): Promise<Post[]> {
  const data = await hoyoJson(listUrl)
  return data.list.map(({ post: p }: { post: RawPost }) => ({
    external_id: p.post_id,
    title: p.subject.trim(),
    url: `https://www.hoyolab.com/article/${p.post_id}`,
    published_at: new Date(p.created_at * 1000).toISOString(),
    version: String(p.last_modify_time || p.created_at),
  }))
}

export async function postBody(postId: string): Promise<string> {
  const data = await hoyoJson(`https://bbs-api-os.hoyolab.com/community/post/wapi/getPostFull?post_id=${encodeURIComponent(postId)}`)
  const p = data.post.post
  // 다국어 공지는 content에 언어 코드('ko-kr')만 있고 본문은 structured_content(Quill delta JSON)에 있다
  if (p.structured_content) {
    const ops: { insert: string | { image?: string } }[] = JSON.parse(p.structured_content)
    const text = ops.map((o) => (typeof o.insert === 'string' ? o.insert : o.insert.image ? mark(o.insert.image) : '\n')).join('')
    if (text.trim()) return withCover(p.cover, text.replace(/\n\s*\n+/g, '\n').trim())
  }
  return withCover(p.cover, htmlToText(p.content ?? ''))
}

export const mark = (url: string) => `\n[그림:${url.replace(/^\/\//, 'https://')}]\n`
// 대표 그림을 맨 앞에 둔다 (본문 첫 그림과 같으면 그대로)
export const withCover = (cover: string | undefined, body: string) => (cover && !body.includes(cover) ? `${mark(cover).trim()}\n${body}` : body)

export const htmlToText = (html: string) =>
  html
    // 지연 로딩하는 그림은 data-… 속성에 실제 주소가 있다
    .replace(/<img\b[^>]*>/gi, (tag) => {
      const url = tag.match(/\sdata-(?:img-)?src=["']([^"']+)/i)?.[1] ?? tag.match(/\ssrc=["']([^"']+)/i)?.[1]
      return url && /^(https:)?\/\//.test(url) ? mark(url) : ''
    })
    .replace(/<\/(p|div|li|h\d|tr)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
