// 정적 사이트(Cloudflare)에서 쓸 그림의 주소. next/image가 부르고, scripts/export-images.mjs가 같은 이름으로 파일을 만든다.
export const WIDTHS = [256, 800]

// 주소마다 다른 짧은 이름 (53비트 cyrb53). 브라우저에서도 바로 계산할 수 있어야 해서 crypto를 쓰지 않는다
function hash(text: string) {
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    a = Math.imul(a ^ code, 2654435761)
    b = Math.imul(b ^ code, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}

export default function staticImage({ src, width }: { src: string; width: number }) {
  return `/img/${hash(src)}-${WIDTHS.find((w) => w >= width) ?? WIDTHS.at(-1)}.webp`
}
