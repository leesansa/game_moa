import { test } from 'node:test'
import assert from 'node:assert/strict'
import staticImage from './static-image.ts'

test('주소와 폭에 맞는 그림 파일 이름을 만든다', () => {
  const name = (src: string, width: number) => staticImage({ src, width })
  assert.match(name('https://a.com/1.png', 256), /^\/img\/[0-9a-z]+-256\.webp$/)
  assert.match(name('https://a.com/1.png', 257), /-800\.webp$/)
  assert.match(name('https://a.com/1.png', 5000), /-800\.webp$/)
  const names = Array.from({ length: 5000 }, (_, i) => name(`https://a.com/${i}.png`, 256))
  assert.equal(new Set(names).size, names.length)
})
