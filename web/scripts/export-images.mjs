// next build(정적)가 만든 out/에서 공지 그림과 게임 아이콘 주소를 찾아, 줄인 그림을 out/img/에 넣는다.
// 원본은 한 장에 수 MB이고 다른 사이트에서 불러오는 것을 막는 서버도 있어 미리 받아 둔다.
// 만든 그림은 .img-cache/에 남겨 다음 실행 때 다시 받지 않는다.
import { cp, mkdir, readdir, readFile, rename, rm } from 'node:fs/promises'
import { basename } from 'node:path'
import sharp from 'sharp'
import { IMAGE_HOSTS } from '../src/lib/image-hosts.ts'
import staticImage, { WIDTHS } from '../src/lib/static-image.ts'

const CACHE = '.img-cache'
await mkdir(CACHE, { recursive: true })
await mkdir('out/img', { recursive: true })

// 화면의 데이터는 .txt에 JSON으로 들어 있다
const urls = new Set()
for (const file of (await readdir('out')).filter((name) => name.endsWith('.txt') && name !== 'robots.txt')) {
  for (const [, text] of (await readFile(`out/${file}`, 'utf8')).matchAll(/"(https:\/\/(?:[^"\\]|\\.)*)"/g)) {
    const url = JSON.parse(`"${text}"`)
    if (URL.canParse(url) && IMAGE_HOSTS.includes(new URL(url).hostname)) urls.add(url)
  }
}

const have = new Set(await readdir(CACHE))
const used = new Set()
let failed = 0
async function make(url) {
  const names = WIDTHS.map((width) => basename(staticImage({ src: url, width })))
  names.forEach((name) => used.add(name))
  if (!names.every((name) => have.has(name))) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30_000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const original = Buffer.from(await res.arrayBuffer())
      for (const [i, width] of WIDTHS.entries()) {
        await sharp(original).resize({ width, withoutEnlargement: true }).webp({ quality: 75 }).toFile(`${CACHE}/tmp-${names[i]}`)
        await rename(`${CACHE}/tmp-${names[i]}`, `${CACHE}/${names[i]}`)
      }
    } catch (e) {
      // 못 받은 그림은 투명한 그림으로 두어 게임 색만 보이게 한다. 남겨 두지 않으므로 다음 실행 때 다시 받는다
      failed++
      console.warn(`그림 실패: ${url} (${e.message})`)
      const blank = sharp({ create: { width: 1, height: 1, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).webp()
      for (const name of names) await blank.clone().toFile(`out/img/${name}`)
      return
    }
  }
  for (const name of names) await cp(`${CACHE}/${name}`, `out/img/${name}`)
}

const queue = [...urls]
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await make(queue.pop()) }))
for (const name of await readdir(CACHE)) if (!used.has(name)) await rm(`${CACHE}/${name}`)
console.log(`그림 ${urls.size}개 중 ${failed}개 실패`)
if (urls.size && failed === urls.size) throw new Error('그림을 하나도 받지 못했습니다')
