import { test } from 'node:test'
import assert from 'node:assert/strict'
import { showable } from './image-hosts.ts'

test('허용한 서버의 https 그림만 보여 줌', () => {
  assert.equal(showable('https://i.ytimg.com/vi/a/maxresdefault.jpg'), true)
  for (const url of [null, '', ' ', '그림', 'http://i.ytimg.com/a.jpg', 'https://i.ytimg.com.evil.com/a.jpg', 'https://evil.com/i.ytimg.com', 'https://i.ytimg.com@evil.com/a.jpg'])
    assert.equal(showable(url), false, String(url))
})
