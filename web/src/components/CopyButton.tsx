'use client'
import { useEffect, useState } from 'react'

export function CopyButton({ text, name = text }: { text: string; name?: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  useEffect(() => {
    if (state === 'idle') return
    const timer = setTimeout(() => setState('idle'), 2000)
    return () => clearTimeout(timer)
  }, [state])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setState('done')
    } catch {
      setState('failed') // 권한이 막힌 브라우저. 코드를 직접 선택해 복사할 수 있다.
    }
  }
  return (
    <button type="button" onClick={copy} aria-label={`${name} 복사`} className="inline-flex min-h-11 min-w-20 cursor-pointer items-center justify-center rounded-full bg-accent px-4 text-sm font-bold text-paper hover:opacity-90">
      <span aria-hidden="true">{state === 'done' ? '복사됨' : state === 'failed' ? '복사 실패' : '복사'}</span>
      <span role="status" className="sr-only">{state === 'done' ? '복사했습니다' : state === 'failed' ? '복사하지 못했습니다. 코드를 직접 선택해 주세요' : ''}</span>
    </button>
  )
}
