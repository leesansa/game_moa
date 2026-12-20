import { HEADERS } from './hoyolab.ts'

// 파일 앞부분에서 PNG·JPEG·GIF·WebP의 가로세로 크기를 읽는다
export function imageSize(b: Buffer): [number, number] | null {
  if (b.length < 30) return null
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)]
  if (b.toString('latin1', 0, 3) === 'GIF') return [b.readUInt16LE(6), b.readUInt16LE(8)]
  if (b.toString('latin1', 8, 12) === 'WEBP') {
    const kind = b.toString('latin1', 12, 16)
    if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]
    if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
    if (kind === 'VP8L') return [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1]
    return null
  }
  if (b.readUInt16BE(0) !== 0xffd8) return null
  for (let i = 2; i + 9 < b.length; i += 2 + b.readUInt16BE(i + 2)) {
    if (b[i] !== 0xff) return null
    // SOF0~15 (DHT·JPG·DAC 제외)
    if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(b[i + 1])) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]
  }
  return null
}

// 달력 배너로 쓸 만한 크기인지: 아이콘, 얇은 머리띠 그림, 세로로 긴 안내 그림을 거른다
export const fitsBanner = ([w, h]: [number, number]) => w >= 400 && h >= 180 && w / h >= 1.2 && w / h <= 4.5

// 글자를 읽을 그림 파일. GIF는 Gemini가 받지 않는다.
export async function fetchImage(url: string) {
  if (!url.startsWith('https://')) return null
  const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20_000) })
  if (r.status === 404) return null // 지워진 그림은 다시 시도해도 없다
  if (!r.ok) throw new Error(`그림 ${r.status}: ${url}`)
  const mimeType = r.headers.get('content-type')?.split(';')[0] ?? ''
  const data = Buffer.from(await r.arrayBuffer())
  return /^image\/(png|jpeg|webp)$/.test(mimeType) && data.length < 10e6 ? { mimeType, data: data.toString('base64') } : null
}

const seen = new Map<string, boolean>()
// 배너로 쓸 수 있는 그림이면 그 주소를, 아니면 null을 돌려준다
export async function usableImage(url: string | null | undefined) {
  if (!url?.startsWith('https://')) return null
  if (!seen.has(url)) {
    seen.set(url, await fetch(url, { headers: { ...HEADERS, range: 'bytes=0-131071' }, signal: AbortSignal.timeout(10_000) })
      .then(async (r) => {
        const size = r.ok ? imageSize(Buffer.from(await r.arrayBuffer())) : null
        return size !== null && fitsBanner(size)
      })
      .catch(() => false))
  }
  return seen.get(url) ? url : null
}
